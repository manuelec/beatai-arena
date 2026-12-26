import type { PuzzleLevel } from "../types.ts";

import { gradeRank, gradeSudoku } from "./grader.ts";
import type { SudokuGradeResult } from "./grader.ts";
import { countSudokuSolutions } from "./solver.ts";
import { SUDOKU_CLUE_TARGET, SUDOKU_GRADE_BY_LEVEL } from "./types.ts";
import type { SudokuGrade, SudokuPuzzle } from "./types.ts";

const MAX_SEED = 0xffffffff;
const LEVELS: readonly PuzzleLevel[] = ["base", "intermediate", "advanced"];

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    const current = copy[index];
    copy[index] = copy[swapIndex];
    copy[swapIndex] = current;
  }
  return copy;
}

function completedGrid(rng: () => number): number[][] {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  const rowOrder = shuffle([0, 1, 2], rng).flatMap((band) =>
    shuffle([0, 1, 2], rng).map((offset) => band * 3 + offset),
  );
  const columnOrder = shuffle([0, 1, 2], rng).flatMap((stack) =>
    shuffle([0, 1, 2], rng).map((offset) => stack * 3 + offset),
  );

  return rowOrder.map((row) =>
    columnOrder.map(
      (column) => digits[(column + Math.floor(row / 3) + 3 * (row % 3)) % 9],
    ),
  );
}

function clueCount(grid: readonly (readonly number[])[]): number {
  let count = 0;
  for (const row of grid) {
    for (const value of row) {
      if (value !== 0) count += 1;
    }
  }
  return count;
}

const MAX_ATTEMPTS = 60;

/**
 * Removes clues while the grid stays solvable by pure logic (so it is also
 * unique) and never needs a technique harder than `maxGrade`.
 */
function dig(
  grid: number[][],
  positions: readonly number[],
  target: number,
  maxGrade: SudokuGrade,
): number[][] {
  const next = grid.map((row) => row.slice());
  let clues = clueCount(next);
  const limit = gradeRank(maxGrade);

  for (const position of positions) {
    if (clues <= target) break;
    const row = Math.floor(position / 9);
    const column = position % 9;
    if (next[row][column] === 0) continue;

    const saved = next[row][column];
    next[row][column] = 0;
    const graded = gradeSudoku(next);
    if (graded.solved && gradeRank(graded.grade) <= limit) {
      clues -= 1;
    } else {
      next[row][column] = saved;
    }
  }

  return next;
}

function hardnessScore(uses: SudokuGradeResult["uses"]): number {
  return (
    uses["naked-pair"] * 1000 +
    uses["pointing-pair"] * 100 +
    uses["hidden-single"]
  );
}

const CLIMB_STEPS = 400;

/**
 * Keeps the clue count fixed and swaps one clue for a removed cell, accepting
 * only swaps that stay logic-solvable within `maxGrade` and do not lower the
 * hardness, until the grid reaches `wanted`.
 */
function climb(
  grid: number[][],
  solution: readonly (readonly number[])[],
  rng: () => number,
  wanted: SudokuGrade,
): number[][] {
  const current = grid.map((row) => row.slice());
  const goal = gradeRank(wanted);
  let state = gradeSudoku(current);
  let score = hardnessScore(state.uses);

  for (
    let step = 0;
    step < CLIMB_STEPS && gradeRank(state.grade) < goal;
    step += 1
  ) {
    const filled: number[] = [];
    const empty: number[] = [];
    for (let index = 0; index < 81; index += 1) {
      (current[Math.floor(index / 9)][index % 9] === 0 ? empty : filled).push(
        index,
      );
    }
    const drop = filled[Math.floor(rng() * filled.length)];
    const add = empty[Math.floor(rng() * empty.length)];
    const [dr, dc] = [Math.floor(drop / 9), drop % 9];
    const [ar, ac] = [Math.floor(add / 9), add % 9];
    const saved = current[dr][dc];
    current[dr][dc] = 0;
    current[ar][ac] = solution[ar][ac];

    const trial = gradeSudoku(current);
    const trialScore = hardnessScore(trial.uses);
    if (trial.solved && gradeRank(trial.grade) <= goal && trialScore >= score) {
      state = trial;
      score = trialScore;
    } else {
      current[dr][dc] = saved;
      current[ar][ac] = 0;
    }
  }

  return current;
}

function buildLevel(
  seed: number,
  level: PuzzleLevel,
  solution: readonly (readonly number[])[],
  rng: () => number,
): SudokuPuzzle | null {
  const positions = shuffle(
    Array.from({ length: 81 }, (_, index) => index),
    rng,
  );
  const grade = SUDOKU_GRADE_BY_LEVEL[level];
  const dug = dig(
    solution.map((row) => row.slice()),
    positions,
    SUDOKU_CLUE_TARGET[level],
    grade,
  );
  const givens = climb(dug, solution, rng, grade);
  const ok =
    clueCount(givens) === SUDOKU_CLUE_TARGET[level] &&
    gradeSudoku(givens).grade === grade &&
    countSudokuSolutions(givens, 2) === 1;
  if (!ok) return null;
  return {
    kind: "sudoku",
    level,
    seed,
    givens,
    solution: solution.map((row) => row.slice()),
  };
}

/** Same solution for every level; each level is graded independently. */
function buildLadder(seed: number): Record<PuzzleLevel, SudokuPuzzle> | null {
  const rng = mulberry32(seed);
  const solution = completedGrid(rng);
  const result: Partial<Record<PuzzleLevel, SudokuPuzzle>> = {};

  for (const level of LEVELS) {
    for (
      let attempt = 0;
      attempt < MAX_ATTEMPTS && !result[level];
      attempt += 1
    ) {
      const built = buildLevel(seed, level, solution, rng);
      if (built) result[level] = built;
    }
    if (!result[level]) return null;
  }

  return result as Record<PuzzleLevel, SudokuPuzzle>;
}

const ladderCache = new Map<number, Record<PuzzleLevel, SudokuPuzzle>>();

export function generateSudoku(input: {
  seed: number;
  level: PuzzleLevel;
}): SudokuPuzzle {
  if (
    !Number.isInteger(input.seed) ||
    input.seed < 0 ||
    input.seed > MAX_SEED
  ) {
    throw new Error("Sudoku seed must be an integer from 0 to 4294967295.");
  }

  if (!LEVELS.includes(input.level)) {
    throw new Error("Sudoku level must be base, intermediate, or advanced.");
  }

  let ladder = ladderCache.get(input.seed);
  if (ladder === undefined) {
    const built = buildLadder(input.seed);
    if (built === null) {
      throw new Error(
        "Sudoku generator could not reach the graded clue targets for this seed.",
      );
    }
    ladder = built;
    if (ladderCache.size > 64) ladderCache.clear();
    ladderCache.set(input.seed, ladder);
  }

  const puzzle = ladder[input.level];
  return {
    ...puzzle,
    givens: puzzle.givens.map((row) => row.slice()),
    solution: puzzle.solution.map((row) => row.slice()),
  };
}
