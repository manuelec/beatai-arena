import {
  DEMO_LIMIT_MS,
  type AttemptOutcome,
  type PlayAttempt,
} from "../types.ts";
import { validateFormalPuzzle } from "./validate.ts";

export { DEMO_LIMIT_MS, type PlayAttempt };

export type PlayStatus = "playing" | "success" | "fail" | "abandoned";

export type PlayNotice =
  | "incomplete"
  | "rule-violation"
  | "breaks-givens"
  | "malformed"
  | "no-solution"
  | "not-unique"
  | null;

export type EndReason = "time" | "incorrect" | null;

export type Selection = {
  row: number;
  column: number;
};

export type NotesGrid = readonly (readonly (readonly number[])[])[];

export type PlaySnapshot = {
  cells: readonly (readonly number[])[];
  notes: NotesGrid;
};

export type PlayState = {
  givens: readonly (readonly number[])[];
  cells: readonly (readonly number[])[];
  notes: NotesGrid;
  history: readonly PlaySnapshot[];
  status: PlayStatus;
  startedAtMs: number | null;
  limitMs: number;
  endedAtMs: number | null;
  notice: PlayNotice;
  endReason: EndReason;
};

const SIZE = 9;
const MAX_HISTORY = 250;

function copyGrid(grid: readonly (readonly number[])[]): number[][] {
  if (grid.length !== SIZE) {
    throw new Error("Sudoku demo givens must be 9 by 9.");
  }

  return grid.map((row) => {
    if (row.length !== SIZE) {
      throw new Error("Sudoku demo givens must be 9 by 9.");
    }

    return row.map((value) => {
      if (!Number.isInteger(value) || value < 0 || value > SIZE) {
        throw new Error("Sudoku demo givens must be digits from 0 to 9.");
      }
      return value;
    });
  });
}

export function createEmptyNotes(): number[][][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => [] as number[]),
  );
}

function cloneNotes(notes: NotesGrid): number[][][] {
  return notes.map((row) => row.map((cell) => cell.slice()));
}

function pushSnapshot(
  history: readonly PlaySnapshot[],
  cells: readonly (readonly number[])[],
  notes: NotesGrid,
): PlaySnapshot[] {
  const snapshot: PlaySnapshot = {
    cells: cells.map((row) => row.slice()),
    notes: cloneNotes(notes),
  };
  const next = [...history, snapshot];
  return next.length > MAX_HISTORY
    ? next.slice(next.length - MAX_HISTORY)
    : next;
}

export function createPlay(
  givens: readonly (readonly number[])[],
  limitMs = DEMO_LIMIT_MS,
): PlayState {
  if (!Number.isFinite(limitMs) || limitMs <= 0) {
    throw new Error("limitMs must be positive.");
  }
  const cells = copyGrid(givens);
  return {
    givens: cells.map((row) => row.slice()),
    cells,
    notes: createEmptyNotes(),
    history: [],
    status: "playing",
    startedAtMs: null,
    limitMs,
    endedAtMs: null,
    notice: null,
    endReason: null,
  };
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function startClock(state: PlayState, nowMs: number): PlayState {
  if (state.startedAtMs !== null || state.status !== "playing") return state;
  return { ...state, startedAtMs: nowMs };
}

export function syncClock(state: PlayState, nowMs: number): PlayState {
  if (state.status !== "playing" || state.startedAtMs === null) return state;
  if (nowMs - state.startedAtMs < state.limitMs) return state;
  return {
    ...state,
    status: "fail",
    endReason: "time",
    endedAtMs: state.startedAtMs + state.limitMs,
    notice: null,
  };
}

export function remainingMs(state: PlayState, nowMs: number): number {
  if (state.startedAtMs === null) return state.limitMs;
  const end = state.endedAtMs ?? nowMs;
  return Math.max(0, state.limitMs - Math.max(0, end - state.startedAtMs));
}

export function elapsedMs(state: PlayState, nowMs: number): number {
  if (state.startedAtMs === null) return 0;
  const end = state.status === "playing" ? nowMs : (state.endedAtMs ?? nowMs);
  return Math.max(0, end - state.startedAtMs);
}

export function playAttempt(state: PlayState): PlayAttempt | null {
  if (
    state.status === "playing" ||
    state.startedAtMs === null ||
    state.endedAtMs === null
  ) {
    return null;
  }

  const duration_ms = Math.max(0, state.endedAtMs - state.startedAtMs);
  if (state.status === "abandoned") {
    return { duration_ms, outcome: "abandoned", abandoned: true };
  }
  if (state.status === "success") {
    return { duration_ms, outcome: "success", abandoned: false };
  }
  return { duration_ms, outcome: "fail", abandoned: false };
}

function live(state: PlayState, nowMs: number): PlayState {
  return syncClock(startClock(state, nowMs), nowMs);
}

function inBounds(row: number, column: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(column) &&
    row >= 0 &&
    column >= 0 &&
    row < SIZE &&
    column < SIZE
  );
}

