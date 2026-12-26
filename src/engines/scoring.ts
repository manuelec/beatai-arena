import type { LeaderboardGameRow, PuzzleLevel } from "./types.ts";
import { PLAY_GAMES, type PlayGame } from "./levels.ts";

/**
 * Official Fair Weighted Scoring. Every challenge has a stake `W` per tier:
 * a success is `+W pt` for the Humans, a wrong answer / timeout / abandon is
 * `+W pt` for the AI. Training (`base`) is always `0 pt` and unranked. Medium
 * to Hard is an exact 2× multiplier. Pure module: no I/O, no schema change.
 */
export const GAME_SCORING_WEIGHTS: Readonly<
  Record<PlayGame, Readonly<Record<PuzzleLevel, number>>>
> = {
  "ai-reasoning-error": { base: 0, intermediate: 5, advanced: 10 },
  "firewall-defense": { base: 0, intermediate: 4, advanced: 8 },
  sudoku: { base: 0, intermediate: 3, advanced: 6 },
  "circuit-path": { base: 0, intermediate: 3, advanced: 6 },
  connections: { base: 0, intermediate: 3, advanced: 6 },
  "word-grid": { base: 0, intermediate: 2, advanced: 4 },
  sequence: { base: 0, intermediate: 2, advanced: 4 },
};

/** Fallback stake for retired legacy types still present in old rows. */
const LEGACY_FALLBACK: Readonly<Record<PuzzleLevel, number>> = {
  base: 0,
  intermediate: 2,
  advanced: 4,
};

const ACTIVE = new Set<string>(PLAY_GAMES);

export function normalizeScoringGame(raw: string): string {
  const key = raw.trim().toLowerCase();
  switch (key) {
    case "firewall":
      return "firewall-defense";
    case "circuit":
      return "circuit-path";
    case "reasoning":
      return "ai-reasoning-error";
    case "logical-sequence":
      return "sequence";
    default:
      return key;
  }
}

export function pointsForChallenge(game: string, level: PuzzleLevel): number {
  if (level === "base") return 0;
  const key = normalizeScoringGame(game);
  if (ACTIVE.has(key)) {
    return GAME_SCORING_WEIGHTS[key as PlayGame][level];
  }
  return LEGACY_FALLBACK[level];
}

export type WeightedScoreboard = {
  humanPoints: number;
  aiPoints: number;
  humanWins: number;
  aiWins: number;
  attempts: number;
};

export function weightedScoreboardFromGameRows(
  rows: readonly LeaderboardGameRow[],
): WeightedScoreboard {
  const total: WeightedScoreboard = {
    humanPoints: 0,
    aiPoints: 0,
    humanWins: 0,
    aiWins: 0,
    attempts: 0,
  };
  for (const row of rows) {
    if (row.level !== "intermediate" && row.level !== "advanced") continue;
    const weight = pointsForChallenge(row.type, row.level);
    const aiWins = row.fail_count + row.abandoned_count;
    total.humanPoints += row.success_count * weight;
    total.aiPoints += aiWins * weight;
    total.humanWins += row.success_count;
    total.aiWins += aiWins;
    total.attempts += row.attempt_count;
  }
  return total;
}
