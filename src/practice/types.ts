import type { Locale, PuzzleLevel } from "../engines/types.ts";

export type PracticeGame = "sequence" | "connections" | "ai-reasoning-error";
export type PracticeLevel = PuzzleLevel;
export type PracticeReasoningLevel = "intermediate" | "advanced";
export type PracticeLocale = Locale;
export type PracticeVariant = 1 | 2 | 3;

export const PRACTICE_GAMES: readonly PracticeGame[] = [
  "sequence",
  "connections",
  "ai-reasoning-error",
];

export const PRACTICE_VARIANTS: readonly PracticeVariant[] = [1, 2, 3];

export const PRACTICE_AUTHOR_MODEL = "beatai-arena-mit-practice" as const;
export const PRACTICE_JUDGE_MODEL =
  "deterministic-feasibility-firewall" as const;

export type ParsedPracticePuzzleId = {
  readonly game: PracticeGame;
  readonly locale: PracticeLocale;
  readonly level: PracticeLevel;
  readonly variant: PracticeVariant;
};

const PRACTICE_ID_RE =
  /^practice:(sequence|connections|ai-reasoning-error):(it|en|fr|es):(base|intermediate|advanced):([1-3])$/;

/**
 * Parses a practice puzzle ID (`practice:<game>:<locale>:<level>:<1-3>`).
 * Explicitly rejects `ai-reasoning-error` at `base` tier.
 */
export function parsePracticePuzzleId(
  puzzleId: string | null | undefined,
): ParsedPracticePuzzleId | null {
  if (typeof puzzleId !== "string") return null;
  const match = PRACTICE_ID_RE.exec(puzzleId.trim());
  if (!match) return null;
  const game = match[1] as PracticeGame;
  const locale = match[2] as PracticeLocale;
  const level = match[3] as PracticeLevel;
  const variant = Number(match[4]) as PracticeVariant;
  if (game === "ai-reasoning-error" && level === "base") {
    return null;
  }
  return { game, locale, level, variant };
}

/**
 * Type guard verifying whether a string is a valid MIT practice puzzle ID.
 */
export function isPracticePuzzleId(
  puzzleId: string | null | undefined,
): puzzleId is string {
  return parsePracticePuzzleId(puzzleId) !== null;
}

export function buildPracticePuzzleId(
  game: PracticeGame,
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant,
): string {
  return `practice:${game}:${locale}:${level}:${variant}`;
}

export type PracticePuzzleIdCheck =
  | { readonly kind: "none" }
  | {
      readonly kind: "match";
      readonly parsed: ParsedPracticePuzzleId;
      readonly canonicalId: string;
    }
  | { readonly kind: "error"; readonly error: string };

/**
 * Validates an optional `puzzleId` against a specific `expectedGame`.
 * Non-`practice:` IDs (e.g. remote UUIDs or omitted IDs) return `{ kind: "none" }`,
 * matching practice IDs return `{ kind: "match", parsed, canonicalId }`, and
 * cross-game or malformed `practice:*` IDs return `{ kind: "error", error }`.
 */
export function checkPracticePuzzleIdForGame(
  puzzleId: string | null | undefined,
  expectedGame: PracticeGame,
): PracticePuzzleIdCheck {
  if (typeof puzzleId !== "string") return { kind: "none" };
  const trimmed = puzzleId.trim();
  if (!trimmed.startsWith("practice:")) return { kind: "none" };

  const parsed = parsePracticePuzzleId(trimmed);
  if (!parsed) {
    const secondSegment = trimmed.split(":")[1];
    if (
      secondSegment &&
      secondSegment !== expectedGame &&
      (secondSegment === "sequence" ||
        secondSegment === "connections" ||
        secondSegment === "ai-reasoning-error")
    ) {
      return { kind: "error", error: "Puzzle ID game mismatch" };
    }
    return { kind: "error", error: "Invalid practice puzzle ID" };
  }
  if (parsed.game !== expectedGame) {
    return { kind: "error", error: "Puzzle ID game mismatch" };
  }
  return {
    kind: "match",
    parsed,
    canonicalId: buildPracticePuzzleId(
      parsed.game,
      parsed.locale,
      parsed.level,
      parsed.variant,
    ),
  };
}

// ---------------------------------------------------------------------------
// Sequence practice types
// ---------------------------------------------------------------------------

export type PracticeSequenceDefinition = {
  readonly puzzleId: string;
  readonly game: "sequence";
  readonly level: PracticeLevel;
  readonly locale: PracticeLocale;
  readonly variant: PracticeVariant;
  readonly domain: "logical";
  readonly prompt: string;
  readonly items: readonly string[];
  readonly answer: string;
  readonly insight: string;
};

