import {
  dailyIssueCodeFor,
  defaultModeForDate,
} from "../engines/daily-deduction/generator.ts";
import type { DailyMode } from "../engines/daily-deduction/types.ts";
import type { PlayGame } from "../engines/levels.ts";
import type { SeasonStatus } from "../engines/season.ts";
import type {
  PublicTrialCaseSummary,
  TrialLocale,
} from "../engines/trial/types.ts";
import type {
  LeaderboardGameRow,
  LeaderboardModelRow,
  Locale,
  PuzzleLevel,
} from "../engines/types.ts";
import type { PublicPracticeRound } from "../practice/index.ts";
import {
  isRecord,
  isSupportedLocale,
  normalizeLocale,
  type ArenaCatalog,
  type ArenaTrialCatalog,
  type ArenaVerifyRequest,
  type ArenaVerifyResponse,
  type ArenaWeeklyCatalogItem,
} from "./types.ts";

function normalizeWeeklyEntry(
  entry: Record<string, unknown>,
  base: ArenaWeeklyCatalogItem,
): ArenaWeeklyCatalogItem {
  const routeSlug =
    typeof entry.routeSlug === "string"
      ? entry.routeSlug
      : typeof entry.slug === "string"
        ? entry.slug
        : base.routeSlug;

  const levels = Array.isArray(entry.levels)
    ? (entry.levels as PuzzleLevel[])
    : Array.isArray(entry.availableLevels)
      ? (entry.availableLevels as PuzzleLevel[])
      : base.levels;

  const stakes = isRecord(entry.stakes)
    ? (entry.stakes as Readonly<Record<PuzzleLevel, number>>)
    : base.stakes;

  const timeLimitsMs = isRecord(entry.timeLimitsMs)
    ? (entry.timeLimitsMs as Readonly<Record<PuzzleLevel, number>>)
    : isRecord(entry.timeLimitMs)
      ? (entry.timeLimitMs as Readonly<Record<PuzzleLevel, number>>)
      : base.timeLimitsMs;

  return {
    game: base.game,
    routeSlug,
    levels,
    stakes,
    timeLimitsMs,
    webUrl: typeof entry.webUrl === "string" ? entry.webUrl : base.webUrl,
    ...(Array.isArray(entry.rounds)
      ? { rounds: entry.rounds as PublicPracticeRound[] }
      : {}),
  };
}

function normalizeLiveWeekly(
  rawWeekly: unknown,
  fallbackWeekly: readonly ArenaWeeklyCatalogItem[],
): readonly ArenaWeeklyCatalogItem[] | null {
  const byGame = new Map<PlayGame, ArenaWeeklyCatalogItem>(
    fallbackWeekly.map((item) => [item.game, item]),
  );

  if (Array.isArray(rawWeekly)) {
    const out: ArenaWeeklyCatalogItem[] = [];
    for (const entry of rawWeekly) {
      if (!isRecord(entry) || typeof entry.game !== "string") return null;
      const base = byGame.get(entry.game as PlayGame);
      if (!base) continue;
      out.push(normalizeWeeklyEntry(entry, base));
    }
    return out.length > 0 ? out : null;
  }

  if (isRecord(rawWeekly)) {
    const out: ArenaWeeklyCatalogItem[] = [];
    for (const [key, entry] of Object.entries(rawWeekly)) {
      if (!isRecord(entry)) return null;
      const base = byGame.get(key as PlayGame);
      if (!base) continue;
      out.push(normalizeWeeklyEntry(entry, base));
    }
    return out.length > 0 ? out : null;
  }

  return null;
}

function normalizeLiveTrialCases(
  rawCases: readonly unknown[],
  fallbackCases: readonly PublicTrialCaseSummary[],
  locale: TrialLocale,
): readonly PublicTrialCaseSummary[] | null {
  const byId = new Map<string, PublicTrialCaseSummary>(
    fallbackCases.map((item) => [item.id, item]),
  );
  const out: PublicTrialCaseSummary[] = [];

  for (const item of rawCases) {
    if (!isRecord(item) || typeof item.id !== "string") return null;
    if (typeof item.title !== "string") return null;
    const base = byId.get(item.id);
    const caseLocale: TrialLocale = isSupportedLocale(item.locale)
      ? item.locale
      : (base?.locale ?? locale);
    const totalSteps =
      typeof item.totalSteps === "number" &&
      Number.isInteger(item.totalSteps) &&
      item.totalSteps > 0
        ? item.totalSteps
        : (base?.totalSteps ?? 5);

    out.push({
      id: item.id,
      locale: caseLocale,
      code:
        typeof item.code === "string"
          ? item.code
          : (base?.code ?? item.id.toUpperCase()),
      title: item.title,
      tagline:
        typeof item.tagline === "string" ? item.tagline : (base?.tagline ?? ""),
      coverImage:
        typeof item.coverImage === "string"
          ? item.coverImage
          : (base?.coverImage ?? ""),
      totalSteps,
    });
  }

  return out;
}

