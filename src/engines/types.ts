/**
 * Shared pure core primitives for BeatAI Arena engines, practice packs, and bridge.
 */

export const SUPPORTED_LOCALES = ["it", "en", "fr", "es"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "it";

export type LocaleMeta = {
  code: string;
  nativeName: string;
  bcp47: string;
};

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  it: { code: "IT", nativeName: "Italiano", bcp47: "it-IT" },
  en: { code: "EN", nativeName: "English", bcp47: "en-US" },
  fr: { code: "FR", nativeName: "Français", bcp47: "fr-FR" },
  es: { code: "ES", nativeName: "Español", bcp47: "es-ES" },
};

export const SITE_URL = "https://beat-ai.xyz";

export function stripLocalePrefix(pathname: string): string {
  const cleaned = pathname.trim().replace(/\\/g, "/");
  if (cleaned === "" || cleaned === "/") return "/";
  const withSingleLeadingSlash = `/${cleaned.replace(/^\/+/, "")}`;
  const withoutTrailing =
    withSingleLeadingSlash.length > 1 && withSingleLeadingSlash.endsWith("/")
      ? withSingleLeadingSlash.replace(/\/+$/, "")
      : withSingleLeadingSlash;

  for (const candidate of SUPPORTED_LOCALES) {
    if (candidate === "it") continue;
    const prefix = `/${candidate}`;
    if (withoutTrailing === prefix) return "/";
    if (withoutTrailing.startsWith(`${prefix}/`)) {
      const rest = withoutTrailing.slice(prefix.length).replace(/^\/+/, "");
      return rest === "" ? "/" : `/${rest}`;
    }
  }
  return withoutTrailing;
}

export function localizedPath(path: string, locale: Locale): string {
  const suffixMatch = path.match(/^([^?#]*)(.*)$/);
  const rawPathname = suffixMatch ? suffixMatch[1] : path;
  const suffix = suffixMatch ? suffixMatch[2] : "";
  const canonicalPath = stripLocalePrefix(rawPathname);

  if (locale === "it") {
    return `${canonicalPath}${suffix}`;
  }
  if (canonicalPath === "/") {
    return `/${locale}${suffix}`;
  }
  return `/${locale}${canonicalPath}${suffix}`;
}

export function localizedAbsoluteUrl(path: string, locale: Locale): string {
  const rel = localizedPath(path, locale);
  if (rel === "/") return SITE_URL;
  if (rel.startsWith("/?") || rel.startsWith("/#")) {
    return `${SITE_URL}${rel.slice(1)}`;
  }
  return `${SITE_URL}${rel}`;
}

export const PUZZLE_LEVELS = ["base", "intermediate", "advanced"] as const;

export type PuzzleLevel = (typeof PUZZLE_LEVELS)[number];

export const ATTEMPT_OUTCOMES = ["success", "fail", "abandoned"] as const;

export type AttemptOutcome = (typeof ATTEMPT_OUTCOMES)[number];

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json | undefined };

export const DEMO_LIMIT_MS = 2 * 60 * 1000;

export type PlayAttempt = {
  duration_ms: number;
  outcome: AttemptOutcome;
  abandoned: boolean;
};

/** Aggregated public stats. Zero user IDs and zero puzzle solutions. */
export type LeaderboardRow = {
  level: PuzzleLevel;
  attempt_count: number;
  success_count: number;
  fail_count: number;
  abandoned_count: number;
  success_rate: number | null;
  average_duration_ms: number | null;
};

/** Zero-PII weekly longitudinal aggregates grouped by (publication_week, level). */
export type LeaderboardTrendRow = {
  publication_week: string;
  level: PuzzleLevel;
  attempt_count: number;
  success_count: number;
  fail_count: number;
  abandoned_count: number;
  success_rate: number | null;
  average_duration_ms: number | null;
};

/** Zero-PII per-game aggregates grouped by (type, level). */
export type LeaderboardGameRow = {
  type: string;
  level: PuzzleLevel;
  attempt_count: number;
  success_count: number;
  fail_count: number;
  abandoned_count: number;
  success_rate: number | null;
  average_duration_ms: number | null;
};

/** Zero-PII AI generator model aggregates grouped by (generator_model, level). */
export type LeaderboardModelRow = {
  generator_model: string;
  level: PuzzleLevel;
  attempt_count: number;
  success_count: number;
  fail_count: number;
  abandoned_count: number;
  success_rate: number | null;
  average_duration_ms: number | null;
};
