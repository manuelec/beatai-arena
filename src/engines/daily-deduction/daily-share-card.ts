import {
  SITE_URL,
  SUPPORTED_LOCALES,
  localizedPath,
  type Locale,
} from "../types.ts";
import { DAILY_UI_COPY } from "./ui-copy.ts";
import {
  MAX_MISTAKES,
  type DailyMode,
  type DailyPlayState,
  type DailyPuzzleDefinition,
} from "./types.ts";

export type DailyShareOutcome = "win" | "loss";
export type DailyGridTile = "G" | "R" | "Y" | "X";

export type DailySharePayload = {
  kind: "daily";
  issueCode: string;
  mode: DailyMode;
  outcome: DailyShareOutcome;
  clock: string;
  livesRemaining: number;
  maxLives: number;
  solvedCount: number;
  totalCells: number;
  gridPattern: string;
  locale: Locale;
};

export const DEFAULT_DAILY_SHARE_PAYLOAD: DailySharePayload = {
  kind: "daily",
  issueCode: "#P02",
  mode: "standard",
  outcome: "win",
  clock: "2:14",
  livesRemaining: 3,
  maxLives: MAX_MISTAKES,
  solvedCount: 12,
  totalCells: 12,
  gridPattern: "GRG-GGR-RGG-GRG",
  locale: "it",
};

const VALID_MODES = new Set<string>(["standard", "weekend-4x4", "bluff"]);
const VALID_DAILY_OUTCOMES = new Set<string>(["win", "loss"]);
const VALID_LOCALES = new Set<string>(SUPPORTED_LOCALES);
const VALID_TILES = new Set<string>(["G", "R", "Y", "X"]);
const SAFE_ISSUE_CODE_RE = /^#?(P?\d{1,4})$/i;
const SAFE_CLOCK_RE = /^\d{1,2}:\d{2}$/;

function sanitizeDailyLocale(raw: unknown): Locale {
  const lower = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_LOCALES.has(lower) ? (lower as Locale) : "it";
}

function sanitizeDailyClock(raw: unknown): string {
  if (typeof raw !== "string") return "0:00";
  const trimmed = raw.trim();
  if (!SAFE_CLOCK_RE.test(trimmed)) return "0:00";
  const [mins, secs] = trimmed.split(":").map(Number);
  if (mins < 0 || mins > 99 || secs < 0 || secs > 59) return "0:00";
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function sanitizeDailyOrigin(origin?: string): string {
  if (!origin) return SITE_URL;
  try {
    const parsed = new URL(origin.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.origin
      : SITE_URL;
  } catch {
    return SITE_URL;
  }
}

function clampInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const num =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw.trim())
        : NaN;
  return Number.isFinite(num)
    ? Math.min(max, Math.max(min, Math.round(num)))
    : fallback;
}

export function dailyGridDims(mode: DailyMode) {
  const cols: 3 | 4 = mode === "weekend-4x4" ? 4 : 3;
  return { cols, rows: 4 as const, total: (cols * 4) as 12 | 16 };
}

export function sanitizeDailyIssueCode(raw: unknown): string {
  const m =
    typeof raw === "string" ? raw.trim().match(SAFE_ISSUE_CODE_RE) : null;
  return m ? `#${m[1].toUpperCase()}` : "#P01";
}

export function sanitizeDailyMode(raw: unknown): DailyMode | null {
  const l = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_MODES.has(l) ? (l as DailyMode) : null;
}

export function sanitizeDailyOutcome(raw: unknown): DailyShareOutcome | null {
  const l = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_DAILY_OUTCOMES.has(l) ? (l as DailyShareOutcome) : null;
}

export function sanitizeDailyGridPattern(
  raw: unknown,
  mode: DailyMode,
  solvedCount: number,
): string {
  const { cols, rows, total } = dailyGridDims(mode);
  if (typeof raw === "string") {
    const parts = raw.trim().toUpperCase().split("-");
    if (
      parts.length === rows &&
      parts.every(
        (r) => r.length === cols && [...r].every((ch) => VALID_TILES.has(ch)),
      )
    ) {
      return parts.join("-");
    }
  }
  const safeSolved = Math.min(total, Math.max(0, solvedCount));
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) =>
      r * cols + c < safeSolved ? "G" : "X",
    ).join(""),
  ).join("-");
}