function normalizeLiveTrial(
  rawTrial: unknown,
  fallbackTrial: ArenaTrialCatalog,
  locale: TrialLocale,
): ArenaTrialCatalog | null {
  // M1 live wire format: top-level array of public trial case summaries
  if (Array.isArray(rawTrial)) {
    const cases = normalizeLiveTrialCases(
      rawTrial,
      fallbackTrial.cases,
      locale,
    );
    if (!cases) return null;
    return {
      defaultCaseId: cases[0]?.id ?? fallbackTrial.defaultCaseId,
      cases,
      webUrl: fallbackTrial.webUrl,
    };
  }

  // Structured catalog format: `{ defaultCaseId, cases, webUrl }`
  if (isRecord(rawTrial) && Array.isArray(rawTrial.cases)) {
    const cases = normalizeLiveTrialCases(
      rawTrial.cases,
      fallbackTrial.cases,
      locale,
    );
    if (!cases) return null;
    return {
      defaultCaseId:
        typeof rawTrial.defaultCaseId === "string"
          ? rawTrial.defaultCaseId
          : (cases[0]?.id ?? fallbackTrial.defaultCaseId),
      cases,
      webUrl:
        typeof rawTrial.webUrl === "string"
          ? rawTrial.webUrl
          : fallbackTrial.webUrl,
    };
  }

  return null;
}

function parseSeason(
  rawSeason: Record<string, unknown>,
  fallback: SeasonStatus,
): SeasonStatus {
  return {
    phase: rawSeason.phase === "season" ? "season" : "preseason",
    roundNumber:
      typeof rawSeason.roundNumber === "number" ? rawSeason.roundNumber : null,
    badgeCode:
      typeof rawSeason.badgeCode === "string"
        ? rawSeason.badgeCode
        : fallback.badgeCode,
    launchDateIso: fallback.launchDateIso,
  };
}

/**
 * Normalizes a live `GET /api/arena/catalog` response from either BeatAI's M1
 * live wire shape (`trial[]`, `slug`/`availableLevels`/`timeLimitMs`, `daily.mode`,
 * `scoreboard.source`) or the structured `ArenaCatalog` format.
 */
