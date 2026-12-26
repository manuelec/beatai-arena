import { TRIAL_CASES_ES, TRIAL_CASES_FR } from "./cases-fr-es.ts";
import { TRIAL_CASES_EN, TRIAL_CASES_IT } from "./cases-it-en.ts";
import type {
  PublicTrialCaseSummary,
  PublicTrialStep,
  TrialCase,
  TrialStepReveal,
  TrialChoiceId,
  TrialDuelPayload,
  TrialLocale,
  TrialRound,
  TrialRoundResult,
  TrialVerdictProfile,
  TrialWager,
} from "./types.ts";

export { TRIAL_CASES_EN, TRIAL_CASES_IT } from "./cases-it-en.ts";
export { TRIAL_CASES_ES, TRIAL_CASES_FR } from "./cases-fr-es.ts";
export { TRIAL_UI_COPY } from "./ui-copy.ts";
export type * from "./types.ts";

export const DEFAULT_TRIAL_CASE_ID = "041";
export const MAX_DUEL_ALIAS_LENGTH = 14;
export const SWIPE_TIME_LIMIT_SEC = 12;
export const INSPECT_TIME_LIMIT_SEC = 20;

const CASES_BY_LOCALE: Readonly<Record<TrialLocale, readonly TrialCase[]>> = {
  it: TRIAL_CASES_IT,
  en: TRIAL_CASES_EN,
  fr: TRIAL_CASES_FR,
  es: TRIAL_CASES_ES,
};

const CHOICE_TOKEN_MAP: Readonly<Record<TrialChoiceId, string>> = {
  R: "R",
  F: "F",
  L1: "1",
  L2: "2",
  L3: "3",
};

const TOKEN_CHOICE_MAP: Readonly<Record<string, TrialChoiceId>> = {
  R: "R",
  F: "F",
  "1": "L1",
  "2": "L2",
  "3": "L3",
};

export function resolveTrialLocale(rawLocale?: string | null): TrialLocale {
  if (rawLocale === "en" || rawLocale === "fr" || rawLocale === "es") {
    return rawLocale;
  }
  return "it";
}

export function listTrialCases(locale: TrialLocale): readonly TrialCase[] {
  return CASES_BY_LOCALE[locale];
}

export function getTrialCaseById(
  locale: TrialLocale,
  caseId?: string | null,
): TrialCase {
  const cases = listTrialCases(locale);
  if (!caseId) return cases[0];
  const normalized = caseId.trim();
  return cases.find((item) => item.id === normalized) ?? cases[0];
}

export function getNextTrialCaseId(
  locale: TrialLocale,
  currentCaseId: string,
): string {
  const cases = listTrialCases(locale);
  const idx = cases.findIndex((item) => item.id === currentCaseId);
  if (idx < 0) return cases[0].id;
  return cases[(idx + 1) % cases.length].id;
}

export function getCorrectChoiceId(round: TrialRound): TrialChoiceId {
  if (round.kind === "inspect") {
    const lie = round.lines.find((line) => line.isLie);
    if (!lie) throw new Error(`Round ${round.id} missing lie line.`);
    return lie.id;
  }
  return round.answer === "real" ? "R" : "F";
}

export function validChoicesForRound(
  round: TrialRound,
): readonly TrialChoiceId[] {
  if (round.kind === "inspect") {
    return ["L1", "L2", "L3"];
  }
  return ["R", "F"];
}

export function roundTimeLimitSec(round: TrialRound): number {
  return round.kind === "inspect"
    ? INSPECT_TIME_LIMIT_SEC
    : SWIPE_TIME_LIMIT_SEC;
}

export function evaluateTrialStep(
  round: TrialRound,
  choiceId: TrialChoiceId,
  prevTotal: number,
  prevStreak: number,
  wager: TrialWager = 1,
  timeout = false,
): TrialRoundResult {
  const correctId = getCorrectChoiceId(round);
  const correct = !timeout && choiceId === correctId;
  const streakAfter = correct ? prevStreak + 1 : 0;

  let pointsDelta = 0;
  if (round.kind === "boss-wager") {
    if (correct) {
      pointsDelta = wager === 3 ? 1200 : wager === 2 ? 700 : 350;
    } else if (wager === 3) {
      pointsDelta = -Math.round(prevTotal * 0.5);
    } else if (wager === 2) {
      pointsDelta = -Math.min(prevTotal, 250);
    }
  } else if (correct) {
    const multiplier = Math.min(4, prevStreak + 1);
    pointsDelta = round.basePoints * multiplier;
  }

  return {
    roundId: round.id,
    roundNumber: round.number,
    choiceId,
    correctId,
    correct,
    timeout,
    pointsDelta,
    totalAfter: Math.max(0, prevTotal + pointsDelta),
    streakAfter,
    wager: round.kind === "boss-wager" ? wager : undefined,
    trapTag: round.trapTag,
  };
}

