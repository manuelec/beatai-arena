import {
  PRACTICE_AUTHOR_MODEL,
  PRACTICE_JUDGE_MODEL,
  buildPracticePuzzleId,
  parsePracticePuzzleId,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeSequenceDefinition,
  type PracticeVariant,
  type PublicPracticeSequence,
  type VerifySequenceResult,
} from "./types.ts";
import {
  isNonFiniteSequenceToken,
  normalizeSequenceAnswer,
} from "./validation.ts";

const SEQUENCE_PROMPT_BY_LOCALE: Readonly<Record<PracticeLocale, string>> = {
  it: "Individua la regola della sequenza e inserisci il numero che sostituisce «?».",
  en: "Find the rule behind the sequence and enter the number that replaces “?”.",
  fr: "Identifiez la règle de la suite et saisissez le nombre qui remplace « ? ».",
  es: "Descubre la regla de la secuencia e introduce el número que sustituye a «?».",
};

function makeSequence(
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant,
  visibleNumbers: readonly number[],
  expected: number,
  insight: string,
): PracticeSequenceDefinition {
  return {
    puzzleId: buildPracticePuzzleId("sequence", locale, level, variant),
    game: "sequence",
    level,
    locale,
    variant,
    domain: "logical",
    prompt: SEQUENCE_PROMPT_BY_LOCALE[locale],
    items: [...visibleNumbers.map(String), "?"],
    answer: String(expected),
    insight,
  };
}