export function parseLiveCatalogPayload(
  raw: unknown,
  locale: Locale,
  fallback: ArenaCatalog,
): ArenaCatalog | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.schemaVersion !== "string" ||
    typeof raw.romeDateIso !== "string" ||
    typeof raw.publicationWeek !== "string" ||
    !isRecord(raw.season) ||
    !isRecord(raw.daily) ||
    !isRecord(raw.scoreboard)
  ) {
    return null;
  }

  const weekly = normalizeLiveWeekly(raw.weekly, fallback.weekly);
  if (!weekly) return null;

  const resolvedLocale = normalizeLocale(
    typeof raw.locale === "string" ? raw.locale : locale,
  );
  const trial = normalizeLiveTrial(raw.trial, fallback.trial, resolvedLocale);
  if (!trial) return null;

  const dailyRaw = raw.daily;
  if (typeof dailyRaw.dateIso !== "string") return null;

  const sbRaw = raw.scoreboard;
  const totalsRaw = isRecord(sbRaw.totals) ? sbRaw.totals : null;
  if (
    !totalsRaw ||
    typeof totalsRaw.humanPoints !== "number" ||
    typeof totalsRaw.aiPoints !== "number"
  ) {
    return null;
  }

  const rawDailyMode = dailyRaw.defaultMode ?? dailyRaw.mode;
  const defaultMode: DailyMode =
    rawDailyMode === "weekend-4x4" ||
    rawDailyMode === "bluff" ||
    rawDailyMode === "standard"
      ? rawDailyMode
      : defaultModeForDate(dailyRaw.dateIso);

  const season = parseSeason(raw.season, fallback.season);
  const scoreboardSeason = isRecord(sbRaw.season)
    ? parseSeason(sbRaw.season, season)
    : season;

  const scoreboardMode: "live" | "offline" =
    sbRaw.mode === "offline" ||
    sbRaw.source === "offline" ||
    sbRaw.source === "fallback"
      ? "offline"
      : "live";

  return {
    schemaVersion: raw.schemaVersion,
    locale: resolvedLocale,
    romeDateIso: raw.romeDateIso,
    publicationWeek: raw.publicationWeek,
    season,
    daily: {
      dateIso: dailyRaw.dateIso,
      issueCode:
        typeof dailyRaw.issueCode === "string"
          ? dailyRaw.issueCode
          : dailyIssueCodeFor(dailyRaw.dateIso),
      defaultMode,
      modes: Array.isArray(dailyRaw.modes)
        ? (dailyRaw.modes as DailyMode[])
        : fallback.daily.modes,
      webUrl:
        typeof dailyRaw.webUrl === "string"
          ? dailyRaw.webUrl
          : fallback.daily.webUrl,
    },
    weekly,
    trial,
    scoreboard: {
      mode: scoreboardMode,
      season: scoreboardSeason,
      totals: {
        humanPoints: totalsRaw.humanPoints,
        aiPoints: totalsRaw.aiPoints,
        humanWins:
          typeof totalsRaw.humanWins === "number" ? totalsRaw.humanWins : 0,
        aiWins: typeof totalsRaw.aiWins === "number" ? totalsRaw.aiWins : 0,
        attempts:
          typeof totalsRaw.attempts === "number" ? totalsRaw.attempts : 0,
      },
      byGame: Array.isArray(sbRaw.byGame)
        ? (sbRaw.byGame as LeaderboardGameRow[])
        : [],
      byModel: Array.isArray(sbRaw.byModel)
        ? (sbRaw.byModel as LeaderboardModelRow[])
        : [],
      webUrl:
        typeof sbRaw.webUrl === "string"
          ? sbRaw.webUrl
          : fallback.scoreboard.webUrl,
    },
  };
}

/**
 * Strictly validates and normalizes both wrapped (`{ ok: true, game, result }`)
 * and flat (`{ ok: true, game, ... }`) `POST /api/arena/verify` responses.
 */
export function parseLiveVerifyEnvelope(
  game: ArenaVerifyRequest["game"],
  raw: unknown,
): ArenaVerifyResponse | null {
  if (!isRecord(raw) || raw.ok !== true) return null;
  if (raw.game !== undefined && raw.game !== game) return null;

  const wrappedResult = isRecord(raw.result) ? raw.result : null;
  if (wrappedResult) {
    if (wrappedResult.ok === false) return null;
    if (wrappedResult.game !== undefined && wrappedResult.game !== game) {
      return null;
    }
  }
  const inner = wrappedResult ?? raw;

  if (game === "sequence") {
    if (typeof inner.correct !== "boolean") return null;
    return {
      ok: true,
      game: "sequence",
      correct: inner.correct,
      source: "live",
    };
  }

  if (game === "connections") {
    if (
      typeof inner.matched !== "boolean" ||
      typeof inner.almost !== "boolean"
    ) {
      return null;
    }
    if (inner.matched) {
      if (
        typeof inner.groupTier !== "number" ||
        !Number.isInteger(inner.groupTier) ||
        inner.groupTier < 1 ||
        inner.groupTier > 4
      ) {
        return null;
      }
      const groupLabel =
        typeof inner.groupLabel === "string" ? inner.groupLabel : null;
      return {
        ok: true,
        game: "connections",
        matched: true,
        almost: false,
        groupLabel,
        groupTier: inner.groupTier,
        source: "live",
      };
    }
    return {
      ok: true,
      game: "connections",
      matched: false,
      almost: inner.almost,
      groupLabel: null,
      groupTier: null,
      source: "live",
    };
  }

  if (
    typeof inner.correct !== "boolean" ||
    typeof inner.stepIsFlawed !== "boolean"
  ) {
    return null;
  }
  return {
    ok: true,
    game: "ai-reasoning-error",
    correct: inner.correct,
    stepIsFlawed: inner.stepIsFlawed,
    source: "live",
  };
}