export function replayCaseChoices(
  trialCase: TrialCase,
  choices: readonly TrialChoiceId[],
  wager: TrialWager,
): {
  readonly results: TrialRoundResult[];
  readonly score: number;
  readonly hits: number;
  readonly peakStreak: number;
} {
  let total = 0;
  let streak = 0;
  let peakStreak = 0;
  let hits = 0;
  const results: TrialRoundResult[] = [];

  for (let i = 0; i < trialCase.rounds.length; i += 1) {
    const round = trialCase.rounds[i];
    const choice = choices[i] ?? validChoicesForRound(round)[0];
    const step = evaluateTrialStep(round, choice, total, streak, wager, false);
    total = step.totalAfter;
    streak = step.streakAfter;
    peakStreak = Math.max(peakStreak, streak);
    if (step.correct) hits += 1;
    results.push(step);
  }

  return { results, score: total, hits, peakStreak };
}

export function getVerdictProfile(
  hits: number,
  totalRounds: number,
  locale: TrialLocale,
): TrialVerdictProfile {
  const ratio = totalRounds > 0 ? hits / totalRounds : 0;

  const byLocale: Record<
    TrialLocale,
    {
      top: [string, string, string];
      high: [string, string, string];
      mid: [string, string, string];
      low: [string, string, string];
    }
  > = {
    it: {
      top: [
        "GRADO S",
        "Incorruttibile",
        "Cinque su cinque. Nessun bluff ti ha scalfito.",
      ],
      high: [
        "GRADO A",
        "Fiuto d'acciaio",
        "Un solo graffio. L'IA ti ha sfiorato ma non comprato.",
      ],
      mid: [
        "GRADO B",
        "Occhio freddo",
        "Reggi le trappole evidenti, ma i dettagli precisi ti tentano.",
      ],
      low: [
        "GRADO C",
        "Prede facili",
        "Il tono sicuro ti ha venduto la bugia. Rivincita subito.",
      ],
    },
    en: {
      top: [
        "RANK S",
        "Unfoolable",
        "Five for five. Not a single bluff landed.",
      ],
      high: [
        "RANK A",
        "Sharp Instinct",
        "One slip in five. Close, but you cleared the dossier.",
      ],
      mid: [
        "RANK B",
        "Cool Head",
        "Obvious fakes bounce off; neat numbers still tempt you.",
      ],
      low: [
        "RANK C",
        "Easy Mark",
        "Confident phrasing stole the verdict. Run it back.",
      ],
    },
    fr: {
      top: [
        "RANG S",
        "Incorruptible",
        "Cinq sur cinq. Aucun bluff n'est passé.",
      ],
      high: [
        "RANG A",
        "Flair d'acier",
        "Une seule erreur. Vous avez percé le dossier.",
      ],
      mid: [
        "RANG B",
        "Œil froid",
        "Les pièges grossiers échouent, les chiffres ronds intriguent.",
      ],
      low: [
        "RANG C",
        "Cible facile",
        "Le ton assuré vous a piégé. Revanche immédiate.",
      ],
    },
    es: {
      top: [
        "RANGO S",
        "Incorruptible",
        "Cinco de cinco. Ni un solo bulo te engañó.",
      ],
      high: [
        "RANGO A",
        "Instinto fino",
        "Solo un desliz. Superaste el interrogatorio.",
      ],
      mid: [
        "RANGO B",
        "Mente fría",
        "Cazas lo obvio, pero las cifras exactas aún tientan.",
      ],
      low: [
        "RANGO C",
        "Presa fácil",
        "El tono seguro te vendió la mentira. Revancha ya.",
      ],
    },
  };

  const t = byLocale[locale];
  if (ratio >= 1) {
    return {
      tier: t.top[0],
      title: t.top[1],
      stamp: locale === "it" ? "INCORRUTTIBILE" : "IRONCLAD",
      summary: t.top[2],
      tone: "emerald",
    };
  }
  if (ratio >= 0.8) {
    return {
      tier: t.high[0],
      title: t.high[1],
      stamp:
        locale === "it" ? "PROMOSSO" : locale === "fr" ? "VALIDÉ" : "CLEARED",
      summary: t.high[2],
      tone: "emerald",
    };
  }
  if (ratio >= 0.6) {
    return {
      tier: t.mid[0],
      title: t.mid[1],
      stamp: locale === "it" ? "IN GARA" : "PASSING",
      summary: t.mid[2],
      tone: "amber",
    };
  }
  return {
    tier: t.low[0],
    title: t.low[1],
    stamp:
      locale === "it" ? "FREGATO" : locale === "es" ? "CAZADO" : "OUTPLAYED",
    summary: t.low[2],
    tone: "crimson",
  };
}

