import { PRACTICE_CONNECTIONS_FR_ES } from "./connections-fr-es.ts";
import { PRACTICE_CONNECTIONS_IT_EN } from "./connections-it-en.ts";
import {
  PRACTICE_AUTHOR_MODEL,
  PRACTICE_JUDGE_MODEL,
  buildPracticePuzzleId,
  parsePracticePuzzleId,
  type PracticeConnectionsDefinition,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeVariant,
  type PublicPracticeConnections,
  type VerifyConnectionsResult,
} from "./types.ts";
import {
  CONNECTIONS_MAX_MISTAKES_BY_LEVEL,
  antiClusterShuffle,
  evaluateConnectionsCandidate,
} from "./validation.ts";

export const PRACTICE_CONNECTIONS: readonly PracticeConnectionsDefinition[] = [
  ...PRACTICE_CONNECTIONS_IT_EN,
  ...PRACTICE_CONNECTIONS_FR_ES,
];

const CONNECTIONS_BY_ID = new Map<string, PracticeConnectionsDefinition>(
  PRACTICE_CONNECTIONS.map((board) => [board.puzzleId, board]),
);

const SHUFFLED_WORDS_CACHE = new Map<string, readonly string[]>();

export function getPracticeConnectionsWords(
  def: PracticeConnectionsDefinition,
): readonly string[] {
  const cached = SHUFFLED_WORDS_CACHE.get(def.puzzleId);
  if (cached) return cached;
  const board = antiClusterShuffle(def.groups, def.seed);
  SHUFFLED_WORDS_CACHE.set(def.puzzleId, board);
  return board;
}

export function getPracticeConnectionsDefinition(
  params:
    | { readonly puzzleId: string }
    | {
        readonly locale: PracticeLocale;
        readonly level: PracticeLevel;
        readonly variant?: PracticeVariant;
      },
): PracticeConnectionsDefinition | null {
  if ("puzzleId" in params) {
    return CONNECTIONS_BY_ID.get(params.puzzleId.trim()) ?? null;
  }
  const id = buildPracticePuzzleId(
    "connections",
    params.locale,
    params.level,
    params.variant ?? 1,
  );
  return CONNECTIONS_BY_ID.get(id) ?? null;
}

/**
 * Projects a Connections board into a strictly spoiler-free public round:
 * emits only the anti-cluster-shuffled 16-word board and mistake limit,
 * omitting `groups`, `insight`, and any hashes.
 */
export function toPublicPracticeConnections(
  def: PracticeConnectionsDefinition,
): PublicPracticeConnections {
  return {
    puzzleId: def.puzzleId,
    game: "connections",
    level: def.level,
    locale: def.locale,
    words: [...getPracticeConnectionsWords(def)],
    maxMistakes: CONNECTIONS_MAX_MISTAKES_BY_LEVEL[def.level],
    authorModel: PRACTICE_AUTHOR_MODEL,
    judgeModel: PRACTICE_JUDGE_MODEL,
  };
}

export function listPublicPracticeConnections(filter?: {
  readonly locale?: PracticeLocale;
  readonly level?: PracticeLevel;
}): PublicPracticeConnections[] {
  return PRACTICE_CONNECTIONS.filter(
    (board) =>
      (!filter?.locale || board.locale === filter.locale) &&
      (!filter?.level || board.level === filter.level),
  ).map(toPublicPracticeConnections);
}

/**
 * Evaluates a 4-word submission against a local MIT Connections board with
 * exact BeatAI input bounds, duplicate-word protection, and null-label 3/4 almost.
 */
export function verifyPracticeConnections(input: {
  readonly puzzleId?: string | null;
  readonly level: PracticeLevel;
  readonly locale?: PracticeLocale;
  readonly words: readonly string[];
}): VerifyConnectionsResult {
  if (
    !Array.isArray(input.words) ||
    input.words.length > 16 ||
    input.words.some((w) => typeof w !== "string" || w.length > 128)
  ) {
    return { ok: false, error: "Invalid connections words" };
  }

  let def: PracticeConnectionsDefinition | null = null;
  if (input.puzzleId) {
    const parsed = parsePracticePuzzleId(input.puzzleId);
    if (parsed && parsed.game === "connections") {
      const canonicalId = buildPracticePuzzleId(
        parsed.game,
        parsed.locale,
        parsed.level,
        parsed.variant,
      );
      def = CONNECTIONS_BY_ID.get(canonicalId) ?? null;
    }
  }
  if (!def) {
    def = getPracticeConnectionsDefinition({
      locale: input.locale ?? "it",
      level: input.level,
      variant: 1,
    });
  }
  if (!def) {
    return { ok: false, error: "Connections practice puzzle not found" };
  }

  const verdict = evaluateConnectionsCandidate(input.words, def.groups);
  return {
    ok: true,
    game: "connections",
    matched: verdict.matched,
    almost: verdict.almost,
    groupLabel: verdict.groupLabel,
    groupTier: verdict.groupTier,
    source: "practice",
  };
}
