import {
  getPracticeConnectionsDefinition,
  listPublicPracticeConnections,
  toPublicPracticeConnections,
  verifyPracticeConnections,
} from "./connections.ts";
import {
  getPracticeReasoningDefinition,
  listPublicPracticeReasoning,
  toPublicPracticeReasoning,
  verifyPracticeReasoning,
} from "./reasoning.ts";
import {
  getPracticeSequenceDefinition,
  listPublicPracticeSequences,
  toPublicPracticeSequence,
  verifyPracticeSequence,
} from "./sequences.ts";
import {
  buildPracticePuzzleId,
  parsePracticePuzzleId,
  type PracticeExplanation,
  type PracticeGame,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeVariant,
  type PublicPracticeConnections,
  type PublicPracticeReasoning,
  type PublicPracticeRound,
  type PublicPracticeSequence,
  type VerifyPracticeRequest,
  type VerifyPracticeResult,
} from "./types.ts";

export {
  PRACTICE_AUTHOR_MODEL,
  PRACTICE_GAMES,
  PRACTICE_JUDGE_MODEL,
  PRACTICE_VARIANTS,
  buildPracticePuzzleId,
  checkPracticePuzzleIdForGame,
  isPracticePuzzleId,
  parsePracticePuzzleId,
  type ParsedPracticePuzzleId,
  type PracticePuzzleIdCheck,
  type PracticeConnectionsDefinition,
  type PracticeConnectionsGroup,
  type PracticeExplanation,
  type PracticeGame,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeReasoningDefinition,
  type PracticeReasoningLevel,
  type PracticeReasoningStep,
  type PracticeSequenceDefinition,
  type PracticeVariant,
  type PublicPracticeConnections,
  type PublicPracticeReasoning,
  type PublicPracticeRound,
  type PublicPracticeSequence,
  type VerifyConnectionsResult,
  type VerifyPracticeError,
  type VerifyPracticeRequest,
  type VerifyPracticeResult,
  type VerifyReasoningResult,
  type VerifySequenceResult,
  type VerifySource,
} from "./types.ts";

export {
  CONNECTIONS_MAX_MISTAKES_BY_LEVEL,
  STEP_NUMBER_LEAK_RE,
  antiClusterShuffle,
  canonicalSequenceToken,
  checkConnectionsSpread,
  evaluateConnectionsCandidate,
  isIndexAwareTrivialNumeric,
  isNonFiniteSequenceToken,
  isPeriodicAtMostTwo,
  isTrivialSequence,
  normalizeConnectionsWord,
  normalizeSequenceAnswer,
  normalizeUnicodeNumericForm,
  validateConnectionsDefinition,
  validatePracticeSequence,
  validateReasoningDefinition,
  type ValidationOutcome,
} from "./validation.ts";

export {
  assertZeroLeakPublicPayload,
  findLeakedSecretFieldPaths,
  hasLeakedSecretFields,
} from "./zero-leak.ts";

export {
  listPublicPracticeSequences,
  toPublicPracticeSequence,
  verifyPracticeSequence,
} from "./sequences.ts";

export {
  listPublicPracticeConnections,
  toPublicPracticeConnections,
  verifyPracticeConnections,
} from "./connections.ts";

export {
  listPublicPracticeReasoning,
  toPublicPracticeReasoning,
  verifyPracticeReasoning,
} from "./reasoning.ts";

/**
 * Lists spoiler-free public MIT practice rounds across all 3 offline packs.
 */
export function listPublicPracticeRounds(filter?: {
  readonly game?: PracticeGame;
  readonly locale?: PracticeLocale;
  readonly level?: PracticeLevel;
}): PublicPracticeRound[] {
  const rounds: PublicPracticeRound[] = [];
  if (!filter?.game || filter.game === "sequence") {
    rounds.push(
      ...listPublicPracticeSequences({
        locale: filter?.locale,
        level: filter?.level,
      }),
    );
  }
  if (!filter?.game || filter.game === "connections") {
    rounds.push(
      ...listPublicPracticeConnections({
        locale: filter?.locale,
        level: filter?.level,
      }),
    );
  }
  if (!filter?.game || filter.game === "ai-reasoning-error") {
    if (filter?.level !== "base") {
      rounds.push(
        ...listPublicPracticeReasoning({
          locale: filter?.locale,
          level: filter?.level,
        }),
      );
    }
  }
  return rounds;
}

/**
 * Fetches a single spoiler-free public MIT practice round by `puzzleId` or by
 * `(game, locale, level, variant)`. Returns `null` when unavailable (e.g.
 * `ai-reasoning-error` at `base` tier).
 */
