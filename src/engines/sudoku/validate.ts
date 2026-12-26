import { parseSudokuGrid } from "./grid.ts";
import { countSudokuSolutions, solveSudoku } from "./solver.ts";
import type { FormalValidation } from "./types.ts";

/**
 * Formal puzzles are decided by the deterministic solver.
 * Sudoku is the only formal kind. Any other kind stays on the judge track,
 * and this module does not call a model.
 */
export function validateFormalPuzzle(
  puzzle: { kind: string; givens: unknown },
  candidate: unknown,
): FormalValidation {
  if (puzzle.kind !== "sudoku") {
    return { track: "judge", invoked: false, reason: "not-formal" };
  }

  const givens = parseSudokuGrid(puzzle.givens);
  if (!givens) return { track: "solver", ok: false, reason: "malformed" };

  const solutions = countSudokuSolutions(givens, 2);
  if (solutions === 0) {
    return { track: "solver", ok: false, reason: "no-solution" };
  }
  if (solutions !== 1) {
    return { track: "solver", ok: false, reason: "not-unique" };
  }

  const attempt = parseSudokuGrid(candidate);
  if (!attempt) return { track: "solver", ok: false, reason: "malformed" };

  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const given = givens[row][column];
      if (given !== 0 && attempt[row][column] !== given) {
        return { track: "solver", ok: false, reason: "breaks-givens" };
      }
    }
  }

  if (hasDuplicate(attempt)) {
    return { track: "solver", ok: false, reason: "rule-violation" };
  }

  for (const row of attempt) {
    if (row.some((value) => value === 0)) {
      return { track: "solver", ok: false, reason: "incomplete" };
    }
  }

  const solved = solveSudoku(givens);
  if (!solved) return { track: "solver", ok: false, reason: "no-solution" };

  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      if (attempt[row][column] !== solved[row][column]) {
        return { track: "solver", ok: false, reason: "rule-violation" };
      }
    }
  }

  return { track: "solver", ok: true };
}

function hasDuplicate(grid: readonly (readonly number[])[]): boolean {
  const seen = (values: readonly number[]): boolean => {
    const used = new Set<number>();
    for (const value of values) {
      if (value === 0) continue;
      if (used.has(value)) return true;
      used.add(value);
    }
    return false;
  };

  for (let index = 0; index < 9; index += 1) {
    if (seen(grid[index])) return true;
    if (seen(grid.map((row) => row[index]))) return true;
  }

  for (let band = 0; band < 3; band += 1) {
    for (let stack = 0; stack < 3; stack += 1) {
      const box: number[] = [];
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          box.push(grid[band * 3 + row][stack * 3 + column]);
        }
      }
      if (seen(box)) return true;
    }
  }

  return false;
}