/**
 * Clears all notes inside `(row, column)` and removes `digit` from notes in
 * every peer cell sharing the same row, column, or 3x3 box.
 */
export function clearPeerNotes(
  notes: NotesGrid,
  row: number,
  column: number,
  digit: number,
): number[][][] {
  if (!inBounds(row, column)) return cloneNotes(notes);
  const boxRow = Math.floor(row / 3);
  const boxCol = Math.floor(column / 3);

  return notes.map((line, r) =>
    line.map((cellNotes, c) => {
      if (r === row && c === column) return [];
      if (digit < 1 || digit > SIZE) return cellNotes.slice();
      const isPeer =
        r === row ||
        c === column ||
        (Math.floor(r / 3) === boxRow && Math.floor(c / 3) === boxCol);
      if (!isPeer || !cellNotes.includes(digit)) return cellNotes.slice();
      return cellNotes.filter((n) => n !== digit);
    }),
  );
}

/**
 * Toggles pencil-mark candidate `digit` (1..9) on an empty, non-given cell.
 */
export function toggleNote(
  state: PlayState,
  row: number,
  column: number,
  digit: number,
  nowMs: number,
): PlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (
    !inBounds(row, column) ||
    !Number.isInteger(digit) ||
    digit < 1 ||
    digit > SIZE
  ) {
    return timed;
  }
  if (timed.givens[row][column] !== 0) return timed;
  if (timed.cells[row][column] !== 0) return timed;

  const existing = timed.notes[row]?.[column] ?? [];
  const nextCellNotes = existing.includes(digit)
    ? existing.filter((n) => n !== digit)
    : [...existing, digit].sort((a, b) => a - b);

  const nextNotes = timed.notes.map((line, r) =>
    r === row
      ? line.map((cellNotes, c) =>
          c === column ? nextCellNotes : cellNotes.slice(),
        )
      : line.map((cellNotes) => cellNotes.slice()),
  );

  return {
    ...timed,
    notice: null,
    notes: nextNotes,
    history: pushSnapshot(timed.history, timed.cells, timed.notes),
  };
}

/**
 * Restores the previous `cells` and `notes` snapshot without resetting the clock.
 */
export function undoMove(state: PlayState, nowMs?: number): PlayState {
  const timed = nowMs === undefined ? state : live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (timed.history.length === 0) return timed;

  const previous = timed.history[timed.history.length - 1];
  return {
    ...timed,
    notice: null,
    cells: previous.cells.map((row) => row.slice()),
    notes: cloneNotes(previous.notes),
    history: timed.history.slice(0, -1),
  };
}

/**
 * Counts occurrences of each digit `1..9` currently placed on the grid.
 */
export function digitCounts(
  cells: readonly (readonly number[])[],
): Record<number, number> {
  const counts: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
    9: 0,
  };
  for (const row of cells) {
    for (const value of row) {
      if (value >= 1 && value <= SIZE) {
        counts[value] = (counts[value] ?? 0) + 1;
      }
    }
  }
  return counts;
}

function isComplete(cells: readonly (readonly number[])[]): boolean {
  return cells.every((row) => row.every((value) => value !== 0));
}

