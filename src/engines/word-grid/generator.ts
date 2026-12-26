import type { Locale, PuzzleLevel } from "../types.ts";
import { EN_WORD_GRID_DICTIONARY } from "./dictionary-en.ts";
import { ES_WORD_GRID_DICTIONARY } from "./dictionary-es.ts";
import { FR_WORD_GRID_DICTIONARY } from "./dictionary-fr.ts";
import { ITALIAN_DICTIONARY } from "./dictionary.ts";
import {
  WORD_GRID_SIZE,
  findAllGridWords,
  findWordPath,
  parseWordGrid,
} from "./solver.ts";

const TIER_WORD_GRID_SPECS: Readonly<
  Record<PuzzleLevel, { targetCount: number; minWordLength: number }>
> = {
  base: { targetCount: 8, minWordLength: 3 },
  intermediate: { targetCount: 12, minWordLength: 4 },
  advanced: { targetCount: 18, minWordLength: 4 },
};

export type GeneratedWeeklyWordGrid = {
  readonly locale: Locale;
  readonly level: PuzzleLevel;
  readonly seed: number;
  readonly grid: string[][];
  readonly targetCount: number;
  readonly minWordLength: number;
  readonly words: string[];
  readonly citedWords: string[];
  readonly insight: string;
};

/**
 * Public Word Grid projection strictly omitting `words`, `citedWords`, and
 * `insight`.
 */
export type PublicWordGridSpec = {
  readonly locale: Locale;
  readonly level: PuzzleLevel;
  readonly seed: number;
  readonly grid: readonly (readonly string[])[];
  readonly targetCount: number;
  readonly minWordLength: number;
};

/**
 * Strips `words`, `citedWords`, and `insight` from a generated Word Grid and
 * returns a defensive deep-copied public spec.
 */
export function toPublicWordGridSpec(
  generated: GeneratedWeeklyWordGrid,
): PublicWordGridSpec {
  return {
    locale: generated.locale,
    level: generated.level,
    seed: generated.seed,
    grid: generated.grid.map((row) => [...row]),
    targetCount: generated.targetCount,
    minWordLength: generated.minWordLength,
  };
}

const TOTAL_CELLS = WORD_GRID_SIZE * WORD_GRID_SIZE;
const CENTER_CELLS = new Set<number>([5, 6, 9, 10]);
const VOWEL_CODES = new Set<number>([
  "A".charCodeAt(0) - 65,
  "E".charCodeAt(0) - 65,
  "I".charCodeAt(0) - 65,
  "O".charCodeAt(0) - 65,
  "U".charCodeAt(0) - 65,
]);

const ADJ_16: readonly (readonly number[])[] = Array.from(
  { length: TOTAL_CELLS },
  (_, idx) => {
    const r = Math.floor(idx / WORD_GRID_SIZE);
    const c = idx % WORD_GRID_SIZE;
    const neighbors: number[] = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < WORD_GRID_SIZE && nc >= 0 && nc < WORD_GRID_SIZE) {
          neighbors.push(nr * WORD_GRID_SIZE + nc);
        }
      }
    }
    return neighbors;
  },
);

/** Minimum guaranteed valid word headroom per difficulty tier. */
export const WORD_GRID_MIN_HEADROOM: Readonly<Record<PuzzleLevel, number>> = {
  base: 18,
  intermediate: 22,
  advanced: 26,
};

/** Preferred target density during hill-climbing before accepting a candidate. */
const PREFERRED_DENSITY_BY_LEVEL: Readonly<Record<PuzzleLevel, number>> = {
  base: 24,
  intermediate: 27,
  advanced: 32,
};

export function getWordGridDictionary(locale: Locale): ReadonlySet<string> {
  switch (locale) {
    case "it":
      return ITALIAN_DICTIONARY;
    case "en":
      return EN_WORD_GRID_DICTIONARY;
    case "fr":
      return FR_WORD_GRID_DICTIONARY;
    case "es":
      return ES_WORD_GRID_DICTIONARY;
  }
}

