import type {
  PracticeConnectionsDefinition,
  PracticeConnectionsGroup,
  PracticeLevel,
  PracticeReasoningDefinition,
  PracticeSequenceDefinition,
} from "./types.ts";

// ---------------------------------------------------------------------------
// Sequence normalization & feasibility firewall
// ---------------------------------------------------------------------------

/**
 * Unicode decimal digit zero code points (18 standard numeral scripts).
 * Mapping these to ASCII `'0'..'9'` prevents Unicode-numeral answer leaks and
 * allows players to submit localized numeric characters cleanly.
 */
const UNICODE_DIGIT_ZERO_BASES: readonly number[] = [
  0x0660, // Arabic-Indic
  0x06f0, // Extended Arabic-Indic (Persian/Urdu)
  0x07c0, // NKo
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Oriya
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
  0x0de6, // Sinhala Lith
  0x0e50, // Thai
  0x0ed0, // Lao
  0x0f20, // Tibetan
  0x1040, // Myanmar
  0x17e0, // Khmer
];

const NON_FINITE_TOKEN_RE = /^[+-]?(?:infinity|∞)$/i;

/**
 * Applies NFKC normalization, replaces Unicode minus (`U+2212`) with ASCII `-`,
 * and converts 18 Unicode decimal digit blocks into ASCII `'0'..'9'`.
 */
export function normalizeUnicodeNumericForm(raw: string): string {
  const nfkc = raw.normalize("NFKC").replace(/\u2212/g, "-");
  let out = "";
  for (let i = 0; i < nfkc.length; i += 1) {
    const code = nfkc.charCodeAt(i);
    let mapped: string | null = null;
    for (const base of UNICODE_DIGIT_ZERO_BASES) {
      if (code >= base && code <= base + 9) {
        mapped = String.fromCharCode(48 + (code - base));
        break;
      }
    }
    out += mapped ?? nfkc[i];
  }
  return out;
}

/**
 * Normalizes a sequence answer for exact grading (NFKC + Unicode minus/digits +
 * trim + collapse whitespace + lowercase).
 */
export function normalizeSequenceAnswer(raw: string): string {
  return normalizeUnicodeNumericForm(raw)
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("it-IT");
}

/**
 * Rejects symbolic and numeric overflow non-finite tokens (`Infinity`, `∞`, `1e309`).
 */
export function isNonFiniteSequenceToken(raw: string): boolean {
  const cleaned = normalizeUnicodeNumericForm(raw).trim();
  if (!cleaned) return false;
  if (NON_FINITE_TOKEN_RE.test(cleaned)) return true;
  const parsed = Number(cleaned);
  return !Number.isNaN(parsed) && !Number.isFinite(parsed);
}

/**
 * Produces a canonical comparison token (`num:<finite>` or `str:<normalized>`)
 * so numeric aliases like `"017"`, `" 17 "`, `"１７"`, `"١٧"` collapse identically
 * during answer-leak auditing.
 */
export function canonicalSequenceToken(raw: string): string {
  const cleaned = normalizeUnicodeNumericForm(raw).trim();
  if (cleaned.length > 0 && !NON_FINITE_TOKEN_RE.test(cleaned)) {
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
      const normalizedZero = Object.is(parsed, -0) ? 0 : parsed;
      return `num:${normalizedZero}`;
    }
  }
  return `str:${normalizeSequenceAnswer(raw)}`;
}

/**
 * Detects constant sequences (`length >= 3`) or period-2 alternating sequences
 * (`length >= 4`) on canonicalized tokens while preserving original indices
 * across internal `"?"` gaps.
 */
