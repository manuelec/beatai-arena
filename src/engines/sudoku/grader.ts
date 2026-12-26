import { parseSudokuGrid } from "./grid.ts";
import { countSudokuSolutions } from "./solver.ts";
import type { SudokuGrade, SudokuTechnique } from "./types.ts";

/** Techniques ordered from easiest to hardest. */
export const SUDOKU_TECHNIQUES: readonly SudokuTechnique[] = [
  "naked-single",
  "hidden-single",
  "pointing-pair",
  "naked-pair",
  "backtrack",
];

export type SudokuGradeResult = {
  solved: boolean;
  /** Hardest technique that was needed; null when the grid is complete. */
  hardest: SudokuTechnique | null;
  grade: SudokuGrade;
  uses: Record<SudokuTechnique, number>;
};

const ALL = 0x1ff;

const UNITS: readonly (readonly number[])[] = (() => {
  const units: number[][] = [];
  for (let i = 0; i < 9; i += 1) {
    units.push(Array.from({ length: 9 }, (_, j) => i * 9 + j));
    units.push(Array.from({ length: 9 }, (_, j) => j * 9 + i));
  }
  for (let b = 0; b < 9; b += 1) {
    const r0 = Math.floor(b / 3) * 3;
    const c0 = (b % 3) * 3;
    units.push(
      Array.from(
        { length: 9 },
        (_, j) => (r0 + Math.floor(j / 3)) * 9 + c0 + (j % 3),
      ),
    );
  }
  return units;
})();

const PEERS: readonly (readonly number[])[] = Array.from(
  { length: 81 },
  (_, i) => {
    const set = new Set<number>();
    for (const unit of UNITS) {
      if (unit.includes(i)) for (const c of unit) if (c !== i) set.add(c);
    }
    return [...set];
  },
);

const BOXES: readonly (readonly number[])[] = UNITS.slice(18);

function popcount(mask: number): number {
  let count = 0;
  for (let m = mask; m !== 0; m &= m - 1) count += 1;
  return count;
}

export function gradeFor(hardest: SudokuTechnique | null): SudokuGrade {
  if (
    hardest === null ||
    hardest === "naked-single" ||
    hardest === "hidden-single"
  ) {
    return "easy";
  }
  if (hardest === "pointing-pair") return "medium";
  if (hardest === "naked-pair") return "hard";
  return "expert";
}

export function gradeRank(grade: SudokuGrade): number {
  return ["easy", "medium", "hard", "expert"].indexOf(grade);
}

/**
 * Deterministic human-technique grader. Always applies the easiest available
 * technique first; `backtrack` is only reported when logic alone stalls.
 */
export function gradeSudoku(value: unknown): SudokuGradeResult {
  const parsed = parseSudokuGrid(value);
  if (parsed === null) throw new Error("Sudoku grid must be 9 by 9 digits.");

  const uses: Record<SudokuTechnique, number> = {
    "naked-single": 0,
    "hidden-single": 0,
    "pointing-pair": 0,
    "naked-pair": 0,
    backtrack: 0,
  };
  const cells = parsed.flat();
  const cand = new Array<number>(81).fill(ALL);
  let broken = false;

  const place = (index: number, digit: number): void => {
    const bit = 1 << (digit - 1);
    if ((cand[index] & bit) === 0 && cells[index] === 0) broken = true;
    cells[index] = digit;
    cand[index] = 0;
    for (const peer of PEERS[index]) {
      if (cells[peer] === digit) broken = true;
      cand[peer] &= ~bit;
    }
  };

  const seeded = cells.slice();
  cells.fill(0);
  for (let i = 0; i < 81; i += 1) if (seeded[i] !== 0) place(i, seeded[i]);

  const nakedSingles = (): boolean => {
    let progress = false;
    for (let i = 0; i < 81; i += 1) {
      if (cells[i] !== 0) continue;
      if (cand[i] === 0) {
        broken = true;
        return false;
      }
      if (popcount(cand[i]) === 1) {
        place(i, 32 - Math.clz32(cand[i]));
        uses["naked-single"] += 1;
        progress = true;
      }
    }
    return progress;
  };

  const hiddenSingle = (): boolean => {
    for (const unit of UNITS) {
      for (let d = 0; d < 9; d += 1) {
        const bit = 1 << d;
        let where = -1;
        let n = 0;
        for (const i of unit) {
          if (cells[i] === 0 && (cand[i] & bit) !== 0) {
            where = i;
            n += 1;
          }
        }
        if (n === 1) {
          place(where, d + 1);
          uses["hidden-single"] += 1;
          return true;
        }
      }
    }
    return false;
  };

  const pointingPair = (): boolean => {
    for (const box of BOXES) {
      for (let d = 0; d < 9; d += 1) {
        const bit = 1 << d;
        const spots = box.filter(
          (i) => cells[i] === 0 && (cand[i] & bit) !== 0,
        );
        if (spots.length < 2) continue;
        const sameRow = spots.every(
          (i) => Math.floor(i / 9) === Math.floor(spots[0] / 9),
        );
        const sameCol = spots.every((i) => i % 9 === spots[0] % 9);
        if (!sameRow && !sameCol) continue;
        const line = sameRow
          ? UNITS[Math.floor(spots[0] / 9) * 2]
          : UNITS[(spots[0] % 9) * 2 + 1];
        let changed = false;
        for (const i of line) {
          if (!box.includes(i) && cells[i] === 0 && (cand[i] & bit) !== 0) {
            cand[i] &= ~bit;
            changed = true;
          }
        }
        if (changed) {
          uses["pointing-pair"] += 1;
          return true;
        }
      }
    }
    return false;
  };

  const nakedPair = (): boolean => {
    for (const unit of UNITS) {
      for (let a = 0; a < 9; a += 1) {
        const ia = unit[a];
        if (cells[ia] !== 0 || popcount(cand[ia]) !== 2) continue;
        for (let b = a + 1; b < 9; b += 1) {
          const ib = unit[b];
          if (cells[ib] !== 0 || cand[ib] !== cand[ia]) continue;
          let changed = false;
          for (const i of unit) {
            if (
              i !== ia &&
              i !== ib &&
              cells[i] === 0 &&
              (cand[i] & cand[ia]) !== 0
            ) {
              cand[i] &= ~cand[ia];
              changed = true;
            }
          }
          if (changed) {
            uses["naked-pair"] += 1;
            return true;
          }
        }
      }
    }
    return false;
  };

  const complete = (): boolean => cells.every((v) => v !== 0);

  while (!broken && !complete()) {
    if (nakedSingles()) continue;
    if (broken) break;
    if (hiddenSingle()) continue;
    if (pointingPair()) continue;
    if (nakedPair()) continue;
    break;
  }

  const solved = !broken && complete();
  let hardest: SudokuTechnique | null = null;
  for (const technique of SUDOKU_TECHNIQUES) {
    if (uses[technique] > 0) hardest = technique;
  }

  if (!solved) {
    // Logic stalled (or the grid is contradictory): needs trial and error.
    uses.backtrack = countSudokuSolutions(parsed, 2) >= 1 ? 1 : 0;
    hardest = uses.backtrack > 0 ? "backtrack" : hardest;
  }

  return { solved, hardest, grade: gradeFor(hardest), uses };
}
