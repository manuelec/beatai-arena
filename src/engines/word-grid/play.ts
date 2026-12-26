import { DEMO_LIMIT_MS, type AttemptOutcome } from "../types.ts";
import { ITALIAN_DICTIONARY } from "./dictionary.ts";
import {
  MIN_WORD_LENGTH,
  WORD_GRID_SIZE,
  areAdjacent,
  findWordPath,
  normalizeGridWord,
  parseWordGrid,
  wordFromPath,
  type GridCoord,
} from "./solver.ts";

export type WordGridStatus = "playing" | "success" | "fail" | "abandoned";

export type WordGridEndReason = "solved" | "time" | "abandon" | null;

export type WordGridNotice =
  | "too-short"
  | "not-on-grid"
  | "not-in-dictionary"
  | "already-found"
  | "found"
  | null;

export type WordGridState = {
  grid: readonly (readonly string[])[];
  targetCount: number;
  /** Words shorter than this are rejected with the "too-short" notice. */
  minWordLength: number;
  foundWords: readonly string[];
  currentPath: readonly GridCoord[];
  limitMs: number;
  startedAtMs: number | null;
  endedAtMs: number | null;
  status: WordGridStatus;
  endReason: WordGridEndReason;
  notice: WordGridNotice;
  lastWord: string | null;
};

export type WordGridAttempt = {
  duration_ms: number;
  outcome: AttemptOutcome;
  abandoned: boolean;
};

export const BASE_WORD_GRID: readonly (readonly string[])[] = [
  ["C", "A", "S", "E"],
  ["M", "O", "R", "T"],
  ["P", "A", "L", "I"],
  ["N", "E", "V", "O"],
];

export const INTERMEDIATE_WORD_GRID: readonly (readonly string[])[] = [
  ["S", "T", "A", "R"],
  ["C", "O", "L", "E"],
  ["P", "I", "M", "A"],
  ["N", "E", "V", "O"],
];

/**
 * Dense 4x4 grid for Difficile: findAllGridWords(grid, 4) lists 65 dictionary
 * words of 4+ letters, so the 18-word target needs real search, not luck.
 */
export const ADVANCED_WORD_GRID: readonly (readonly string[])[] = [
  ["A", "E", "P", "Z"],
  ["S", "T", "O", "A"],
  ["D", "I", "R", "N"],
  ["O", "L", "I", "E"],
];

/** Legacy targets kept for compatibility; prefer WORD_GRID_CONFIG. */
export const WORD_GRID_TARGET = {
  base: 5,
  intermediate: 10,
} as const;

export const WORD_GRID_CONFIG = {
  base: { targetCount: 8, minWordLength: 3 },
  intermediate: { targetCount: 12, minWordLength: 4 },
  advanced: { targetCount: 18, minWordLength: 4 },
} as const;

export function createWordGridPlay(
  grid: readonly (readonly string[])[],
  targetCount: number,
  limitMs = DEMO_LIMIT_MS,
  minWordLength: number = MIN_WORD_LENGTH,
): WordGridState {
  const parsed = parseWordGrid(grid);
  if (!parsed) {
    throw new Error("Word grid must be a 4 by 4 matrix of A-Z letters.");
  }
  if (!Number.isInteger(targetCount) || targetCount < 1) {
    throw new Error("targetCount must be a positive integer.");
  }
  if (!Number.isFinite(limitMs) || limitMs <= 0) {
    throw new Error("limitMs must be positive.");
  }
  if (!Number.isInteger(minWordLength) || minWordLength < 2) {
    throw new Error("minWordLength must be an integer of at least 2.");
  }

  return {
    grid: parsed,
    targetCount,
    minWordLength,
    foundWords: [],
    currentPath: [],
    limitMs,
    startedAtMs: null,
    endedAtMs: null,
    status: "playing",
    endReason: null,
    notice: null,
    lastWord: null,
  };
}

export function startClock(state: WordGridState, nowMs: number): WordGridState {
  if (state.status !== "playing" || state.startedAtMs !== null) return state;
  return { ...state, startedAtMs: nowMs };
}

export function elapsedMs(state: WordGridState, nowMs: number): number {
  if (state.startedAtMs === null) return 0;
  const end = state.endedAtMs ?? nowMs;
  return Math.max(0, Math.min(state.limitMs, end - state.startedAtMs));
}

export function remainingMs(state: WordGridState, nowMs: number): number {
  return Math.max(0, state.limitMs - elapsedMs(state, nowMs));
}

export function syncClock(state: WordGridState, nowMs: number): WordGridState {
  if (state.status !== "playing" || state.startedAtMs === null) return state;
  if (nowMs - state.startedAtMs < state.limitMs) return state;
  return {
    ...state,
    currentPath: [],
    endedAtMs: state.startedAtMs + state.limitMs,
    status: "fail",
    endReason: "time",
    notice: null,
  };
}

function live(state: WordGridState, nowMs: number): WordGridState {
  return syncClock(startClock(state, nowMs), nowMs);
}