export function isPeriodicAtMostTwo(
  tokens:
    | readonly string[]
    | readonly { readonly idx: number; readonly token: string }[],
): boolean {
  const indexed: { readonly idx: number; readonly token: string }[] =
    tokens.map((entry, fallbackIdx) =>
      typeof entry === "string" ? { idx: fallbackIdx, token: entry } : entry,
    );
  if (indexed.length >= 3) {
    const distinct = new Set(indexed.map((entry) => entry.token));
    if (distinct.size === 1) return true;
  }
  if (indexed.length >= 4) {
    const evens = new Set<string>();
    const odds = new Set<string>();
    for (const entry of indexed) {
      if (entry.idx % 2 === 0) evens.add(entry.token);
      else odds.add(entry.token);
    }
    if (evens.size === 1 && odds.size === 1) return true;
  }
  return false;
}

/**
 * Checks all visible numeric `(index, value)` pairs for trivial constant
 * arithmetic or geometric progression even across an internal `"?"` gap.
 */
export function isIndexAwareTrivialNumeric(items: readonly string[]): boolean {
  const pairs: { idx: number; val: number }[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const raw = normalizeUnicodeNumericForm(items[i]).trim();
    if (raw === "?" || raw === "") continue;
    const val = Number(raw);
    if (!Number.isFinite(val)) return false;
    pairs.push({ idx: i, val });
  }
  if (pairs.length < 3) return false;

  const first = pairs[0];
  const second = pairs[1];
  const idxSpan = second.idx - first.idx;
  if (idxSpan === 0) return false;

  // Arithmetic check: val(i) == first.val + step * (i - first.idx)
  const step = (second.val - first.val) / idxSpan;
  const isArithmetic = pairs.every(
    (p) => Math.abs(p.val - (first.val + step * (p.idx - first.idx))) <= 1e-9,
  );
  if (isArithmetic) return true;

  // Geometric check (both positive and alternating-sign finite ratios)
  if (first.val !== 0 && second.val !== 0) {
    const ratioPower = second.val / first.val;
    const absRoot = Math.pow(Math.abs(ratioPower), 1 / idxSpan);
    const candidateRatios =
      ratioPower > 0
        ? [absRoot, -absRoot]
        : idxSpan % 2 === 1
          ? [-absRoot]
          : [];
    for (const ratio of candidateRatios) {
      if (!Number.isFinite(ratio) || ratio === 0) continue;
      const isGeometric = pairs.every((p) => {
        const expected = first.val * Math.pow(ratio, p.idx - first.idx);
        return (
          Math.abs(p.val - expected) <= 1e-7 * Math.max(1, Math.abs(expected))
        );
      });
      if (isGeometric) return true;
    }
  }

  return false;
}

/**
 * Checks a completed numeric array for triviality (`< 3` elements, constant
 * difference, or constant finite ratio).
 */
export function isTrivialSequence(values: readonly number[]): boolean {
  if (values.length < 3) return true;
  if (values.some((v) => !Number.isFinite(v))) return true;

  const diff = values[1] - values[0];
  let allSameDiff = true;
  for (let i = 2; i < values.length; i += 1) {
    if (Math.abs(values[i] - values[i - 1] - diff) > 1e-9) {
      allSameDiff = false;
      break;
    }
  }
  if (allSameDiff) return true;

  if (values[0] !== 0) {
    const ratio = values[1] / values[0];
    if (Number.isFinite(ratio)) {
      let allSameRatio = true;
      for (let i = 2; i < values.length; i += 1) {
        const expected = values[i - 1] * ratio;
        if (
          Math.abs(values[i] - expected) >
          1e-7 * Math.max(1, Math.abs(expected))
        ) {
          allSameRatio = false;
          break;
        }
      }
      if (allSameRatio) return true;
    }
  }

  return false;
}

export type ValidationOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: string; readonly reason: string };