export type PublicPracticeSequence = {
  readonly puzzleId: string;
  readonly game: "sequence";
  readonly level: PracticeLevel;
  readonly locale: PracticeLocale;
  readonly domain: "logical";
  readonly prompt: string;
  readonly items: readonly string[];
  readonly authorModel: typeof PRACTICE_AUTHOR_MODEL;
  readonly judgeModel: typeof PRACTICE_JUDGE_MODEL;
};

// ---------------------------------------------------------------------------
// Connections practice types
// ---------------------------------------------------------------------------

export type PracticeConnectionsGroup = {
  readonly category: string;
  readonly words: readonly [string, string, string, string];
};

export type PracticeConnectionsDefinition = {
  readonly puzzleId: string;
  readonly game: "connections";
  readonly level: PracticeLevel;
  readonly locale: PracticeLocale;
  readonly variant: PracticeVariant;
  readonly seed: number;
  readonly groups: readonly [
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
  ];
  readonly insight: string;
};

export type PublicPracticeConnections = {
  readonly puzzleId: string;
  readonly game: "connections";
  readonly level: PracticeLevel;
  readonly locale: PracticeLocale;
  readonly words: readonly string[];
  readonly maxMistakes: number;
  readonly authorModel: typeof PRACTICE_AUTHOR_MODEL;
  readonly judgeModel: typeof PRACTICE_JUDGE_MODEL;
};

// ---------------------------------------------------------------------------
// Reasoning ("Catch the Bluff / Smaschera l'IA") practice types
// ---------------------------------------------------------------------------

export type PracticeReasoningStep = {
  readonly index: number;
  readonly text: string;
};

export type PracticeReasoningDefinition = {
  readonly puzzleId: string;
  readonly game: "ai-reasoning-error";
  readonly level: PracticeReasoningLevel;
  readonly locale: PracticeLocale;
  readonly variant: PracticeVariant;
  readonly title: string;
  readonly scenario: string;
  readonly steps: readonly PracticeReasoningStep[];
  readonly aiConclusion: string;
  readonly trapChoices: readonly [string, string, string, string];
  readonly flawedStepIndex: number;
  readonly correctTrapChoice: string;
  readonly insight: string;
};

export type PublicPracticeReasoning = {
  readonly puzzleId: string;
  readonly game: "ai-reasoning-error";
  readonly level: PracticeReasoningLevel;
  readonly locale: PracticeLocale;
  readonly title: string;
  readonly scenario: string;
  readonly steps: readonly PracticeReasoningStep[];
  readonly aiConclusion: string;
  readonly trapChoices: readonly [string, string, string, string];
  readonly maxAttempts: 2;
  readonly authorModel: typeof PRACTICE_AUTHOR_MODEL;
  readonly judgeModel: typeof PRACTICE_JUDGE_MODEL;
};

export type PublicPracticeRound =
  PublicPracticeSequence | PublicPracticeConnections | PublicPracticeReasoning;

export type PracticeExplanation = {
  readonly puzzleId: string;
  readonly game: PracticeGame;
  readonly locale: PracticeLocale;
  readonly level: PracticeLevel;
  readonly insight: string;
};

// ---------------------------------------------------------------------------
// Verification request & result contracts
// ---------------------------------------------------------------------------

export type VerifySource = "rpc" | "live-row" | "static" | "practice";

export type VerifyPracticeError = {
  readonly ok: false;
  readonly error: string;
};

export type VerifySequenceResult =
  | {
      readonly ok: true;
      readonly game: "sequence";
      readonly correct: boolean;
      readonly source: VerifySource;
    }
  | VerifyPracticeError;

export type VerifyConnectionsResult =
  | {
      readonly ok: true;
      readonly game: "connections";
      readonly matched: boolean;
      readonly almost: boolean;
      readonly groupLabel: string | null;
      readonly groupTier: number | null;
      readonly source: VerifySource;
    }
  | VerifyPracticeError;

export type VerifyReasoningResult =
  | {
      readonly ok: true;
      readonly game: "ai-reasoning-error";
      readonly correct: boolean;
      readonly stepIsFlawed: boolean;
      readonly source: VerifySource;
    }
  | VerifyPracticeError;

export type VerifyPracticeRequest =
  | {
      readonly game: "sequence";
      readonly puzzleId?: string | null;
      readonly level: PracticeLevel;
      readonly locale?: PracticeLocale;
      readonly answer: string;
    }
  | {
      readonly game: "connections";
      readonly puzzleId?: string | null;
      readonly level: PracticeLevel;
      readonly locale?: PracticeLocale;
      readonly words: readonly string[];
    }
  | {
      readonly game: "ai-reasoning-error";
      readonly puzzleId?: string | null;
      readonly level: PracticeLevel;
      readonly locale?: PracticeLocale;
      readonly stepIndex: number;
      readonly choice: string;
    };

export type VerifyPracticeResult =
  VerifySequenceResult | VerifyConnectionsResult | VerifyReasoningResult;
