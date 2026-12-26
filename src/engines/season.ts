export const SEASON_1_START_ISO = "2027-01-01" as const;

export type SeasonPhase = "preseason" | "season";

export type SeasonStatus = {
  phase: SeasonPhase;
  roundNumber: number | null;
  badgeCode: string;
  launchDateIso: typeof SEASON_1_START_ISO;
};

export const PRE_SEASON_STATUS: SeasonStatus = {
  phase: "preseason",
  roundNumber: null,
  badgeCode: "PRE-SEASON",
  launchDateIso: SEASON_1_START_ISO,
};

const MS_PER_DAY = 86_400_000;
const MS_PER_WEEK = 7 * MS_PER_DAY;

const ROME_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Formats a `Date` into its local `YYYY-MM-DD` calendar date in `Europe/Rome`.
 */
export function romeDateIsoFor(date: Date): string {
  const parts = ROME_DATE_FORMATTER.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function isoWeekMondayUtcMs(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utcMs = Date.UTC(year, month - 1, day);
  const utcDay = new Date(utcMs).getUTCDay();
  const daysSinceMonday = (utcDay + 6) % 7;
  return utcMs - daysSinceMonday * MS_PER_DAY;
}

const LAUNCH_WEEK_MONDAY_UTC_MS = isoWeekMondayUtcMs(SEASON_1_START_ISO);

export function formatRoundBadge(roundNumber: number): string {
  return `ROUND ${String(roundNumber).padStart(2, "0")}`;
}

export type SeasonBadgeLabels = {
  preSeasonBadge: string;
  roundBadgeTemplate: string;
};

/**
 * Formats the localized Pre-Season (`PRE-SEASON · 2027` / `PRÉ-SAISON · 2027` /
 * `PRETEMPORADA · 2027`) or active Season 1 round badge (`ROUND 01`, `ROUND 02`, ...).
 */
export function formatLocalizedSeasonBadge(
  labels: SeasonBadgeLabels,
  status: SeasonStatus,
): string {
  if (status.phase === "preseason" || status.roundNumber === null) {
    return labels.preSeasonBadge;
  }
  return labels.roundBadgeTemplate.replaceAll(
    "{round}",
    String(status.roundNumber).padStart(2, "0"),
  );
}

/**
 * Computes the deterministic Pre-Season / Season 1 round status in `Europe/Rome`.
 *
 * - Before `2027-01-01` (`Europe/Rome`): `{ phase: "preseason", roundNumber: null, badgeCode: "PRE-SEASON", launchDateIso: "2027-01-01" }`
 * - `2027-01-01` .. `2027-01-03`: `ROUND 01`
 * - `2027-01-04` .. `2027-01-10` (first full Monday week): `ROUND 02`
 * - `2027-01-11` onward: increments by 1 every Monday at `00:00` `Europe/Rome`.
 */
export function getSeasonStatus(now: Date = new Date()): SeasonStatus {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    return { ...PRE_SEASON_STATUS };
  }

  const romeIso = romeDateIsoFor(now);
  if (romeIso < SEASON_1_START_ISO) {
    return { ...PRE_SEASON_STATUS };
  }

  const currentMondayMs = isoWeekMondayUtcMs(romeIso);
  const weeksSinceLaunch = Math.floor(
    (currentMondayMs - LAUNCH_WEEK_MONDAY_UTC_MS) / MS_PER_WEEK,
  );
  const roundNumber = weeksSinceLaunch + 1;

  return {
    phase: "season",
    roundNumber,
    badgeCode: formatRoundBadge(roundNumber),
    launchDateIso: SEASON_1_START_ISO,
  };
}