/**
 * Deterministically enumerates all valid 8-directional traceable words from `dictionary`
 * on `grid` of length `>= minWordLength`, sorted alphabetically.
 */
export function findAllBoardWords(
  grid: readonly (readonly string[])[],
  dictionary: ReadonlySet<string>,
  minWordLength: number,
): string[] {
  return findAllGridWords(grid, minWordLength, dictionary);
}

type CompiledLexicon = {
  readonly locale: Locale;
  readonly dictionary: ReadonlySet<string>;
  readonly words: readonly string[];
  readonly anchor5Plus: readonly number[][];
  readonly anchor4Plus: readonly number[][];
  readonly vowelPool: readonly number[];
  readonly consonantPool: readonly number[];
  readonly trieChildren: Int32Array;
  readonly trieWordIdx: Int32Array;
  readonly stampBuf: Int32Array;
  stampCounter: number;
};

const compiledLexicons = new Map<Locale, CompiledLexicon>();

function toCodeArray(word: string): number[] {
  const codes = new Array<number>(word.length);
  for (let i = 0; i < word.length; i += 1) {
    codes[i] = word.charCodeAt(i) - 65;
  }
  return codes;
}

function getCompiledLexicon(locale: Locale): CompiledLexicon {
  const cached = compiledLexicons.get(locale);
  if (cached) return cached;

  const dictionary = getWordGridDictionary(locale);
  const words: string[] = [];
  for (const w of dictionary) {
    if (/^[A-Z]{3,16}$/.test(w)) {
      words.push(w);
    }
  }
  words.sort();

  // Dynamic Trie construction in flat arrays
  const childrenList: number[] = new Array<number>(26).fill(-1);
  const wordIdxList: number[] = [-1];
  let nodeCount = 1;

  const letterFreq = new Int32Array(26);
  const anchor5Plus: number[][] = [];
  const anchor4Plus: number[][] = [];

  for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
    const w = words[wIdx];
    const codes = toCodeArray(w);
    if (w.length >= 5 && w.length <= 7) {
      anchor5Plus.push(codes);
    }
    if (w.length >= 4 && w.length <= 6) {
      anchor4Plus.push(codes);
    }
    if (w.length >= 4) {
      for (const code of codes) {
        letterFreq[code] += 1;
      }
    }

    let curr = 0;
    for (let i = 0; i < codes.length; i += 1) {
      const ch = codes[i];
      let next = childrenList[curr * 26 + ch];
      if (next === -1) {
        next = nodeCount;
        nodeCount += 1;
        childrenList[curr * 26 + ch] = next;
        for (let k = 0; k < 26; k += 1) childrenList.push(-1);
        wordIdxList.push(-1);
      }
      curr = next;
    }
    wordIdxList[curr] = wIdx;
  }

  // Build frequency-weighted pools for high-yield vowels & consonants
  const vowelEntries: { code: number; freq: number }[] = [];
  const consonantEntries: { code: number; freq: number }[] = [];
  for (let code = 0; code < 26; code += 1) {
    if (letterFreq[code] === 0) continue;
    if (VOWEL_CODES.has(code)) {
      vowelEntries.push({ code, freq: letterFreq[code] });
    } else {
      consonantEntries.push({ code, freq: letterFreq[code] });
    }
  }
  vowelEntries.sort((a, b) => b.freq - a.freq);
  consonantEntries.sort((a, b) => b.freq - a.freq);

  const topConsonants = consonantEntries.slice(0, 12);
  const vowelPool: number[] = [];
  for (let i = 0; i < vowelEntries.length; i += 1) {
    const weight = Math.max(1, vowelEntries.length - i + 1);
    for (let k = 0; k < weight; k += 1) vowelPool.push(vowelEntries[i].code);
  }
  const consonantPool: number[] = [];
  for (let i = 0; i < topConsonants.length; i += 1) {
    const weight = Math.max(1, Math.ceil((topConsonants.length - i) / 2));
    for (let k = 0; k < weight; k += 1) {
      consonantPool.push(topConsonants[i].code);
    }
  }

  const compiled: CompiledLexicon = {
    locale,
    dictionary,
    words,
    anchor5Plus: anchor5Plus.length > 0 ? anchor5Plus : anchor4Plus,
    anchor4Plus,
    vowelPool,
    consonantPool,
    trieChildren: Int32Array.from(childrenList),
    trieWordIdx: Int32Array.from(wordIdxList),
    stampBuf: new Int32Array(words.length),
    stampCounter: 1,
  };
  compiledLexicons.set(locale, compiled);
  return compiled;
}