export function sanitizeDailyPayload(
  input: DailySharePayload,
): DailySharePayload {
  const mode =
    sanitizeDailyMode(input.mode) ?? DEFAULT_DAILY_SHARE_PAYLOAD.mode;
  const outcome =
    sanitizeDailyOutcome(input.outcome) ?? DEFAULT_DAILY_SHARE_PAYLOAD.outcome;
  const { total } = dailyGridDims(mode);
  const maxLives = clampInt(input.maxLives, 1, 5, MAX_MISTAKES);
  const livesRemaining =
    outcome === "loss"
      ? 0
      : clampInt(input.livesRemaining, 0, maxLives, maxLives);
  const solvedCount = clampInt(
    input.solvedCount,
    0,
    total,
    outcome === "win" ? total : Math.min(2, total),
  );
  return {
    kind: "daily",
    issueCode: sanitizeDailyIssueCode(input.issueCode),
    mode,
    outcome,
    clock: sanitizeDailyClock(input.clock),
    livesRemaining,
    maxLives,
    solvedCount,
    totalCells: total,
    gridPattern: sanitizeDailyGridPattern(input.gridPattern, mode, solvedCount),
    locale: sanitizeDailyLocale(input.locale),
  };
}

/**
 * Encodes the player's chronological deduction trail (`revealOrder`) into a
 * spoiler-free `3×4` or `4×4` tile pattern (`G`=clean Agent, `R`=clean Mole,
 * `Y`=deduced after mistake, `X`=unsolved on loss) without leaking board positions.
 */
export function buildDailyGridPattern(
  puzzle: DailyPuzzleDefinition,
  state: DailyPlayState,
  mistookCells?: ReadonlySet<number>,
): string {
  const total = puzzle.cols * puzzle.rows;
  const tiles: DailyGridTile[] = [];
  for (const idx of state.revealOrder) {
    if (!state.deducedByPlayer[idx]) continue;
    tiles.push(
      mistookCells?.has(idx)
        ? "Y"
        : puzzle.identities[idx] === "mole"
          ? "R"
          : "G",
    );
  }
  while (tiles.length < total) tiles.push("X");
  return Array.from({ length: puzzle.rows }, (_, r) =>
    tiles.slice(r * puzzle.cols, (r + 1) * puzzle.cols).join(""),
  ).join("-");
}

export function createDailySharePayload(
  puzzle: DailyPuzzleDefinition,
  state: DailyPlayState,
  clock: string,
  locale: Locale,
  mistookCells?: ReadonlySet<number>,
): DailySharePayload {
  return {
    kind: "daily",
    issueCode: puzzle.issueCode,
    mode: puzzle.mode,
    outcome: state.status === "won" ? "win" : "loss",
    clock,
    livesRemaining: state.livesRemaining,
    maxLives: state.maxMistakes,
    solvedCount: state.revealOrder.length,
    totalCells: state.totalCells,
    gridPattern: buildDailyGridPattern(puzzle, state, mistookCells),
    locale,
  };
}

export function parseDailyGridRows(
  gridPattern: string,
  mode: DailyMode,
): readonly (readonly DailyGridTile[])[] {
  return sanitizeDailyGridPattern(gridPattern, mode, dailyGridDims(mode).total)
    .split("-")
    .map((row) => [...row] as DailyGridTile[]);
}

export function parseDailyShareSearchParams(
  readParam: (...keys: string[]) => string | undefined,
  locale: Locale,
): DailySharePayload | null {
  const mode = sanitizeDailyMode(readParam("md", "mode"));
  const outcome = sanitizeDailyOutcome(readParam("o", "outcome"));
  if (!mode || !outcome) return null;
  const { total } = dailyGridDims(mode);
  const maxLives = clampInt(readParam("ml", "maxLives"), 1, 5, MAX_MISTAKES);
  const livesRemaining =
    outcome === "loss"
      ? 0
      : clampInt(readParam("lv", "livesRemaining"), 0, maxLives, maxLives);
  const solvedCount = clampInt(
    readParam("sc", "solvedCount"),
    0,
    total,
    outcome === "win" ? total : 2,
  );
  return sanitizeDailyPayload({
    kind: "daily",
    issueCode: sanitizeDailyIssueCode(readParam("ic", "issueCode")),
    mode,
    outcome,
    clock: sanitizeDailyClock(readParam("t", "clock")),
    livesRemaining,
    maxLives,
    solvedCount,
    totalCells: total,
    gridPattern: sanitizeDailyGridPattern(
      readParam("gp", "gridPattern"),
      mode,
      solvedCount,
    ),
    locale,
  });
}