export function validatePracticeSequence(
  def: PracticeSequenceDefinition,
): ValidationOutcome {
  if (!def.prompt.trim()) {
    return { ok: false, code: "sequence-empty-prompt", reason: "Empty prompt" };
  }
  if (def.items.length < 3) {
    return {
      ok: false,
      code: "sequence-too-short",
      reason: "Sequence must have at least 3 items",
    };
  }
  let gapCount = 0;
  for (const item of def.items) {
    const trimmed = item.trim();
    if (!trimmed) {
      return {
        ok: false,
        code: "sequence-blank-item",
        reason: "Blank item in sequence",
      };
    }
    if (isNonFiniteSequenceToken(trimmed)) {
      return {
        ok: false,
        code: "sequence-non-finite",
        reason: `Non-finite token "${trimmed}" in items`,
      };
    }
    if (trimmed === "?") gapCount += 1;
  }
  if (gapCount !== 1) {
    return {
      ok: false,
      code: "sequence-gap-count",
      reason: `Expected exactly 1 "?" gap, found ${gapCount}`,
    };
  }
  if (isNonFiniteSequenceToken(def.answer)) {
    return {
      ok: false,
      code: "sequence-non-finite",
      reason: `Non-finite answer "${def.answer}"`,
    };
  }
  const normalizedAns = normalizeSequenceAnswer(def.answer);
  if (!normalizedAns || normalizedAns === "?") {
    return {
      ok: false,
      code: "sequence-empty-answer",
      reason: "Invalid or blank sequence answer",
    };
  }

  const answerToken = canonicalSequenceToken(def.answer);
  const indexedVisibleTokens: {
    readonly idx: number;
    readonly token: string;
  }[] = [];
  for (let i = 0; i < def.items.length; i += 1) {
    if (def.items[i].trim() !== "?") {
      indexedVisibleTokens.push({
        idx: i,
        token: canonicalSequenceToken(def.items[i]),
      });
    }
  }

  if (indexedVisibleTokens.some((entry) => entry.token === answerToken)) {
    return {
      ok: false,
      code: "sequence-answer-leaked",
      reason: `Answer "${def.answer}" leaks inside visible items`,
    };
  }

  const completedTokens = def.items.map((item, idx) => ({
    idx,
    token: item.trim() === "?" ? answerToken : canonicalSequenceToken(item),
  }));
  if (
    isPeriodicAtMostTwo(indexedVisibleTokens) ||
    isPeriodicAtMostTwo(completedTokens)
  ) {
    return {
      ok: false,
      code: "sequence-trivial",
      reason: "Sequence is constant or period-2 alternating",
    };
  }
  if (isIndexAwareTrivialNumeric(def.items)) {
    return {
      ok: false,
      code: "sequence-trivial",
      reason:
        "Visible items form a trivial arithmetic or geometric progression",
    };
  }

  const completedNumbers = def.items.map((item) =>
    Number(
      normalizeUnicodeNumericForm(
        item.trim() === "?" ? def.answer : item,
      ).trim(),
    ),
  );
  if (completedNumbers.every((n) => Number.isFinite(n))) {
    if (isTrivialSequence(completedNumbers)) {
      return {
        ok: false,
        code: "sequence-trivial",
        reason: "Completed numeric sequence is trivial",
      };
    }
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// Connections normalization, anti-cluster shuffle, spread & evaluation
// ---------------------------------------------------------------------------

export const CONNECTIONS_MAX_MISTAKES_BY_LEVEL: Readonly<
  Record<PracticeLevel, number>
> = {
  base: 4,
  intermediate: 4,
  advanced: 3,
};

export function normalizeConnectionsWord(word: string): string {
  return word.trim().toUpperCase();
}

function createMulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Enforces the hard 4x4 visual spread invariant: no row and no column may
 * contain 3 or more words from the same category (max 2 per row/col).
 */
export function checkConnectionsSpread(
  words: readonly string[],
  groups: readonly PracticeConnectionsGroup[],
): boolean {
  if (words.length !== 16 || groups.length !== 4) return false;
  const wordToGroup = new Map<string, number>();
  for (let gIdx = 0; gIdx < groups.length; gIdx += 1) {
    for (const w of groups[gIdx].words) {
      wordToGroup.set(normalizeConnectionsWord(w), gIdx);
    }
  }

  for (let row = 0; row < 4; row += 1) {
    const counts = [0, 0, 0, 0];
    for (let col = 0; col < 4; col += 1) {
      const gIdx = wordToGroup.get(
        normalizeConnectionsWord(words[row * 4 + col]),
      );
      if (gIdx === undefined) return false;
      counts[gIdx] += 1;
      if (counts[gIdx] >= 3) return false;
    }
  }

  for (let col = 0; col < 4; col += 1) {
    const counts = [0, 0, 0, 0];
    for (let row = 0; row < 4; row += 1) {
      const gIdx = wordToGroup.get(
        normalizeConnectionsWord(words[row * 4 + col]),
      );
      if (gIdx === undefined) return false;
      counts[gIdx] += 1;
      if (counts[gIdx] >= 3) return false;
    }
  }

  return true;
}

/**
 * Deterministically shuffles the 16 words using Mulberry32 up to 500 attempts
 * to satisfy `checkConnectionsSpread`, falling back to a shuffled Latin square
 * (guaranteed 1 word per category per row and column).
 */
export function antiClusterShuffle(
  groups: readonly PracticeConnectionsGroup[],
  seed: number,
): string[] {
  const rng = createMulberry32(seed);
  const baseWords = groups.flatMap((g) =>
    g.words.map((w) => normalizeConnectionsWord(w)),
  );

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidate = [...baseWords];
    for (let i = candidate.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidate[i];
      candidate[i] = candidate[j];
      candidate[j] = tmp;
    }
    if (checkConnectionsSpread(candidate, groups)) {
      return candidate;
    }
  }

  // Deterministic shuffled Latin square fallback: exactly 1 per row & col
  const perm = (arr: number[]): number[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };
  const rowOrder = perm([0, 1, 2, 3]);
  const colOrder = perm([0, 1, 2, 3]);
  const groupBuckets = groups.map((g) => {
    const ws = g.words.map((w) => normalizeConnectionsWord(w));
    for (let i = ws.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = ws[i];
      ws[i] = ws[j];
      ws[j] = tmp;
    }
    return ws;
  });
  const cursors = [0, 0, 0, 0];
  const board: string[] = new Array<string>(16);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const gIdx = (rowOrder[r] + colOrder[c]) % 4;
      board[r * 4 + c] = groupBuckets[gIdx][cursors[gIdx]];
      cursors[gIdx] += 1;
    }
  }
  return board;
}

