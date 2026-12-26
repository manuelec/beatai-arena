import { PRACTICE_REASONING_EN } from "./reasoning-en.ts";
import { PRACTICE_REASONING_ES } from "./reasoning-es.ts";
import { PRACTICE_REASONING_FR } from "./reasoning-fr.ts";
import { PRACTICE_REASONING_IT } from "./reasoning-it.ts";
import {
  PRACTICE_AUTHOR_MODEL,
  PRACTICE_JUDGE_MODEL,
  buildPracticePuzzleId,
  parsePracticePuzzleId,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeReasoningDefinition,
  type PracticeReasoningLevel,
  type PracticeVariant,
  type PublicPracticeReasoning,
  type VerifyReasoningResult,
} from "./types.ts";

export const PRACTICE_REASONING: readonly PracticeReasoningDefinition[] = [
  ...PRACTICE_REASONING_IT,
  ...PRACTICE_REASONING_EN,
  ...PRACTICE_REASONING_FR,
  ...PRACTICE_REASONING_ES,
];

const REASONING_BY_ID = new Map<string, PracticeReasoningDefinition>(
  PRACTICE_REASONING.map((dossier) => [dossier.puzzleId, dossier]),
);

export function getPracticeReasoningDefinition(
  params:
    | { readonly puzzleId: string }
    | {
        readonly locale: PracticeLocale;
        readonly level: PracticeLevel;
        readonly variant?: PracticeVariant;
      },
): PracticeReasoningDefinition | null {
  if ("puzzleId" in params) {
    return REASONING_BY_ID.get(params.puzzleId.trim()) ?? null;
  }
  if (params.level === "base") return null;
  const id = buildPracticePuzzleId(
    "ai-reasoning-error",
    params.locale,
    params.level,
    params.variant ?? 1,
  );
  return REASONING_BY_ID.get(id) ?? null;
}

/**
 * Projects a Reasoning dossier into a strictly spoiler-free public round:
 * omits `flawedStepIndex`, `correctTrapChoice`, `insight`, and any hashes.
 */
export function toPublicPracticeReasoning(
  def: PracticeReasoningDefinition,
): PublicPracticeReasoning {
  return {
    puzzleId: def.puzzleId,
    game: "ai-reasoning-error",
    level: def.level,
    locale: def.locale,
    title: def.title,
    scenario: def.scenario,
    steps: def.steps.map((step) => ({ index: step.index, text: step.text })),
    aiConclusion: def.aiConclusion,
    trapChoices: [
      def.trapChoices[0],
      def.trapChoices[1],
      def.trapChoices[2],
      def.trapChoices[3],
    ],
    maxAttempts: 2,
    authorModel: PRACTICE_AUTHOR_MODEL,
    judgeModel: PRACTICE_JUDGE_MODEL,
  };
}

export function listPublicPracticeReasoning(filter?: {
  readonly locale?: PracticeLocale;
  readonly level?: PracticeReasoningLevel;
}): PublicPracticeReasoning[] {
  return PRACTICE_REASONING.filter(
    (dossier) =>
      (!filter?.locale || dossier.locale === filter.locale) &&
      (!filter?.level || dossier.level === filter.level),
  ).map(toPublicPracticeReasoning);
}

/**
 * Verifies a `(stepIndex, choice)` verdict against a local MIT Reasoning dossier.
 * Explicitly rejects `level === "base"` with `"Invalid reasoning level"`.
 */
export function verifyPracticeReasoning(input: {
  readonly puzzleId?: string | null;
  readonly level: PracticeLevel;
  readonly locale?: PracticeLocale;
  readonly stepIndex: number;
  readonly choice: string;
}): VerifyReasoningResult {
  if (input.level === "base") {
    return { ok: false, error: "Invalid reasoning level" };
  }
  if (
    typeof input.stepIndex !== "number" ||
    !Number.isInteger(input.stepIndex) ||
    input.stepIndex < 0 ||
    input.stepIndex > 64 ||
    typeof input.choice !== "string" ||
    input.choice.length > 512
  ) {
    return { ok: false, error: "Invalid reasoning verdict" };
  }

  let def: PracticeReasoningDefinition | null = null;
  if (input.puzzleId) {
    const parsed = parsePracticePuzzleId(input.puzzleId);
    if (parsed && parsed.game === "ai-reasoning-error") {
      const canonicalId = buildPracticePuzzleId(
        parsed.game,
        parsed.locale,
        parsed.level,
        parsed.variant,
      );
      def = REASONING_BY_ID.get(canonicalId) ?? null;
    }
  }
  if (!def) {
    def = getPracticeReasoningDefinition({
      locale: input.locale ?? "it",
      level: input.level,
      variant: 1,
    });
  }
  if (!def) {
    return { ok: false, error: "Reasoning practice puzzle not found" };
  }

  const trimmedChoice = input.choice.trim();
  if (!trimmedChoice) {
    return {
      ok: true,
      game: "ai-reasoning-error",
      correct: false,
      stepIsFlawed: false,
      source: "practice",
    };
  }

  const stepIsFlawed = input.stepIndex === def.flawedStepIndex;
  const correct =
    stepIsFlawed && trimmedChoice === def.correctTrapChoice.trim();

  return {
    ok: true,
    game: "ai-reasoning-error",
    correct,
    stepIsFlawed,
    source: "practice",
  };
}