export function sanitizeDuelAlias(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[^\p{L}\p{N} ._'-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DUEL_ALIAS_LENGTH)
    .trim();
}

export function clampElapsedSec(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(3600, Math.max(0, Math.round(raw)));
}

/**
 * Tamper-proof stateless duel codec encoded directly in `?d=...`.
 * Format: `v2.<caseId>.<5-choice-tokens>.<wager>.<elapsedSec>.<encodedAlias>`
 * Score, hits, and peak streak are ALWAYS recomputed from choices + wager.
 */
export function encodeDuelPayload(payload: {
  caseId: string;
  choices: readonly TrialChoiceId[];
  wager: TrialWager;
  elapsedSec: number;
  alias: string;
}): string {
  const token = payload.choices
    .slice(0, 5)
    .map((choice) => CHOICE_TOKEN_MAP[choice] ?? "R")
    .join("");
  const safeWager: TrialWager =
    payload.wager === 3 ? 3 : payload.wager === 2 ? 2 : 1;
  const elapsed = clampElapsedSec(payload.elapsedSec);
  const alias = sanitizeDuelAlias(payload.alias);
  const encodedAlias = alias ? encodeURIComponent(alias) : "";
  return `v2.${payload.caseId}.${token}.${safeWager}.${elapsed}.${encodedAlias}`;
}

export function decodeDuelPayload(
  raw: string | null | undefined,
  locale: TrialLocale,
): TrialDuelPayload | null {
  if (!raw || typeof raw !== "string" || raw.length > 160) return null;
  const parts = raw.split(".");
  if (parts.length < 5 || parts[0] !== "v2") return null;

  const caseId = parts[1] ?? "";
  const targetCase = listTrialCases(locale).find((c) => c.id === caseId);
  if (!targetCase) return null;

  const rawChoices = parts[2] ?? "";
  if (rawChoices.length !== 5) return null;

  const choices: TrialChoiceId[] = [];
  for (let i = 0; i < 5; i += 1) {
    const mapped = TOKEN_CHOICE_MAP[rawChoices[i] ?? ""];
    if (!mapped) return null;
    if (!validChoicesForRound(targetCase.rounds[i]).includes(mapped)) {
      return null;
    }
    choices.push(mapped);
  }

  const rawWager = parts[3] ?? "";
  if (!/^[123]$/.test(rawWager)) {
    return null;
  }
  const parsedWager = Number(rawWager) as TrialWager;
  const rawElapsed = parts[4] ?? "";
  if (!/^\d{1,4}$/.test(rawElapsed)) {
    return null;
  }
  const parsedElapsed = Number(rawElapsed);
  if (parsedElapsed > 3600) {
    return null;
  }

  const rawAliasEncoded = parts.slice(5).join(".");
  let alias = "";
  if (rawAliasEncoded) {
    try {
      alias = sanitizeDuelAlias(decodeURIComponent(rawAliasEncoded));
    } catch {
      alias = "";
    }
  }

  const replayed = replayCaseChoices(targetCase, choices, parsedWager);
  return {
    version: 2,
    caseId: targetCase.id,
    alias,
    choices,
    wager: parsedWager,
    score: replayed.score,
    hits: replayed.hits,
    peakStreak: replayed.peakStreak,
    elapsedSec: parsedElapsed,
  };
}

export function formatStopwatch(totalSec: number): string {
  const safe = Math.max(
    0,
    Math.floor(Number.isFinite(totalSec) ? totalSec : 0),
  );
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function trialPathForLocale(locale: TrialLocale): string {
  return locale === "it" ? "/processo" : `/${locale}/processo`;
}

export function buildTrialDuelUrl(
  origin: string,
  locale: TrialLocale,
  payload: {
    caseId: string;
    choices: readonly TrialChoiceId[];
    wager: TrialWager;
    elapsedSec: number;
    alias: string;
  },
): string {
  const safeOrigin = /^https?:\/\//i.test(origin)
    ? origin.replace(/\/+$/, "")
    : "https://beat-ai.xyz";
  const path = trialPathForLocale(locale);
  const encoded = encodeDuelPayload(payload);
  return `${safeOrigin}${path}?c=${encodeURIComponent(payload.caseId)}&d=${encodeURIComponent(encoded)}`;
}

export function buildTrialShareText(
  locale: TrialLocale,
  trialCase: TrialCase,
  results: readonly TrialRoundResult[],
  score: number,
  hits: number,
  elapsedSec: number,
  alias: string,
): string {
  const grid = results.map((r) => (r.correct ? "🟩" : "🟥")).join("");
  const clock = formatStopwatch(elapsedSec);
  const cleanAlias = sanitizeDuelAlias(alias);

  if (locale === "it") {
    const who = cleanAlias ? `${cleanAlias} ha fatto` : "Ho fatto";
    return `${who} ${score} PT (${hits}/5 in ${clock}) sul ${trialCase.code} di BeatAI\n${grid}\nRiesci a battermi sullo stesso identico caso?`;
  }
  if (locale === "fr") {
    const who = cleanAlias ? `${cleanAlias} a fait` : "J'ai fait";
    return `${who} ${score} PTS (${hits}/5 en ${clock}) sur le ${trialCase.code} BeatAI\n${grid}\nTu fais mieux sur le même dossier ?`;
  }
  if (locale === "es") {
    const who = cleanAlias ? `${cleanAlias} logró` : "Logré";
    return `${who} ${score} PTS (${hits}/5 en ${clock}) en el ${trialCase.code} de BeatAI\n${grid}\n¿Me superas en el mismo caso?`;
  }
  const who = cleanAlias ? `${cleanAlias} scored` : "I scored";
  return `${who} ${score} PTS (${hits}/5 in ${clock}) on BeatAI ${trialCase.code}\n${grid}\nBeat me on the exact same case?`;
}

export function buildWhatsappShareHref(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

export function buildTwitterShareHref(text: string, url: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

/**
 * Constructs a spoiler-free public Trial step using strict field whitelisting.
 * Strips all 7 spoiler fields: answer, isLie, verdictLine, trapTag, note,
 * sourceTitle, and sourceUrl.
 */
export function toPublicTrialStep(round: TrialRound): PublicTrialStep {
  if (round.kind === "inspect") {
    return {
      id: round.id,
      number: round.number,
      kind: "inspect",
      image: round.image,
      domain: round.domain,
      headline: round.headline,
      memoCode: round.memoCode,
      lines: [
        { id: round.lines[0].id, text: round.lines[0].text },
        { id: round.lines[1].id, text: round.lines[1].text },
        { id: round.lines[2].id, text: round.lines[2].text },
      ],
      basePoints: round.basePoints,
      validChoices: ["L1", "L2", "L3"],
      timeLimitSec: INSPECT_TIME_LIMIT_SEC,
    };
  }
  if (round.kind === "boss-wager") {
    return {
      id: round.id,
      number: round.number,
      kind: "boss-wager",
      image: round.image,
      domain: round.domain,
      claim: round.claim,
      basePoints: round.basePoints,
      validChoices: ["R", "F"],
      wagerOptions: [1, 2, 3],
      timeLimitSec: SWIPE_TIME_LIMIT_SEC,
    };
  }
  return {
    id: round.id,
    number: round.number,
    kind: "swipe",
    image: round.image,
    domain: round.domain,
    claim: round.claim,
    basePoints: round.basePoints,
    validChoices: ["R", "F"],
    timeLimitSec: SWIPE_TIME_LIMIT_SEC,
  };
}

/**
 * Returns spoiler-free case header metadata without attaching round answers.
 */
export function toPublicTrialCase(
  trialCase: TrialCase,
): PublicTrialCaseSummary {
  return {
    id: trialCase.id,
    code: trialCase.code,
    title: trialCase.title,
    tagline: trialCase.tagline,
    coverImage: trialCase.coverImage,
    locale: trialCase.locale,
    totalSteps: trialCase.rounds.length,
  };
}

/**
 * Emits post-submission verdict, trap tag, notes, and sources only after a step is answered.
 */
export function revealTrialStep(round: TrialRound): TrialStepReveal {
  const correctId = getCorrectChoiceId(round);
  if (round.kind === "inspect") {
    return {
      roundId: round.id,
      correctId,
      trapTag: round.trapTag,
      verdictLine: round.verdictLine,
      lineNotes: round.lines.map((line) => ({
        id: line.id,
        isLie: line.isLie,
        note: line.note,
        ...(line.sourceTitle !== undefined
          ? { sourceTitle: line.sourceTitle }
          : {}),
        ...(line.sourceUrl !== undefined ? { sourceUrl: line.sourceUrl } : {}),
      })),
    };
  }
  return {
    roundId: round.id,
    correctId,
    trapTag: round.trapTag,
    verdictLine: round.verdictLine,
    ...(round.sourceTitle !== undefined
      ? { sourceTitle: round.sourceTitle }
      : {}),
    ...(round.sourceUrl !== undefined ? { sourceUrl: round.sourceUrl } : {}),
  };
}