export function validateConnectionsDefinition(
  def: PracticeConnectionsDefinition,
): ValidationOutcome {
  if (def.groups.length !== 4) {
    return {
      ok: false,
      code: "connections-group-count",
      reason: "Must have exactly 4 groups",
    };
  }
  const categories = new Set<string>();
  const words = new Set<string>();
  for (const group of def.groups) {
    const cat = group.category.trim().toLowerCase();
    if (!cat) {
      return {
        ok: false,
        code: "connections-empty-category",
        reason: "Blank category label",
      };
    }
    if (categories.has(cat)) {
      return {
        ok: false,
        code: "connections-duplicate-category",
        reason: `Duplicate category "${group.category}"`,
      };
    }
    categories.add(cat);
    if (group.words.length !== 4) {
      return {
        ok: false,
        code: "connections-group-size",
        reason: `Category "${group.category}" must have 4 words`,
      };
    }
    for (const rawWord of group.words) {
      const norm = normalizeConnectionsWord(rawWord);
      if (!norm) {
        return {
          ok: false,
          code: "connections-blank-word",
          reason: "Blank word in Connections group",
        };
      }
      if (words.has(norm)) {
        return {
          ok: false,
          code: "connections-duplicate-word",
          reason: `Duplicate word "${norm}" across board`,
        };
      }
      words.add(norm);
    }
  }
  if (words.size !== 16) {
    return {
      ok: false,
      code: "connections-word-count",
      reason: `Expected 16 unique words, found ${words.size}`,
    };
  }
  return { ok: true };
}

