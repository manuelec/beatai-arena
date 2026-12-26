import type { PuzzleLevel } from "../types.ts";

/** 0 is empty. 1–9 are placed digits. */
export type SudokuGrid = readonly (readonly number[])[];

export type SudokuPuzzle = {
  kind: "sudoku";
  level: PuzzleLevel;
  seed: number;
  givens: SudokuGrid;
  solution: SudokuGrid;
};

/** Clues left after digging. Fewer clues are a harder unique puzzle. */
export const SUDOKU_CLUE_TARGET: Record<PuzzleLevel, number> = {
  base: 41,
  intermediate: 33,
  advanced: 27,
};

/** Human techniques the grader understands, easiest to hardest. */
export type SudokuTechnique =
  | "naked-single"
  | "hidden-single"
  | "pointing-pair"
  | "naked-pair"
  | "backtrack";

/** easy = singles only, medium = intersections, hard = pairs, expert = guess. */
export type SudokuGrade = "easy" | "medium" | "hard" | "expert";

/** Grade every generated puzzle of a level must have (inclusive range). */
export const SUDOKU_GRADE_BY_LEVEL: Record<PuzzleLevel, SudokuGrade> = {
  base: "easy",
  intermediate: "medium",
  advanced: "hard",
};

export type SolverRejection =
  | "malformed"
  | "no-solution"
  | "not-unique"
  | "breaks-givens"
  | "incomplete"
  | "rule-violation";

export type FormalValidation =
  | { track: "solver"; ok: true }
  | { track: "solver"; ok: false; reason: SolverRejection }
  | { track: "judge"; invoked: false; reason: "not-formal" };