export function buildDailyQuery(payload: DailySharePayload): URLSearchParams {
  const s = sanitizeDailyPayload(payload);
  return new URLSearchParams({
    k: "daily",
    ic: s.issueCode,
    md: s.mode,
    o: s.outcome,
    t: s.clock,
    lv: String(s.livesRemaining),
    ml: String(s.maxLives),
    sc: String(s.solvedCount),
    tc: String(s.totalCells),
    gp: s.gridPattern,
    lang: s.locale,
  });
}

export function buildDailyShareUrl(
  payload: DailySharePayload,
  origin?: string,
): string {
  return `${sanitizeDailyOrigin(origin)}/risultato?${buildDailyQuery(payload).toString()}`;
}

export function buildDailyPlayHref(locale: Locale): string {
  return localizedPath("/quotidiano", locale);
}

export function buildDailyFooterHostPath(locale: Locale): string {
  return `beat-ai.xyz${localizedPath("/quotidiano", locale)}`;
}

export type DailyCardCopy = {
  dossierPill: string;
  title: string;
  modeLabel: string;
  modeSubtitle: string;
  verdictBadge: string;
  timeLabel: string;
  coversLabel: string;
  suspectsLabel: string;
  matrixCaption: string;
  ctaPlay: string;
  ctaArena: string;
  ogTitle: string;
};

type DailyLocalePack = {
  subtitles: Readonly<Record<DailyMode, string>>;
  winBadge: string;
  lossBadge: string;
  labels: readonly [string, string, string];
  matrixCaption: string;
  ctaPlay: string;
  ctaArena: string;
  winOgVerb: string;
  lossOgLabel: string;
  points: readonly [string, string];
};

const PACKS: Readonly<Record<Locale, DailyLocalePack>> = {
  it: {
    subtitles: {
      standard: "12 sospettati · Deduzione logica pura",
      "weekend-4x4": "16 sospettati · Rete estesa a 4×4",
      bluff: "12 sospettati · Agenti sinceri, Talpe bugiarde",
    },
    winBadge: "DOSSIER RISOLTO · PUNTO AGLI UMANI",
    lossBadge: "COPERTURA SALTATA · PUNTO ALL'IA",
    labels: ["TEMPO", "COPERTURE", "SOSPETTI"],
    matrixCaption: "SEQUENZA INDAGINE · ZERO SPOILER",
    ctaPlay: "Risolvi il dossier di oggi",
    ctaArena: "Tutte le 7 sfide",
    winOgVerb: "Risolto in",
    lossOgLabel: "Punto IA",
    points: ["🏆 Punto agli Umani", "🤖 Punto all'IA"],
  },
  en: {
    subtitles: {
      standard: "12 suspects · Pure logical deduction",
      "weekend-4x4": "16 suspects · Extended 4×4 network",
      bluff: "12 suspects · Truthful Agents, lying Moles",
    },
    winBadge: "DOSSIER SOLVED · POINT TO HUMANS",
    lossBadge: "COVER BLOWN · POINT TO AI",
    labels: ["TIME", "COVERS", "SUSPECTS"],
    matrixCaption: "CHRONOLOGICAL TRAIL · ZERO SPOILERS",
    ctaPlay: "Crack today's dossier",
    ctaArena: "All 7 challenges",
    winOgVerb: "Solved in",
    lossOgLabel: "Cover blown",
    points: ["🏆 Point to Humans", "🤖 Point to AI"],
  },
  fr: {
    subtitles: {
      standard: "12 suspects · Déduction logique pure",
      "weekend-4x4": "16 suspects · Réseau étendu 4×4",
      bluff: "12 suspects · Agents sincères, Taupes menteuses",
    },
    winBadge: "DOSSIER RÉSOLU · POINT AUX HUMAINS",
    lossBadge: "COUVERTURE GRILLÉE · POINT À L'IA",
    labels: ["CHRONO", "COUVERTURES", "SUSPECTS"],
    matrixCaption: "SÉQUENCE D'ENQUÊTE · ZÉRO SPOILER",
    ctaPlay: "Résous le dossier du jour",
    ctaArena: "Les 7 défis",
    winOgVerb: "Résolu en",
    lossOgLabel: "Point IA",
    points: ["🏆 Point aux Humains", "🤖 Point à l'IA"],
  },
  es: {
    subtitles: {
      standard: "12 sospechosos · Deducción lógica pura",
      "weekend-4x4": "16 sospechosos · Red ampliada 4×4",
      bluff: "12 sospechosos · Agentes sinceros, Topos mentirosos",
    },
    winBadge: "DOSSIER RESUELTO · PUNTO PARA HUMANOS",
    lossBadge: "TAPADERA CAÍDA · PUNTO PARA LA IA",
    labels: ["TIEMPO", "TAPADERAS", "SOSPECH."],
    matrixCaption: "SECUENCIA DEDUCTIVA · CERO SPOILERS",
    ctaPlay: "Resuelve el dossier de hoy",
    ctaArena: "Los 7 retos",
    winOgVerb: "Resuelto en",
    lossOgLabel: "Punto IA",
    points: ["🏆 Punto para Humanos", "🤖 Punto para la IA"],
  },
};