export const PRACTICE_SEQUENCES: readonly PracticeSequenceDefinition[] = [
  // ---- Italian (IT) ----
  makeSequence(
    "it",
    "base",
    1,
    [2, 6, 12, 16, 32, 36],
    72,
    "Le operazioni si alternano: +4 e poi ×2 (36 × 2 = 72).",
  ),
  makeSequence(
    "it",
    "base",
    2,
    [5, 7, 11, 17, 25, 35],
    47,
    "Gli incrementi crescono di 2 a ogni passo: +2, +4, +6, +8, +10, +12 (35 + 12 = 47).",
  ),
  makeSequence(
    "it",
    "base",
    3,
    [1, 2, 5, 10, 13, 26],
    29,
    "Le operazioni si alternano: ×2 e poi +3 (26 + 3 = 29).",
  ),
  makeSequence(
    "it",
    "intermediate",
    1,
    [5, 9, 16, 29, 54],
    103,
    "Ogni termine segue a(n) = 2·a(n−1) − n partendo da 5 (2×54 − 5 = 103).",
  ),
  makeSequence(
    "it",
    "intermediate",
    2,
    [4, 6, 9, 14, 21, 32],
    45,
    "A ogni passo si somma il numero primo successivo: +2, +3, +5, +7, +11, +13 (32 + 13 = 45).",
  ),
  makeSequence(
    "it",
    "intermediate",
    3,
    [2, 3, 7, 12, 21, 35],
    58,
    "Ogni numero dal terzo in poi è la somma dei due precedenti più 2 (21 + 35 + 2 = 58).",
  ),
  makeSequence(
    "it",
    "advanced",
    1,
    [2, 10, 30, 68, 130],
    222,
    "Ogni termine vale n³ + n per n = 1..6 (6³ + 6 = 222).",
  ),
  makeSequence(
    "it",
    "advanced",
    2,
    [2, 3, 8, 31, 154],
    923,
    "Il moltiplicatore cresce di 1 a ogni passo e si sottrae 1: ×2−1, ×3−1, ×4−1, ×5−1, ×6−1 (154×6 − 1 = 923).",
  ),
  makeSequence(
    "it",
    "advanced",
    3,
    [1, 2, 4, 7, 13, 24, 44],
    81,
    "Sequenza di Tribonacci: ogni termine dal quarto in poi è la somma dei tre precedenti (13 + 24 + 44 = 81).",
  ),

  // ---- English (EN) ----
  makeSequence(
    "en",
    "base",
    1,
    [4, 7, 13, 22, 34, 49],
    67,
    "Successive differences increase by 3: +3, +6, +9, +12, +15, +18 (49 + 18 = 67).",
  ),
  makeSequence(
    "en",
    "base",
    2,
    [2, 6, 4, 12, 10, 30],
    28,
    "Operations alternate between ×3 and −2 (30 − 2 = 28).",
  ),
  makeSequence(
    "en",
    "base",
    3,
    [3, 8, 15, 24, 35, 48],
    63,
    "Each term equals n² − 1 for n = 2..8 (8² − 1 = 63).",
  ),
  makeSequence(
    "en",
    "intermediate",
    1,
    [3, 7, 19, 55, 163],
    487,
    "Each term follows a(n) = 3·a(n−1) − 2 (3×163 − 2 = 487).",
  ),
  makeSequence(
    "en",
    "intermediate",
    2,
    [1, 3, 9, 23, 53],
    115,
    "Double the previous term and add the next odd number (+1, +3, +5, +7, +9 → 2×53 + 9 = 115).",
  ),
  makeSequence(
    "en",
    "intermediate",
    3,
    [4, 3, 9, 6, 14, 12, 19],
    24,
    "Two interleaved tracks: even positions add 5 (4, 9, 14, 19), odd positions double (3, 6, 12, 24).",
  ),
  makeSequence(
    "en",
    "advanced",
    1,
    [6, 24, 60, 120, 210],
    336,
    "Each term equals n³ − n = (n−1)·n·(n+1) for n = 2..7 (7³ − 7 = 336).",
  ),
  makeSequence(
    "en",
    "advanced",
    2,
    [1, 3, 10, 41, 206],
    1237,
    "Multiply by an incrementing factor and add 1: ×2+1, ×3+1, ×4+1, ×5+1, ×6+1 (206×6 + 1 = 1237).",
  ),
  makeSequence(
    "en",
    "advanced",
    3,
    [5, 6, 9, 15, 25, 40],
    61,
    "Differences are triangular numbers (+1, +3, +6, +10, +15, +21 → 40 + 21 = 61).",
  ),

  // ---- French (FR) ----
  makeSequence(
    "fr",
    "base",
    1,
    [6, 7, 10, 15, 22, 31],
    42,
    "Chaque terme vaut n² + 6 pour n = 0..6 (6² + 6 = 42).",
  ),
  makeSequence(
    "fr",
    "base",
    2,
    [2, 7, 14, 19, 38, 43],
    86,
    "Les opérations alternent entre +5 et ×2 (43 × 2 = 86).",
  ),
  makeSequence(
    "fr",
    "base",
    3,
    [2, 6, 12, 20, 30, 42],
    56,
    "Chaque terme vaut n(n + 1) pour n = 1..7 (7 × 8 = 56).",
  ),
  makeSequence(
    "fr",
    "intermediate",
    1,
    [2, 7, 17, 37, 77],
    157,
    "Chaque terme suit a(n) = 2·a(n−1) + 3 (2×77 + 3 = 157).",
  ),
  makeSequence(
    "fr",
    "intermediate",
    2,
    [6, 9, 14, 21, 32, 45],
    62,
    "On ajoute les nombres premiers impairs successifs : +3, +5, +7, +11, +13, +17 (45 + 17 = 62).",
  ),
  makeSequence(
    "fr",
    "intermediate",
    3,
    [3, 5, 7, 11, 17, 27],
    43,
    "Chaque terme dès le troisième vaut la somme des deux précédents moins 1 (17 + 27 − 1 = 43).",
  ),
  makeSequence(
    "fr",
    "advanced",
    1,
    [3, 12, 33, 72, 135],
    228,
    "Chaque terme vaut n³ + 2n pour n = 1..6 (6³ + 12 = 228).",
  ),
  makeSequence(
    "fr",
    "advanced",
    2,
    [1, 3, 7, 17, 41, 99],
    239,
    "Suite de type Pell : a(n) = 2·a(n−1) + a(n−2) (2×99 + 41 = 239).",
  ),
  makeSequence(
    "fr",
    "advanced",
    3,
    [2, 4, 9, 28, 125],
    726,
    "Chaque terme vaut n! + n pour n = 1..6 (720 + 6 = 726).",
  ),

  // ---- Spanish (ES) ----
  makeSequence(
    "es",
    "base",
    1,
    [2, 4, 9, 18, 23, 46],
    51,
    "Las operaciones se alternan entre ×2 y +5 (46 + 5 = 51).",
  ),
  makeSequence(
    "es",
    "base",
    2,
    [4, 8, 15, 25, 38, 54],
    73,
    "Las diferencias crecen de 3 en 3: +4, +7, +10, +13, +16, +19 (54 + 19 = 73).",
  ),
  makeSequence(
    "es",
    "base",
    3,
    [5, 15, 11, 33, 29, 87],
    83,
    "Las operaciones se alternan entre ×3 y −4 (87 − 4 = 83).",
  ),
  makeSequence(
    "es",
    "intermediate",
    1,
    [3, 5, 11, 29, 83],
    245,
    "Cada término sigue a(n) = 3·a(n−1) − 4 (3×83 − 4 = 245).",
  ),
  makeSequence(
    "es",
    "intermediate",
    2,
    [1, 4, 12, 30, 68],
    146,
    "Cada término duplica al anterior y suma el siguiente par: +2, +4, +6, +8, +10 (2×68 + 10 = 146).",
  ),
  makeSequence(
    "es",
    "intermediate",
    3,
    [2, 5, 4, 12, 8, 19, 16],
    26,
    "Dos series intercaladas: índices pares multiplican por 2 (2, 4, 8, 16) e impares suman 7 (5, 12, 19, 26).",
  ),
  makeSequence(
    "es",
    "advanced",
    1,
    [4, 18, 48, 100, 180],
    294,
    "Cada término vale n³ − n² = n²·(n − 1) para n = 2..7 (343 − 49 = 294).",
  ),
  makeSequence(
    "es",
    "advanced",
    2,
    [2, 3, 7, 16, 32, 57],
    93,
    "Las diferencias son cuadrados consecutivos: +1, +4, +9, +16, +25, +36 (57 + 36 = 93).",
  ),
  makeSequence(
    "es",
    "advanced",
    3,
    [2, 5, 9, 19, 37, 75],
    149,
    "Recurrencia tipo Jacobsthal: a(n) = a(n−1) + 2·a(n−2) (75 + 2×37 = 149).",
  ),
];

