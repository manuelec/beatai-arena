import type { DailyMode } from "../engines/daily-deduction/types.ts";
import type { PlayGame } from "../engines/levels.ts";
import type { SeasonStatus } from "../engines/season.ts";
import type { PublicTrialCaseSummary } from "../engines/trial/types.ts";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type LeaderboardGameRow,
  type LeaderboardModelRow,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import type { PublicPracticeRound } from "../practice/index.ts";

export const DEFAULT_BEATAI_API_BASE_URL = "https://beat-ai.xyz";
export const DEFAULT_BRIDGE_TIMEOUT_MS = 4_000;
export const MAX_BRIDGE_TIMEOUT_MS = 2_147_483_647;
export const MAX_VERIFY_BODY_BYTES = 16 * 1024;
export const DEFAULT_USER_AGENT = "beatai-arena/0.1.0";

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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSupportedLocale(raw: unknown): raw is Locale {
  return (
    typeof raw === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(raw)
  );
}

export function normalizeLocale(raw?: string | null): Locale {
  return isSupportedLocale(raw) ? raw : DEFAULT_LOCALE;
}

/**
 * Validates and bounds `timeoutMs` against Node's 32-bit signed timer limit
 * (`<= 2_147_483_647`) so non-finite (`Infinity`, `NaN`) or non-positive values
 * cleanly fall back to `DEFAULT_BRIDGE_TIMEOUT_MS` with zero overflow warning.
 */
export function resolveBridgeTimeoutMs(raw?: number): number {
  if (
    typeof raw === "number" &&
    Number.isFinite(raw) &&
    raw > 0 &&
    raw <= MAX_BRIDGE_TIMEOUT_MS
  ) {
    return raw;
  }
  return DEFAULT_BRIDGE_TIMEOUT_MS;
}