export function enterDigit(
  state: PlayState,
  row: number,
  column: number,
  digit: number,
  nowMs: number,
): PlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  if (
    !inBounds(row, column) ||
    !Number.isInteger(digit) ||
    digit < 0 ||
    digit > SIZE
  ) {
    return timed;
  }
  if (timed.givens[row][column] !== 0) return timed;

  const currentDigit = timed.cells[row][column];
  const currentNotes = timed.notes[row]?.[column] ?? [];

  if (digit === 0) {
    if (currentDigit === 0 && currentNotes.length === 0) return timed;
    const nextCells =
      currentDigit === 0
        ? timed.cells.map((line) => line.slice())
        : timed.cells.map((line, r) =>
            r === row
              ? line.map((value, c) => (c === column ? 0 : value))
              : line.slice(),
          );
    const nextNotes =
      currentNotes.length === 0
        ? cloneNotes(timed.notes)
        : timed.notes.map((line, r) =>
            r === row
              ? line.map((cellNotes, c) =>
                  c === column ? [] : cellNotes.slice(),
                )
              : line.map((cellNotes) => cellNotes.slice()),
          );

    return {
      ...timed,
      notice: null,
      cells: nextCells,
      notes: nextNotes,
      history: pushSnapshot(timed.history, timed.cells, timed.notes),
    };
  }

  if (currentDigit === digit) return timed;

  const nextCells = timed.cells.map((line, rowIndex) =>
    rowIndex === row
      ? line.map((value, columnIndex) =>
          columnIndex === column ? digit : value,
        )
      : line.slice(),
  );
  const nextNotes = clearPeerNotes(timed.notes, row, column, digit);
  const nextHistory = pushSnapshot(timed.history, timed.cells, timed.notes);

  if (isComplete(nextCells)) {
    const validation = validateFormalPuzzle(
      { kind: "sudoku", givens: timed.givens },
      nextCells,
    );
    if (validation.track === "solver" && validation.ok) {
      return {
        ...timed,
        cells: nextCells,
        notes: nextNotes,
        history: nextHistory,
        status: "success",
        endReason: null,
        endedAtMs: nowMs,
        notice: null,
      };
    }
  }

  return {
    ...timed,
    notice: null,
    cells: nextCells,
    notes: nextNotes,
    history: nextHistory,
  };
}

function noticeFor(reason: string): PlayNotice {
  if (
    reason === "incomplete" ||
    reason === "rule-violation" ||
    reason === "breaks-givens" ||
    reason === "malformed" ||
    reason === "no-solution" ||
    reason === "not-unique"
  ) {
    return reason;
  }
  return "incomplete";
}

export function submit(state: PlayState, nowMs: number): PlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;

  const result = validateFormalPuzzle(
    { kind: "sudoku", givens: timed.givens },
    timed.cells,
  );

  if (result.track === "solver" && result.ok) {
    return {
      ...timed,
      status: "success",
      endReason: null,
      endedAtMs: nowMs,
      notice: null,
    };
  }

  if (!isComplete(timed.cells)) {
    const notice =
      result.track === "solver" ? noticeFor(result.reason) : "malformed";
    return timed.notice === notice ? timed : { ...timed, notice };
  }

  return {
    ...timed,
    status: "fail",
    endReason: "incorrect",
    endedAtMs: nowMs,
    notice: null,
  };
}

export function abandon(state: PlayState, nowMs: number): PlayState {
  const timed = live(state, nowMs);
  if (timed.status !== "playing") return timed;
  return {
    ...timed,
    status: "abandoned",
    endReason: null,
    endedAtMs: nowMs,
    notice: null,
  };
}

export function duplicateMask(
  cells: readonly (readonly number[])[],
): boolean[][] {
  const mask = cells.map((row) => row.map(() => false));

  const mark = (
    points: readonly { row: number; column: number; value: number }[],
  ) => {
    const groups = new Map<number, { row: number; column: number }[]>();
    for (const point of points) {
      if (point.value === 0) continue;
      const list = groups.get(point.value) ?? [];
      list.push({ row: point.row, column: point.column });
      groups.set(point.value, list);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      for (const point of list) mask[point.row][point.column] = true;
    }
  };

  for (let row = 0; row < cells.length; row += 1) {
    mark(
      cells[row].map((value, column) => ({
        row,
        column,
        value,
      })),
    );
  }

  const width = cells[0]?.length ?? 0;
  for (let column = 0; column < width; column += 1) {
    mark(
      cells.map((row, rowIndex) => ({
        row: rowIndex,
        column,
        value: row[column] ?? 0,
      })),
    );
  }

  for (let band = 0; band < 3; band += 1) {
    for (let stack = 0; stack < 3; stack += 1) {
      const box: { row: number; column: number; value: number }[] = [];
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          const cellRow = band * 3 + row;
          const cellColumn = stack * 3 + column;
          box.push({
            row: cellRow,
            column: cellColumn,
            value: cells[cellRow]?.[cellColumn] ?? 0,
          });
        }
      }
      mark(box);
    }
  }

  return mask;
}

export function digitFromKey(key: string): number | null {
  if (key >= "1" && key <= "9") return Number(key);
  if (key === "0" || key === "Backspace" || key === "Delete") return 0;
  return null;
}

export function moveSelection(
  selection: Selection | null,
  direction: "up" | "down" | "left" | "right",
): Selection {
  if (!selection) return { row: 0, column: 0 };
  const delta = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1],
  }[direction];
  return {
    row: Math.min(SIZE - 1, Math.max(0, selection.row + delta[0])),
    column: Math.min(SIZE - 1, Math.max(0, selection.column + delta[1])),
  };
}