export function evaluateConnectionsCandidate(
  words: readonly string[],
  groups: readonly PracticeConnectionsGroup[],
): {
  readonly matched: boolean;
  readonly almost: boolean;
  readonly groupLabel: string | null;
  readonly groupTier: number | null;
} {
  const candidateSet = new Set<string>();
  for (const raw of words) {
    const norm = normalizeConnectionsWord(raw);
    if (norm) candidateSet.add(norm);
  }
  if (candidateSet.size !== 4) {
    return { matched: false, almost: false, groupLabel: null, groupTier: null };
  }

  let maxOverlap = 0;
  for (let idx = 0; idx < groups.length; idx += 1) {
    const group = groups[idx];
    const groupWords = new Set(
      group.words.map((w) => normalizeConnectionsWord(w)).filter(Boolean),
    );
    let overlap = 0;
    for (const gw of groupWords) {
      if (candidateSet.has(gw)) overlap += 1;
    }
    if (groupWords.size === 4 && overlap === 4) {
      return {
        matched: true,
        almost: false,
        groupLabel: group.category.trim() || null,
        groupTier: idx + 1,
      };
    }
    if (overlap > maxOverlap) maxOverlap = overlap;
  }

  return {
    matched: false,
    almost: maxOverlap === 3,
    groupLabel: null,
    groupTier: null,
  };
}

// ---------------------------------------------------------------------------
// Reasoning ("Catch the Bluff / Smaschera l'IA") feasibility firewall
// ---------------------------------------------------------------------------

export const STEP_NUMBER_LEAK_RE =
  /(?:^|[^\p{L}\p{N}_])(?:step|passaggio|passo|étape|etape|paso)\s*[1-5](?:$|[^\p{L}\p{N}_])/iu;

export function validateReasoningDefinition(
  def: PracticeReasoningDefinition,
): ValidationOutcome {
  if ((def.level as string) === "base") {
    return {
      ok: false,
      code: "reasoning-unsupported-level",
      reason: "Reasoning does not support base level",
    };
  }
  const expectedSteps = def.level === "intermediate" ? 4 : 5;
  if (!def.title.trim() || !def.scenario.trim() || !def.aiConclusion.trim()) {
    return {
      ok: false,
      code: "reasoning-blank-header",
      reason: "Title, scenario, and aiConclusion must be non-blank",
    };
  }
  if (def.steps.length !== expectedSteps) {
    return {
      ok: false,
      code: "reasoning-step-count",
      reason: `Expected ${expectedSteps} steps for ${def.level}, got ${def.steps.length}`,
    };
  }
  for (let i = 0; i < def.steps.length; i += 1) {
    if (def.steps[i].index !== i + 1 || !def.steps[i].text.trim()) {
      return {
        ok: false,
        code: "reasoning-step-sequence",
        reason: `Steps must be sequential 1..${expectedSteps} with non-blank text`,
      };
    }
  }
  const maxFlawed = expectedSteps - 1;
  if (def.flawedStepIndex < 2 || def.flawedStepIndex > maxFlawed) {
    return {
      ok: false,
      code: "reasoning-flawed-step-bounds",
      reason: `flawedStepIndex ${def.flawedStepIndex} out of [2..${maxFlawed}]`,
    };
  }

  const choiceSet = new Set<string>();
  for (const choice of def.trapChoices) {
    const trimmed = choice.trim();
    if (!trimmed) {
      return {
        ok: false,
        code: "reasoning-blank-choice",
        reason: "Blank trapChoice",
      };
    }
    if (STEP_NUMBER_LEAK_RE.test(trimmed)) {
      return {
        ok: false,
        code: "reasoning-step-number-leak",
        reason: `trapChoice leaks a step number: "${trimmed}"`,
      };
    }
    choiceSet.add(trimmed);
  }
  if (choiceSet.size !== 4) {
    return {
      ok: false,
      code: "reasoning-duplicate-choices",
      reason: "trapChoices must contain 4 distinct strings",
    };
  }
  if (!choiceSet.has(def.correctTrapChoice.trim())) {
    return {
      ok: false,
      code: "reasoning-missing-correct-choice",
      reason: "correctTrapChoice must appear verbatim in trapChoices",
    };
  }
  return { ok: true };
}