export function buildDailyCardCopy(
  rawPayload: DailySharePayload,
): DailyCardCopy {
  const safe = sanitizeDailyPayload(rawPayload);
  const ui = DAILY_UI_COPY[safe.locale];
  const p = PACKS[safe.locale];
  const modeLabel = ui.modes[safe.mode];
  const isWin = safe.outcome === "win";
  return {
    dossierPill: `BeatAI · ${ui.eyebrow}`,
    title: ui.title,
    modeLabel,
    modeSubtitle: p.subtitles[safe.mode],
    verdictBadge: isWin ? p.winBadge : p.lossBadge,
    timeLabel: p.labels[0],
    coversLabel: p.labels[1],
    suspectsLabel: p.labels[2],
    matrixCaption: p.matrixCaption,
    ctaPlay: p.ctaPlay,
    ctaArena: p.ctaArena,
    ogTitle: `${ui.title} ${safe.issueCode} (${modeLabel}) · ${isWin ? `${p.winOgVerb} ${safe.clock}` : p.lossOgLabel} | BeatAI`,
  };
}

const TILE_EMOJI: Readonly<Record<DailyGridTile, string>> = {
  G: "🟩",
  R: "🟥",
  Y: "🟨",
  X: "⬛",
};

export function buildDailyShareCaption(rawPayload: DailySharePayload): string {
  const safe = sanitizeDailyPayload(rawPayload);
  const ui = DAILY_UI_COPY[safe.locale];
  const p = PACKS[safe.locale];
  const modeSuffix =
    safe.mode === "standard" ? "" : ` · ${ui.modes[safe.mode]}`;
  const hearts = `${"♥".repeat(safe.livesRemaining)}${"♡".repeat(Math.max(0, safe.maxLives - safe.livesRemaining))}`;
  const emojiRows = parseDailyGridRows(safe.gridPattern, safe.mode)
    .map((row) => row.map((tile) => TILE_EMOJI[tile]).join(""))
    .join("\n");
  const statusLine =
    safe.outcome === "win"
      ? `${hearts} · ${safe.clock} · ${p.points[0]}`
      : `💔 ${safe.solvedCount}/${safe.totalCells} · ${p.points[1]}`;
  const ctaSuffix = safe.locale === "fr" ? " :" : ":";
  return [
    `BeatAI · ${ui.title} ${safe.issueCode}${modeSuffix}`,
    statusLine,
    "",
    emojiRows,
    "",
    `${p.ctaPlay}${ctaSuffix}`,
  ].join("\n");
}
