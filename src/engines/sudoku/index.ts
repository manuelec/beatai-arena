import type { SudokuGrid, SudokuPuzzle } from "./types.ts";

export { generateSudoku } from "./generator.ts";
export { countSudokuSolutions, solveSudoku } from "./solver.ts";
export { gradeSudoku, SUDOKU_TECHNIQUES } from "./grader.ts";
export { SUDOKU_CLUE_TARGET, SUDOKU_GRADE_BY_LEVEL } from "./types.ts";
export type { SudokuGradeResult } from "./grader.ts";
export { validateFormalPuzzle } from "./validate.ts";

export type {
  FormalValidation,
  SolverRejection,
  SudokuGrade,
  SudokuTechnique,
  SudokuGrid,
  SudokuPuzzle,
} from "./types.ts";

export {
  DEMO_LIMIT_MS,
  abandon,
  clearPeerNotes,
  createEmptyNotes,
  createPlay,
  digitCounts,
  digitFromKey,
  duplicateMask,
  elapsedMs,
  enterDigit,
  formatClock,
  moveSelection,
  playAttempt,
  remainingMs,
  startClock,
  submit,
  syncClock,
  toggleNote,
  undoMove,
  type EndReason,
  type NotesGrid,
  type PlayAttempt,
  type PlayNotice,
  type PlaySnapshot,
  type PlayState,
  type PlayStatus,
  type Selection,
} from "./play.ts";

/** Public Sudoku round projection guaranteed to omit `solution`. */
export type PublicSudokuSpec = {
  readonly kind: SudokuPuzzle["kind"];
  readonly level: SudokuPuzzle["level"];
  readonly seed: number;
  readonly givens: SudokuGrid;
};

/** Strips `solution` and returns a defensive deep-copied public Sudoku spec. */
export function toPublicSudokuSpec(puzzle: SudokuPuzzle): PublicSudokuSpec {
  return {
    kind: puzzle.kind,
    level: puzzle.level,
    seed: puzzle.seed,
    givens: puzzle.givens.map((row) => [...row]),
  };
}
