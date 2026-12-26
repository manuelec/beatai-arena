import {
  dailyIssueCodeFor,
  defaultModeForDate,
} from "../engines/daily-deduction/generator.ts";
import {
  GAME_LIMIT_MS,
  GAME_ROUTE_SLUG,
  PLAY_GAMES,
} from "../engines/levels.ts";
import { GAME_SCORING_WEIGHTS } from "../engines/scoring.ts";
import { getSeasonStatus, romeDateIsoFor } from "../engines/season.ts";
import {
  DEFAULT_TRIAL_CASE_ID,
  listTrialCases,
  toPublicTrialCase,
} from "../engines/trial/index.ts";
import {
  localizedAbsoluteUrl,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import {
  getPublicPracticeRound,
  type PracticeGame,
  type PracticeVariant,
  type PublicPracticeRound,
} from "../practice/index.ts";
import {
  DEFAULT_BEATAI_API_BASE_URL,
  normalizeLocale,
  type ArenaCatalog,
  type ArenaDailyCatalog,
  type ArenaScoreboard,
  type ArenaTrialCatalog,
  type ArenaWeeklyCatalogItem,
} from "./types.ts";

const MS_PER_DAY = 86_400_000;

/**
 * Resolves the bridge base URL using priority:
 * explicit option > `process.env.BEATAI_API_BASE_URL` > `https://beat-ai.xyz`.
 * Rejects malformed URLs, non-HTTP(S) schemes, and URLs carrying query or
 * fragment components (`?` / `#`) that would corrupt joined API paths.
 */
export function resolveBaseUrl(override?: string): string | null {
  const raw =
    override !== undefined
      ? override.trim()
      : process.env.BEATAI_API_BASE_URL?.trim() || DEFAULT_BEATAI_API_BASE_URL;
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.search || parsed.hash) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Computes the Monday `YYYY-MM-DD` publication week for a `YYYY-MM-DD` Rome date.
 */
export function publicationWeekForRomeDate(romeDateIso: string): string {
  const [year, month, day] = romeDateIso.split("-").map(Number);
  const utcMs = Date.UTC(year, month - 1, day);
  const utcDay = new Date(utcMs).getUTCDay();
  const daysSinceMonday = (utcDay + 6) % 7;
  const monday = new Date(utcMs - daysSinceMonday * MS_PER_DAY);
  const y = monday.getUTCFullYear();
  const m = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const d = String(monday.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function pickWeeklyVariant(
  publicationWeek: string,
  game: PracticeGame,
): PracticeVariant {
  let hash = 2166136261;
  const key = `${publicationWeek}:${game}`;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (((hash >>> 0) % 3) + 1) as PracticeVariant;
}

/**
 * Builds a complete, deterministic, strictly zero-leak offline Arena catalog
 * from local MIT engines and practice packs.
 */
export function synthesizeOfflineCatalog(
  localeInput?: Locale,
  now: Date = new Date(),
): ArenaCatalog {
  const locale = normalizeLocale(localeInput);
  const romeDateIso = romeDateIsoFor(now);
  const publicationWeek = publicationWeekForRomeDate(romeDateIso);
  const season = getSeasonStatus(now);

  const daily: ArenaDailyCatalog = {
    dateIso: romeDateIso,
    issueCode: dailyIssueCodeFor(romeDateIso),
    defaultMode: defaultModeForDate(romeDateIso),
    modes: ["standard", "weekend-4x4", "bluff"],
    webUrl: localizedAbsoluteUrl("/quotidiano", locale),
  };

  const weekly: ArenaWeeklyCatalogItem[] = PLAY_GAMES.map((game) => {
    const levels: readonly PuzzleLevel[] =
      game === "ai-reasoning-error"
        ? ["intermediate", "advanced"]
        : ["base", "intermediate", "advanced"];
    const baseItem: ArenaWeeklyCatalogItem = {
      game,
      routeSlug: GAME_ROUTE_SLUG[game],
      levels,
      stakes: GAME_SCORING_WEIGHTS[game],
      timeLimitsMs: GAME_LIMIT_MS[game],
      webUrl: localizedAbsoluteUrl(`/gioca/${GAME_ROUTE_SLUG[game]}`, locale),
    };
    if (
      game === "sequence" ||
      game === "connections" ||
      game === "ai-reasoning-error"
    ) {
      const variant = pickWeeklyVariant(publicationWeek, game);
      const rounds: PublicPracticeRound[] = [];
      for (const level of levels) {
        const round = getPublicPracticeRound({ game, locale, level, variant });
        if (round) rounds.push(round);
      }
      return { ...baseItem, rounds };
    }
    return baseItem;
  });

  const trial: ArenaTrialCatalog = {
    defaultCaseId: DEFAULT_TRIAL_CASE_ID,
    cases: listTrialCases(locale).map(toPublicTrialCase),
    webUrl: localizedAbsoluteUrl("/processo", locale),
  };

  const scoreboard: ArenaScoreboard = {
    mode: "offline",
    season,
    totals: {
      humanPoints: 0,
      aiPoints: 0,
      humanWins: 0,
      aiWins: 0,
      attempts: 0,
    },
    byGame: [],
    byModel: [],
    webUrl: localizedAbsoluteUrl("/classifica", locale),
  };

  return {
    schemaVersion: "1.0",
    locale,
    romeDateIso,
    publicationWeek,
    season,
    daily,
    weekly,
    trial,
    scoreboard,
  };
}