function createPrng(seed: number): () => number {
  let state = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedSalt(
  locale: Locale,
  level: PuzzleLevel,
  seed: number,
): number {
  const key = `wg-v2:${locale}:${level}:${seed | 0}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * Ultra-fast Trie-guided 4x4 board word counter (zero heap allocations).
 */
function countBoardWordsFast(
  lex: CompiledLexicon,
  cells: Int32Array,
  minWordLength: number,
): number {
  lex.stampCounter += 1;
  if (lex.stampCounter >= 0x7ffffff0) {
    lex.stampBuf.fill(0);
    lex.stampCounter = 1;
  }
  const stamp = lex.stampCounter;
  const children = lex.trieChildren;
  const wordIdx = lex.trieWordIdx;
  const stampBuf = lex.stampBuf;
  let foundCount = 0;

  function dfs(
    cell: number,
    node: number,
    visitedMask: number,
    depth: number,
  ): void {
    if (depth >= minWordLength) {
      const wId = wordIdx[node];
      if (wId !== -1 && stampBuf[wId] !== stamp) {
        stampBuf[wId] = stamp;
        foundCount += 1;
      }
    }
    const adj = ADJ_16[cell];
    const base = node * 26;
    for (let i = 0; i < adj.length; i += 1) {
      const nextCell = adj[i];
      const bit = 1 << nextCell;
      if ((visitedMask & bit) !== 0) continue;
      const nextNode = children[base + cells[nextCell]];
      if (nextNode !== -1) {
        dfs(nextCell, nextNode, visitedMask | bit, depth + 1);
      }
    }
  }

  for (let start = 0; start < TOTAL_CELLS; start += 1) {
    const firstNode = children[cells[start]];
    if (firstNode !== -1) {
      dfs(start, firstNode, 1 << start, 1);
    }
  }

  return foundCount;
}

/**
 * Attempts to plant `wordCodes` on `cells` (`-1` = empty) along a randomized
 * 8-directional self-avoiding path. When `requireOverlap` is true, at least one
 * cell must match an already-placed letter on `cells`.
 */
function tryPlantWord(
  cells: Int32Array,
  wordCodes: readonly number[],
  requireOverlap: boolean,
  rng: () => number,
  plantedPathOut: number[],
): boolean {
  const starts = Array.from({ length: TOTAL_CELLS }, (_, i) => i);
  shuffleArray(starts, rng);

  const path = new Int32Array(wordCodes.length);

  function walk(
    idx: number,
    cell: number,
    visitedMask: number,
    overlapped: boolean,
  ): boolean {
    const existing = cells[cell];
    if (existing !== -1 && existing !== wordCodes[idx]) return false;
    const nowOverlapped = overlapped || existing === wordCodes[idx];
    path[idx] = cell;

    if (idx === wordCodes.length - 1) {
      if (requireOverlap && !nowOverlapped) return false;
      return true;
    }

    const neighbors = ADJ_16[cell].slice();
    shuffleArray(neighbors, rng);
    // Prefer stepping onto matching existing letters or center cells
    neighbors.sort((a, b) => {
      const aMatch = cells[a] === wordCodes[idx + 1] ? 0 : 1;
      const bMatch = cells[b] === wordCodes[idx + 1] ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      const aCenter = CENTER_CELLS.has(a) ? 0 : 1;
      const bCenter = CENTER_CELLS.has(b) ? 0 : 1;
      return aCenter - bCenter;
    });

    for (const next of neighbors) {
      if ((visitedMask & (1 << next)) !== 0) continue;
      if (walk(idx + 1, next, visitedMask | (1 << next), nowOverlapped)) {
        return true;
      }
    }
    return false;
  }

  for (const s of starts) {
    if (walk(0, s, 1 << s, false)) {
      plantedPathOut.length = 0;
      for (let i = 0; i < wordCodes.length; i += 1) {
        cells[path[i]] = wordCodes[i];
        plantedPathOut.push(path[i]);
      }
      return true;
    }
  }
  return false;
}

function fillRemainingCells(
  cells: Int32Array,
  lex: CompiledLexicon,
  rng: () => number,
): void {
  const counts = new Int32Array(26);
  let vowelTotal = 0;
  let centerVowels = 0;

  for (let i = 0; i < TOTAL_CELLS; i += 1) {
    const ch = cells[i];
    if (ch !== -1) {
      counts[ch] += 1;
      if (VOWEL_CODES.has(ch)) {
        vowelTotal += 1;
        if (CENTER_CELLS.has(i)) centerVowels += 1;
      }
    }
  }

  const pickFromPool = (pool: readonly number[], maxRepeat: number): number => {
    for (let tries = 0; tries < 14; tries += 1) {
      const candidate = pool[Math.floor(rng() * pool.length)];
      if (counts[candidate] < maxRepeat) return candidate;
    }
    return pool[Math.floor(rng() * pool.length)];
  };

  // Fill center 2x2 first to guarantee central vowel junctions
  const order = [5, 6, 9, 10, 0, 1, 2, 3, 4, 7, 8, 11, 12, 13, 14, 15];
  shuffleArray(order, rng);
  // Move center indices to front while keeping random relative order
  order.sort(
    (a, b) => (CENTER_CELLS.has(a) ? 0 : 1) - (CENTER_CELLS.has(b) ? 0 : 1),
  );

  const targetVowels = 6 + (rng() < 0.45 ? 1 : 0);

  for (const idx of order) {
    if (cells[idx] !== -1) continue;
    const needCenterVowel = CENTER_CELLS.has(idx) && centerVowels < 2;
    const wantVowel =
      needCenterVowel || (vowelTotal < targetVowels && rng() < 0.52);

    const chosen = wantVowel
      ? pickFromPool(lex.vowelPool, 3)
      : pickFromPool(lex.consonantPool, 2);

    cells[idx] = chosen;
    counts[chosen] += 1;
    if (VOWEL_CODES.has(chosen)) {
      vowelTotal += 1;
      if (CENTER_CELLS.has(idx)) centerVowels += 1;
    }
  }
}

function cellsToGrid(cells: Int32Array): string[][] {
  const grid: string[][] = [];
  for (let r = 0; r < WORD_GRID_SIZE; r += 1) {
    const row: string[] = [];
    for (let c = 0; c < WORD_GRID_SIZE; c += 1) {
      row.push(String.fromCharCode(65 + cells[r * WORD_GRID_SIZE + c]));
    }
    grid.push(row);
  }
  return grid;
}

function selectCitedWords(
  words: readonly string[],
  rng: () => number,
): string[] {
  const longWords = words.filter((w) => w.length >= 5);
  const midWords = words.filter((w) => w.length === 4);
  const shortWords = words.filter((w) => w.length === 3);

  const shuffledLong = shuffleArray(longWords.slice(), rng);
  const shuffledMid = shuffleArray(midWords.slice(), rng);
  const shuffledShort = shuffleArray(shortWords.slice(), rng);

  const orderedPool = [...shuffledLong, ...shuffledMid, ...shuffledShort];
  const cited: string[] = [];
  const usedInitials = new Set<string>();
  const desiredCount = Math.min(6, words.length);

  // Pass 1: prefer distinct starting letters for editorial variety
  for (const word of orderedPool) {
    if (cited.length >= desiredCount) break;
    const init = word[0];
    if (usedInitials.has(init)) continue;
    usedInitials.add(init);
    cited.push(word);
  }

  // Pass 2: top up if needed
  if (cited.length < desiredCount) {
    const citedSet = new Set(cited);
    for (const word of orderedPool) {
      if (cited.length >= desiredCount) break;
      if (!citedSet.has(word)) {
        citedSet.add(word);
        cited.push(word);
      }
    }
  }

  return cited;
}

function formatWordGridInsight(
  locale: Locale,
  totalWords: number,
  minWordLength: number,
  citedWords: readonly string[],
): string {
  if (citedWords.length === 0) {
    throw new Error("WordGrid insight requires at least one verified word");
  }
  if (citedWords.length === 1) {
    const only = citedWords[0];
    switch (locale) {
      case "it":
        return `La griglia 4×4 racchiude ${totalWords} vocaboli validi da ${minWordLength}+ lettere, tra cui ${only}.`;
      case "en":
        return `This 4×4 board packs ${totalWords} valid ${minWordLength}+ letter words — including ${only}.`;
      case "fr":
        return `Cette grille 4×4 renferme ${totalWords} mots valides de ${minWordLength}+ lettres, dont ${only}.`;
      case "es":
        return `Esta cuadrícula 4×4 esconde ${totalWords} palabras válidas de ${minWordLength}+ letras, como ${only}.`;
    }
  }

  const head = citedWords.slice(0, -1).join(", ");
  const last = citedWords[citedWords.length - 1];

  switch (locale) {
    case "it":
      return `La griglia 4×4 racchiude ${totalWords} vocaboli validi da ${minWordLength}+ lettere, tra cui ${head} e ${last}.`;
    case "en":
      return `This 4×4 board packs ${totalWords} valid ${minWordLength}+ letter words — including ${head}, and ${last}.`;
    case "fr":
      return `Cette grille 4×4 renferme ${totalWords} mots valides de ${minWordLength}+ lettres, dont ${head} et ${last}.`;
    case "es":
      return `Esta cuadrícula 4×4 esconde ${totalWords} palabras válidas de ${minWordLength}+ letras, como ${head} y ${last}.`;
  }
}

/**
 * Deterministically generates a dictionary-backed 4×4 Word Grid puzzle for `(locale, level, seed)`.
 *
 * Guarantees:
 * - Plants real multi-letter words from `locale`'s dictionary along valid 8-directional paths.
 * - Validates every candidate with `findAllBoardWords(grid, dict, minWordLength)`.
 * - Strictly exceeds `targetCount` (`8 / 12 / 18`) with generous headroom (`>= 18 / >= 22 / >= 26`).
 * - Emits a localized `insight` citing ONLY verified traceable words present in `grid`.
 */
export function generateWeeklyWordGrid(
  locale: Locale,
  level: PuzzleLevel,
  seed: number,
): GeneratedWeeklyWordGrid {
  if (!Number.isInteger(seed)) {
    throw new Error("WordGrid seed must be an integer.");
  }

  const lex = getCompiledLexicon(locale);
  const config = TIER_WORD_GRID_SPECS[level];
  const targetCount = config.targetCount;
  const minWordLength = config.minWordLength;
  const requiredMinWords = WORD_GRID_MIN_HEADROOM[level];
  const preferredWords = PREFERRED_DENSITY_BY_LEVEL[level];

  const rng = createPrng(hashSeedSalt(locale, level, seed));
  const cells = new Int32Array(TOTAL_CELLS);
  const bestCells = new Int32Array(TOTAL_CELLS);
  let bestScore = -1;

  const anchorPath: number[] = [];
  const crossPath: number[] = [];

  for (let attempt = 0; attempt < 48; attempt += 1) {
    cells.fill(-1);

    // 1. Plant a seed-specific 5-7 letter primary anchor word
    const primaryWord =
      lex.anchor5Plus[Math.floor(rng() * lex.anchor5Plus.length)];
    const plantedPrimary = tryPlantWord(
      cells,
      primaryWord,
      false,
      rng,
      anchorPath,
    );
    const protectedSet = new Set<number>(plantedPrimary ? anchorPath : []);

    // 2. Plant 1-2 intersecting 4-6 letter dictionary words sharing >= 1 tile
    let crossPlanted = 0;
    for (let cTry = 0; cTry < 18 && crossPlanted < 2; cTry += 1) {
      const candidateWord =
        lex.anchor4Plus[Math.floor(rng() * lex.anchor4Plus.length)];
      if (tryPlantWord(cells, candidateWord, true, rng, crossPath)) {
        crossPlanted += 1;
      }
    }

    // 3. Fill remaining empty cells with high-yield locale letters
    fillRemainingCells(cells, lex, rng);

    let currentCount = countBoardWordsFast(lex, cells, minWordLength);

    // 4. Seed-guided single-cell polish if below preferred density, protecting the planted spine first
    if (currentCount < preferredWords) {
      for (
        let step = 0;
        step < 36 && currentCount < preferredWords;
        step += 1
      ) {
        const allowProtected = step >= 18;
        const cellIdx = Math.floor(rng() * TOTAL_CELLS);
        if (!allowProtected && protectedSet.has(cellIdx)) continue;

        const orig = cells[cellIdx];
        let bestLetter = orig;
        let localBest = currentCount;

        for (let probe = 0; probe < 5; probe += 1) {
          const useVowel =
            (CENTER_CELLS.has(cellIdx) && rng() < 0.55) || rng() < 0.38;
          const pool = useVowel ? lex.vowelPool : lex.consonantPool;
          const nextLetter = pool[Math.floor(rng() * pool.length)];
          if (nextLetter === orig) continue;
          cells[cellIdx] = nextLetter;
          const nextCount = countBoardWordsFast(lex, cells, minWordLength);
          if (nextCount > localBest) {
            localBest = nextCount;
            bestLetter = nextLetter;
          }
        }

        cells[cellIdx] = bestLetter;
        currentCount = localBest;
      }
    }

    if (currentCount > bestScore) {
      bestScore = currentCount;
      bestCells.set(cells);
    }

    if (currentCount >= preferredWords) {
      break;
    }
  }

  const grid = cellsToGrid(bestCells);
  const parsed = parseWordGrid(grid);
  if (!parsed) {
    throw new Error("Generated WordGrid failed 4x4 uppercase validation");
  }

  const words = findAllBoardWords(parsed, lex.dictionary, minWordLength);
  if (words.length < requiredMinWords || words.length <= targetCount) {
    throw new Error(
      `Generated WordGrid (${locale}/${level}, seed=${seed}) only produced ${words.length} valid words (required >= ${requiredMinWords})`,
    );
  }

  const citedWords = selectCitedWords(words, rng);
  for (const cited of citedWords) {
    if (
      cited.length < minWordLength ||
      !lex.dictionary.has(cited) ||
      findWordPath(parsed, cited) === null
    ) {
      throw new Error(
        `Insight verification failed: "${cited}" is not traceable on generated ${locale}/${level} board`,
      );
    }
  }

  const insight = formatWordGridInsight(
    locale,
    words.length,
    minWordLength,
    citedWords,
  );

  return {
    locale,
    level,
    seed,
    grid: parsed,
    targetCount,
    minWordLength,
    words,
    citedWords,
    insight,
  };
}