const SEQUENCE_BY_ID = new Map<string, PracticeSequenceDefinition>(
  PRACTICE_SEQUENCES.map((seq) => [seq.puzzleId, seq]),
);

export function getPracticeSequenceDefinition(
  params:
    | { readonly puzzleId: string }
    | {
        readonly locale: PracticeLocale;
        readonly level: PracticeLevel;
        readonly variant?: PracticeVariant;
      },
): PracticeSequenceDefinition | null {
  if ("puzzleId" in params) {
    return SEQUENCE_BY_ID.get(params.puzzleId.trim()) ?? null;
  }
  const id = buildPracticePuzzleId(
    "sequence",
    params.locale,
    params.level,
    params.variant ?? 1,
  );
  return SEQUENCE_BY_ID.get(id) ?? null;
}

/**
 * Strips `answer` and `insight` (and never emits any hash) to construct a
 * spoiler-free public sequence round.
 */
export function toPublicPracticeSequence(
  def: PracticeSequenceDefinition,
): PublicPracticeSequence {
  return {
    puzzleId: def.puzzleId,
    game: "sequence",
    level: def.level,
    locale: def.locale,
    domain: def.domain,
    prompt: def.prompt,
    items: [...def.items],
    authorModel: PRACTICE_AUTHOR_MODEL,
    judgeModel: PRACTICE_JUDGE_MODEL,
  };
}

export function listPublicPracticeSequences(filter?: {
  readonly locale?: PracticeLocale;
  readonly level?: PracticeLevel;
}): PublicPracticeSequence[] {
  return PRACTICE_SEQUENCES.filter(
    (seq) =>
      (!filter?.locale || seq.locale === filter.locale) &&
      (!filter?.level || seq.level === filter.level),
  ).map(toPublicPracticeSequence);
}

/**
 * Grades a candidate answer against a local MIT practice sequence with exact
 * BeatAI input bounds and NFKC/Unicode-minus normalization.
 */
export function verifyPracticeSequence(input: {
  readonly puzzleId?: string | null;
  readonly level: PracticeLevel;
  readonly locale?: PracticeLocale;
  readonly answer: string;
}): VerifySequenceResult {
  if (typeof input.answer !== "string" || input.answer.length > 256) {
    return { ok: false, error: "Invalid sequence answer" };
  }

  let def: PracticeSequenceDefinition | null = null;
  if (input.puzzleId) {
    const parsed = parsePracticePuzzleId(input.puzzleId);
    if (parsed && parsed.game === "sequence") {
      const canonicalId = buildPracticePuzzleId(
        parsed.game,
        parsed.locale,
        parsed.level,
        parsed.variant,
      );
      def = SEQUENCE_BY_ID.get(canonicalId) ?? null;
    }
  }
  if (!def) {
    def = getPracticeSequenceDefinition({
      locale: input.locale ?? "it",
      level: input.level,
      variant: 1,
    });
  }
  if (!def) {
    return { ok: false, error: "Sequence practice puzzle not found" };
  }

  if (isNonFiniteSequenceToken(input.answer)) {
    return { ok: true, game: "sequence", correct: false, source: "practice" };
  }

  const candidate = normalizeSequenceAnswer(input.answer);
  const expected = normalizeSequenceAnswer(def.answer);
  if (!candidate || candidate === "?") {
    return { ok: true, game: "sequence", correct: false, source: "practice" };
  }

  return {
    ok: true,
    game: "sequence",
    correct: candidate === expected,
    source: "practice",
  };
}
