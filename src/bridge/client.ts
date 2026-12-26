import {
  dailyIssueCodeFor,
  defaultModeForDate,
} from "../engines/daily-deduction/generator.ts";
import type { DailyMode } from "../engines/daily-deduction/types.ts";
import {
  GAME_LIMIT_MS,
  GAME_ROUTE_SLUG,
  PLAY_GAMES,
  type PlayGame,
} from "../engines/levels.ts";
import { GAME_SCORING_WEIGHTS } from "../engines/scoring.ts";
import {
  getSeasonStatus,
  romeDateIsoFor,
  type SeasonStatus,
} from "../engines/season.ts";
import {
  DEFAULT_TRIAL_CASE_ID,
  listTrialCases,
  toPublicTrialCase,
} from "../engines/trial/index.ts";
import type { PublicTrialCaseSummary } from "../engines/trial/types.ts";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  localizedAbsoluteUrl,
  type LeaderboardGameRow,
  type LeaderboardModelRow,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import {
  getPublicPracticeRound,
  hasLeakedSecretFields,
  isPracticePuzzleId,
  verifyPracticeAnswer,
  type PracticeGame,
  type PracticeVariant,
  type PublicPracticeRound,
} from "../practice/index.ts";

export const DEFAULT_BEATAI_API_BASE_URL = "https://beat-ai.xyz";
export const DEFAULT_BRIDGE_TIMEOUT_MS = 4_000;
export const MAX_VERIFY_BODY_BYTES = 16 * 1024;
const DEFAULT_USER_AGENT = "beatai-arena/0.1.0";
const MS_PER_DAY = 86_400_000;

export type BridgeClientOptions = {
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly offline?: boolean;
  readonly fetchImpl?: typeof fetch;
  readonly now?: Date;
  readonly userAgent?: string;
  readonly strictRemoteId?: boolean;
};

export type CatalogFallbackReason =
  | "offline-mode"
  | "invalid-base-url"
  | "network-error"
  | "timeout"
  | "http-error"
  | "invalid-json"
  | "invalid-schema"
  | "leak-detected";

export type ArenaDailyCatalog = {
  readonly dateIso: string;
  readonly issueCode: string;
  readonly defaultMode: DailyMode;
  readonly modes: readonly DailyMode[];
  readonly webUrl: string;
};

export type ArenaWeeklyCatalogItem = {
  readonly game: PlayGame;
  readonly routeSlug: string;
  readonly levels: readonly PuzzleLevel[];
  readonly stakes: Readonly<Record<PuzzleLevel, number>>;
  readonly timeLimitsMs: Readonly<Record<PuzzleLevel, number>>;
  readonly webUrl: string;
  readonly rounds?: readonly PublicPracticeRound[];
};

export type ArenaTrialCatalog = {
  readonly defaultCaseId: string;
  readonly cases: readonly PublicTrialCaseSummary[];
  readonly webUrl: string;
};

export type ArenaScoreboard = {
  readonly mode: "live" | "offline";
  readonly season: SeasonStatus;
  readonly totals: {
    readonly humanPoints: number;
    readonly aiPoints: number;
    readonly humanWins: number;
    readonly aiWins: number;
    readonly attempts: number;
  };
  readonly byGame: readonly LeaderboardGameRow[];
  readonly byModel: readonly LeaderboardModelRow[];
  readonly webUrl: string;
};

export type ArenaCatalog = {
  readonly schemaVersion: string;
  readonly locale: Locale;
  readonly romeDateIso: string;
  readonly publicationWeek: string;
  readonly season: SeasonStatus;
  readonly daily: ArenaDailyCatalog;
  readonly weekly: readonly ArenaWeeklyCatalogItem[];
  readonly trial: ArenaTrialCatalog;
  readonly scoreboard: ArenaScoreboard;
};

export type ArenaCatalogResult = {
  readonly source: "live" | "offline";
  readonly catalog: ArenaCatalog;
  readonly fallbackReason?: CatalogFallbackReason;
};

export type ArenaVerifyRequest =
  | {
      readonly game: "sequence";
      readonly puzzleId?: string | null;
      readonly level: PuzzleLevel;
      readonly locale?: Locale;
      readonly answer: string;
    }
  | {
      readonly game: "connections";
      readonly puzzleId?: string | null;
      readonly level: PuzzleLevel;
      readonly locale?: Locale;
      readonly words: readonly string[];
    }
  | {
      readonly game: "ai-reasoning-error";
      readonly puzzleId?: string | null;
      readonly level: PuzzleLevel;
      readonly locale?: Locale;
      readonly stepIndex: number;
      readonly choice: string;
    };