export function getPublicPracticeRound(
  query:
    | { readonly puzzleId: string }
    | {
        readonly game: PracticeGame;
        readonly locale: PracticeLocale;
        readonly level: PracticeLevel;
        readonly variant?: PracticeVariant;
      },
): PublicPracticeRound | null {
  if ("puzzleId" in query) {
    const parsed = parsePracticePuzzleId(query.puzzleId);
    if (!parsed) return null;
    const canonicalId = buildPracticePuzzleId(
      parsed.game,
      parsed.locale,
      parsed.level,
      parsed.variant,
    );
    if (parsed.game === "sequence") {
      const def = getPracticeSequenceDefinition({ puzzleId: canonicalId });
      return def ? toPublicPracticeSequence(def) : null;
    }
    if (parsed.game === "connections") {
      const def = getPracticeConnectionsDefinition({ puzzleId: canonicalId });
      return def ? toPublicPracticeConnections(def) : null;
    }
    const def = getPracticeReasoningDefinition({ puzzleId: canonicalId });
    return def ? toPublicPracticeReasoning(def) : null;
  }

  const variant: PracticeVariant = query.variant ?? 1;
  if (query.game === "sequence") {
    const def = getPracticeSequenceDefinition({
      locale: query.locale,
      level: query.level,
      variant,
    });
    return def ? toPublicPracticeSequence(def) : null;
  }
  if (query.game === "connections") {
    const def = getPracticeConnectionsDefinition({
      locale: query.locale,
      level: query.level,
      variant,
    });
    return def ? toPublicPracticeConnections(def) : null;
  }
  if (query.level === "base") return null;
  const def = getPracticeReasoningDefinition({
    locale: query.locale,
    level: query.level,
    variant,
  });
  return def ? toPublicPracticeReasoning(def) : null;
}

/**
 * Unified local offline answer verifier for all 3 MIT practice packs.
 */
export function verifyPracticeAnswer(
  request: VerifyPracticeRequest,
): VerifyPracticeResult {
  if (request.game === "sequence") {
    return verifyPracticeSequence(request);
  }
  if (request.game === "connections") {
    return verifyPracticeConnections(request);
  }
  if (request.game === "ai-reasoning-error") {
    return verifyPracticeReasoning(request);
  }
  return { ok: false, error: "Unsupported practice game" };
}

/**
 * Post-round explanation lookup: call ONLY after a round reaches a terminal
 * state (`won` or `lost`), never during active play.
 */
export function getPracticeExplanation(
  puzzleId: string,
): PracticeExplanation | null {
  const parsed = parsePracticePuzzleId(puzzleId);
  if (!parsed) return null;
  const canonicalId = buildPracticePuzzleId(
    parsed.game,
    parsed.locale,
    parsed.level,
    parsed.variant,
  );
  if (parsed.game === "sequence") {
    const def = getPracticeSequenceDefinition({ puzzleId: canonicalId });
    return def
      ? {
          puzzleId: def.puzzleId,
          game: def.game,
          locale: def.locale,
          level: def.level,
          insight: def.insight,
        }
      : null;
  }
  if (parsed.game === "connections") {
    const def = getPracticeConnectionsDefinition({ puzzleId: canonicalId });
    return def
      ? {
          puzzleId: def.puzzleId,
          game: def.game,
          locale: def.locale,
          level: def.level,
          insight: def.insight,
        }
      : null;
  }
  const def = getPracticeReasoningDefinition({ puzzleId: canonicalId });
  return def
    ? {
        puzzleId: def.puzzleId,
        game: def.game,
        locale: def.locale,
        level: def.level,
        insight: def.insight,
      }
    : null;
}

/**
 * Typed convenience helpers for callers targeting a specific practice pack.
 */
export function getPublicPracticeSequence(
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant = 1,
): PublicPracticeSequence | null {
  const def = getPracticeSequenceDefinition({ locale, level, variant });
  return def ? toPublicPracticeSequence(def) : null;
}

export function getPublicPracticeConnections(
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant = 1,
): PublicPracticeConnections | null {
  const def = getPracticeConnectionsDefinition({ locale, level, variant });
  return def ? toPublicPracticeConnections(def) : null;
}

export function getPublicPracticeReasoning(
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant = 1,
): PublicPracticeReasoning | null {
  const def = getPracticeReasoningDefinition({ locale, level, variant });
  return def ? toPublicPracticeReasoning(def) : null;
}