/**
 * Click/tap tile behavior:
 * - Tapping the last tile in the path backtracks one step.
 * - Tapping an adjacent unvisited tile extends the path.
 * - Tapping a non-adjacent tile starts a fresh path from that tile.
 */
export function tapTile(
  state: WordGridState,
  row: number,
  column: number,
  nowMs: number,
): WordGridState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(column) ||
    row < 0 ||
    column < 0 ||
    row >= WORD_GRID_SIZE ||
    column >= WORD_GRID_SIZE
  ) {
    return timed;
  }

  const nextCoord: GridCoord = { row, column };
  const path = timed.currentPath;

  if (path.length === 0) {
    return { ...timed, currentPath: [nextCoord], notice: null };
  }

  const last = path[path.length - 1];
  if (last.row === row && last.column === column) {
    return { ...timed, currentPath: path.slice(0, -1), notice: null };
  }

  const alreadyIndex = path.findIndex(
    (step) => step.row === row && step.column === column,
  );
  if (alreadyIndex >= 0) {
    return {
      ...timed,
      currentPath: path.slice(0, alreadyIndex + 1),
      notice: null,
    };
  }

  if (areAdjacent(last, nextCoord)) {
    return { ...timed, currentPath: [...path, nextCoord], notice: null };
  }

  return { ...timed, currentPath: [nextCoord], notice: null };
}

export function clearPath(state: WordGridState): WordGridState {
  if (state.status !== "playing" || state.currentPath.length === 0)
    return state;
  return { ...state, currentPath: [], notice: null };
}

function commitCandidate(
  timed: WordGridState,
  word: string,
  onGrid: boolean,
  nowMs: number,
  dictionary: ReadonlySet<string>,
): WordGridState {
  if (word.length < timed.minWordLength) {
    return {
      ...timed,
      currentPath: [],
      notice: "too-short",
      lastWord: word || null,
    };
  }
  if (!onGrid) {
    return {
      ...timed,
      currentPath: [],
      notice: "not-on-grid",
      lastWord: word,
    };
  }
  if (!dictionary.has(word)) {
    return {
      ...timed,
      currentPath: [],
      notice: "not-in-dictionary",
      lastWord: word,
    };
  }
  if (timed.foundWords.includes(word)) {
    return {
      ...timed,
      currentPath: [],
      notice: "already-found",
      lastWord: word,
    };
  }

  const foundWords = [...timed.foundWords, word];
  if (foundWords.length >= timed.targetCount) {
    return {
      ...timed,
      foundWords,
      currentPath: [],
      status: "success",
      endReason: "solved",
      endedAtMs: nowMs,
      notice: "found",
      lastWord: word,
    };
  }

  return {
    ...timed,
    foundWords,
    currentPath: [],
    notice: "found",
    lastWord: word,
  };
}

export function submitPath(
  state: WordGridState,
  nowMs: number,
  dictionary: ReadonlySet<string> = ITALIAN_DICTIONARY,
): WordGridState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (timed.currentPath.length < timed.minWordLength) {
    const partial = timed.currentPath
      .map((step) => timed.grid[step.row]?.[step.column] ?? "")
      .join("");
    return {
      ...timed,
      currentPath: [],
      notice: "too-short",
      lastWord: partial || null,
    };
  }

  const formed = wordFromPath(timed.grid, timed.currentPath);
  if (!formed) {
    return { ...timed, currentPath: [], notice: "not-on-grid", lastWord: null };
  }

  return commitCandidate(timed, formed, true, nowMs, dictionary);
}

export function submitWord(
  state: WordGridState,
  rawWord: string,
  nowMs: number,
  dictionary: ReadonlySet<string> = ITALIAN_DICTIONARY,
): WordGridState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;

  const word = normalizeGridWord(rawWord);
  if (word.length < timed.minWordLength) {
    return {
      ...timed,
      currentPath: [],
      notice: "too-short",
      lastWord: word || null,
    };
  }

  const path = findWordPath(timed.grid, word);
  return commitCandidate(timed, word, path !== null, nowMs, dictionary);
}

export function abandon(state: WordGridState, nowMs: number): WordGridState {
  const synced = syncClock(state, nowMs);
  if (synced.status !== "playing") return synced;
  const startedAtMs = synced.startedAtMs ?? nowMs;
  return {
    ...synced,
    currentPath: [],
    startedAtMs,
    endedAtMs: nowMs,
    status: "abandoned",
    endReason: "abandon",
    notice: null,
  };
}

export {
  WORD_GRID_MIN_HEADROOM,
  findAllBoardWords,
  generateWeeklyWordGrid,
  getWordGridDictionary,
  toPublicWordGridSpec,
  type GeneratedWeeklyWordGrid,
  type PublicWordGridSpec,
} from "./generator.ts";

export function playAttempt(state: WordGridState): WordGridAttempt | null {
  if (
    state.status === "playing" ||
    state.startedAtMs === null ||
    state.endedAtMs === null
  ) {
    return null;
  }
  return {
    duration_ms: elapsedMs(state, state.endedAtMs),
    outcome: state.status,
    abandoned: state.status === "abandoned",
  };
}