export type ArenaVerifyResponse =
  | {
      readonly ok: true;
      readonly game: "sequence";
      readonly correct: boolean;
      readonly source: "live" | "practice";
    }
  | {
      readonly ok: true;
      readonly game: "connections";
      readonly matched: boolean;
      readonly almost: boolean;
      readonly groupLabel: string | null;
      readonly groupTier: number | null;
      readonly source: "live" | "practice";
    }
  | {
      readonly ok: true;
      readonly game: "ai-reasoning-error";
      readonly correct: boolean;
      readonly stepIsFlawed: boolean;
      readonly source: "live" | "practice";
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeLocale(raw?: string | null): Locale {
  if (raw && (SUPPORTED_LOCALES as readonly string[]).includes(raw)) {
    return raw as Locale;
  }
  return DEFAULT_LOCALE;
}

/**
 * Resolves the bridge base URL using priority:
 * explicit option > `process.env.BEATAI_API_BASE_URL` > `https://beat-ai.xyz`.
 * Returns `null` if the configured URL is malformed or uses an unsupported scheme.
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
      const game = entry.game as PlayGame;
      const base = byGame.get(game);
      if (!base) continue;
      out.push({
        game,
        routeSlug:
          typeof entry.routeSlug === "string"
            ? entry.routeSlug
            : base.routeSlug,
        levels: Array.isArray(entry.levels)
          ? (entry.levels as PuzzleLevel[])
          : base.levels,
        stakes: isRecord(entry.stakes)
          ? (entry.stakes as Readonly<Record<PuzzleLevel, number>>)
          : base.stakes,
        timeLimitsMs: isRecord(entry.timeLimitsMs)
          ? (entry.timeLimitsMs as Readonly<Record<PuzzleLevel, number>>)
          : base.timeLimitsMs,
        webUrl: typeof entry.webUrl === "string" ? entry.webUrl : base.webUrl,
        ...(Array.isArray(entry.rounds)
          ? { rounds: entry.rounds as PublicPracticeRound[] }
          : {}),
      });
    }
    return out.length > 0 ? out : null;
  }

  if (isRecord(rawWeekly)) {
    const out: ArenaWeeklyCatalogItem[] = [];
    for (const [key, entry] of Object.entries(rawWeekly)) {
      if (!isRecord(entry)) return null;
      const base = byGame.get(key as PlayGame);
      if (!base) continue;
      out.push({
        game: base.game,
        routeSlug:
          typeof entry.routeSlug === "string"
            ? entry.routeSlug
            : base.routeSlug,
        levels: Array.isArray(entry.levels)
          ? (entry.levels as PuzzleLevel[])
          : base.levels,
        stakes: isRecord(entry.stakes)
          ? (entry.stakes as Readonly<Record<PuzzleLevel, number>>)
          : base.stakes,
        timeLimitsMs: isRecord(entry.timeLimitsMs)
          ? (entry.timeLimitsMs as Readonly<Record<PuzzleLevel, number>>)
          : base.timeLimitsMs,
        webUrl: typeof entry.webUrl === "string" ? entry.webUrl : base.webUrl,
        ...(Array.isArray(entry.rounds)
          ? { rounds: entry.rounds as PublicPracticeRound[] }
          : {}),
      });
    }
    return out.length > 0 ? out : null;
  }

  return null;
}

function parseLiveCatalogPayload(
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
    !isRecord(raw.trial) ||
    !isRecord(raw.scoreboard)
  ) {
    return null;
  }

  const weekly = normalizeLiveWeekly(raw.weekly, fallback.weekly);
  if (!weekly) return null;

  const dailyRaw = raw.daily;
  if (typeof dailyRaw.dateIso !== "string") return null;

  const trialRaw = raw.trial;
  if (!Array.isArray(trialRaw.cases)) return null;

  const sbRaw = raw.scoreboard;
  const totalsRaw = isRecord(sbRaw.totals) ? sbRaw.totals : null;
  if (
    !totalsRaw ||
    typeof totalsRaw.humanPoints !== "number" ||
    typeof totalsRaw.aiPoints !== "number"
  ) {
    return null;
  }

  return {
    schemaVersion: raw.schemaVersion,
    locale: normalizeLocale(
      typeof raw.locale === "string" ? raw.locale : locale,
    ),
    romeDateIso: raw.romeDateIso,
    publicationWeek: raw.publicationWeek,
    season: {
      phase: raw.season.phase === "season" ? "season" : "preseason",
      roundNumber:
        typeof raw.season.roundNumber === "number"
          ? raw.season.roundNumber
          : null,
      badgeCode:
        typeof raw.season.badgeCode === "string"
          ? raw.season.badgeCode
          : fallback.season.badgeCode,
      launchDateIso: fallback.season.launchDateIso,
    },
    daily: {
      dateIso: dailyRaw.dateIso,
      issueCode:
        typeof dailyRaw.issueCode === "string"
          ? dailyRaw.issueCode
          : dailyIssueCodeFor(dailyRaw.dateIso),
      defaultMode:
        dailyRaw.defaultMode === "weekend-4x4" ||
        dailyRaw.defaultMode === "bluff" ||
        dailyRaw.defaultMode === "standard"
          ? dailyRaw.defaultMode
          : defaultModeForDate(dailyRaw.dateIso),
      modes: Array.isArray(dailyRaw.modes)
        ? (dailyRaw.modes as DailyMode[])
        : fallback.daily.modes,
      webUrl:
        typeof dailyRaw.webUrl === "string"
          ? dailyRaw.webUrl
          : fallback.daily.webUrl,
    },
    weekly,
    trial: {
      defaultCaseId:
        typeof trialRaw.defaultCaseId === "string"
          ? trialRaw.defaultCaseId
          : fallback.trial.defaultCaseId,
      cases: trialRaw.cases as PublicTrialCaseSummary[],
      webUrl:
        typeof trialRaw.webUrl === "string"
          ? trialRaw.webUrl
          : fallback.trial.webUrl,
    },
    scoreboard: {
      mode: sbRaw.mode === "offline" ? "offline" : "live",
      season: {
        phase: raw.season.phase === "season" ? "season" : "preseason",
        roundNumber:
          typeof raw.season.roundNumber === "number"
            ? raw.season.roundNumber
            : null,
        badgeCode:
          typeof raw.season.badgeCode === "string"
            ? raw.season.badgeCode
            : fallback.season.badgeCode,
        launchDateIso: fallback.season.launchDateIso,
      },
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

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

/**
 * Fetches the public BeatAI Arena catalog from `GET /api/arena/catalog`.
 * Runs a recursive zero-leak guard on every live payload and silently falls
 * back to `synthesizeOfflineCatalog` on offline mode, timeout, HTTP/network
 * failure, schema mismatch, or secret leak detection.
 */
export async function fetchArenaCatalog(
  options?: BridgeClientOptions & { readonly locale?: Locale },
): Promise<ArenaCatalogResult> {
  const locale = normalizeLocale(options?.locale);
  const now = options?.now ?? new Date();
  const fallbackCatalog = synthesizeOfflineCatalog(locale, now);

  if (options?.offline === true) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "offline-mode",
    };
  }

  const baseUrl = resolveBaseUrl(options?.baseUrl);
  if (!baseUrl) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "invalid-base-url",
    };
  }

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "network-error",
    };
  }

  const timeoutMs =
    typeof options?.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_BRIDGE_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(
      `${baseUrl}/api/arena/catalog?locale=${encodeURIComponent(locale)}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": options?.userAgent ?? DEFAULT_USER_AGENT,
        },
        signal: controller.signal,
      },
    );
  } catch (error) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: isAbortError(error) ? "timeout" : "network-error",
    };
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "http-error",
    };
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "invalid-json",
    };
  }

  if (hasLeakedSecretFields(parsed)) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "leak-detected",
    };
  }

  const normalized = parseLiveCatalogPayload(parsed, locale, fallbackCatalog);
  if (!normalized) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "invalid-schema",
    };
  }

  return {
    source: "live",
    catalog: normalized,
  };
}

function validateVerifyRequestBounds(
  request: ArenaVerifyRequest,
):
  | { readonly ok: true; readonly bodyText: string }
  | { readonly ok: false; readonly error: string } {
  const locale = normalizeLocale(request.locale);
  if (
    request.level !== "base" &&
    request.level !== "intermediate" &&
    request.level !== "advanced"
  ) {
    return { ok: false, error: "Invalid puzzle level" };
  }

  if (request.game === "sequence") {
    if (typeof request.answer !== "string" || request.answer.length > 256) {
      return { ok: false, error: "Invalid sequence answer" };
    }
  } else if (request.game === "connections") {
    if (
      !Array.isArray(request.words) ||
      request.words.length > 16 ||
      request.words.some((w) => typeof w !== "string" || w.length > 128)
    ) {
      return { ok: false, error: "Invalid connections words" };
    }
  } else if (request.game === "ai-reasoning-error") {
    if (request.level === "base") {
      return { ok: false, error: "Invalid reasoning level" };
    }
    if (
      typeof request.stepIndex !== "number" ||
      !Number.isInteger(request.stepIndex) ||
      request.stepIndex < 0 ||
      request.stepIndex > 64 ||
      typeof request.choice !== "string" ||
      request.choice.length > 512
    ) {
      return { ok: false, error: "Invalid reasoning verdict" };
    }
  } else {
    return { ok: false, error: "Unsupported game" };
  }

  const bodyText = JSON.stringify({ ...request, locale });
  if (Buffer.byteLength(bodyText, "utf8") > MAX_VERIFY_BODY_BYTES) {
    return { ok: false, error: "Verify payload exceeds 16 KiB limit" };
  }
  return { ok: true, bodyText };
}

function parseLiveVerifyEnvelope(
  game: ArenaVerifyRequest["game"],
  raw: unknown,
): ArenaVerifyResponse | null {
  if (!isRecord(raw) || raw.ok !== true) return null;
  const inner = isRecord(raw.result) ? raw.result : raw;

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
    const groupLabel =
      typeof inner.groupLabel === "string" ? inner.groupLabel : null;
    const groupTier =
      typeof inner.groupTier === "number" ? inner.groupTier : null;
    return {
      ok: true,
      game: "connections",
      matched: inner.matched,
      almost: inner.almost,
      groupLabel: inner.matched ? groupLabel : null,
      groupTier: inner.matched ? groupTier : null,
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

function fallbackPracticeVerify(
  request: ArenaVerifyRequest,
  options?: BridgeClientOptions,
): ArenaVerifyResponse {
  if (
    options?.strictRemoteId === true &&
    request.puzzleId &&
    !isPracticePuzzleId(request.puzzleId)
  ) {
    return { ok: false, error: "Remote verification unavailable" };
  }
  const local = verifyPracticeAnswer(request);
  if (!local.ok) return local;
  if (local.game === "sequence") {
    return {
      ok: true,
      game: "sequence",
      correct: local.correct,
      source: "practice",
    };
  }
  if (local.game === "connections") {
    return {
      ok: true,
      game: "connections",
      matched: local.matched,
      almost: local.almost,
      groupLabel: local.groupLabel,
      groupTier: local.groupTier,
      source: "practice",
    };
  }
  return {
    ok: true,
    game: "ai-reasoning-error",
    correct: local.correct,
    stepIsFlawed: local.stepIsFlawed,
    source: "practice",
  };
}

/**
 * Verifies a Sequence, Connections, or Reasoning submission either against local
 * MIT practice verifiers (`practice:*` or `offline: true`) or read-only against
 * `POST /api/arena/verify` with zero-leak guarding and silent offline fallback.
 */
export async function verifyArenaAnswer(
  request: ArenaVerifyRequest,
  options?: BridgeClientOptions,
): Promise<ArenaVerifyResponse> {
  const checked = validateVerifyRequestBounds(request);
  if (!checked.ok) return checked;

  if (options?.offline === true || isPracticePuzzleId(request.puzzleId)) {
    return fallbackPracticeVerify(request, {
      ...options,
      strictRemoteId: false,
    });
  }

  const baseUrl = resolveBaseUrl(options?.baseUrl);
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (!baseUrl || typeof fetchImpl !== "function") {
    return fallbackPracticeVerify(request, options);
  }

  const timeoutMs =
    typeof options?.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_BRIDGE_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}/api/arena/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": options?.userAgent ?? DEFAULT_USER_AGENT,
      },
      body: checked.bodyText,
      signal: controller.signal,
    });
  } catch {
    return fallbackPracticeVerify(request, options);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 400) {
    try {
      const errBody = (await response.json()) as unknown;
      if (isRecord(errBody) && typeof errBody.error === "string") {
        return { ok: false, error: errBody.error };
      }
    } catch {
      // Fall through to generic 400 error string
    }
    return { ok: false, error: "Invalid verification request" };
  }

  if (!response.ok) {
    return fallbackPracticeVerify(request, options);
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    return fallbackPracticeVerify(request, options);
  }

  if (hasLeakedSecretFields(parsed)) {
    return fallbackPracticeVerify(request, options);
  }

  const normalized = parseLiveVerifyEnvelope(request.game, parsed);
  if (!normalized) {
    return fallbackPracticeVerify(request, options);
  }

  return normalized;
}
