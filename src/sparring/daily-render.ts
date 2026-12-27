import { formatClue } from "../engines/daily-deduction/clue-format.ts";
import { cellCoord } from "../engines/daily-deduction/clues.ts";
import {
  DAILY_EPOCH_ISO,
  defaultModeForDate,
} from "../engines/daily-deduction/generator.ts";
import { createDailyPlayState } from "../engines/daily-deduction/play.ts";
import {
  computeExhaustedClues,
  toPublicBoardSnapshot,
} from "../engines/daily-deduction/solver.ts";
import {
  MAX_MISTAKES,
  type DailyMode,
  type DailyPlayState,
  type DailyPuzzleDefinition,
} from "../engines/daily-deduction/types.ts";
import { romeDateIsoFor } from "../engines/season.ts";
import {
  SUPPORTED_LOCALES,
  localizedAbsoluteUrl,
  type Locale,
} from "../engines/types.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type DailySessionPayload,
  type PublicDailyBoard,
  type PublicDailyCell,
  type SparDailySessionPayload,
  type SparringCommitPayload,
  type SparringCompetitorStats,
  type SparringHumanBaseline,
  type SparringScorecard,
  type SparringTieBreaker,
  type SparringWinner,
} from "./types.ts";

const DATE_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_DAILY_DATE_ISO = "2099-12-31" as const;
const VALID_MODES = new Set<string>(["standard", "weekend-4x4", "bluff"]);

export type LocalizedDailyCopy = {
  readonly title: string;
  readonly modeLabel: Readonly<Record<DailyMode, string>>;
  readonly rulesStandard: string;
  readonly rulesBluff: string;
  readonly sparringTitle: string;
  readonly sparringInstructions: string;
  readonly humanLabel: string;
  readonly aiLabel: string;
  readonly winVerdict: string;
  readonly aiVerdict: string;
  readonly drawVerdict: string;
  readonly standaloneVerdict: string;
  readonly agentWord: string;
  readonly moleWord: string;
  readonly livesLabel: string;
  readonly hintSingle: (clueCoord: string, targetCoord: string) => string;
  readonly hintMulti: (clueCoords: string, targetCoord: string) => string;
  readonly wonBanner: string;
  readonly lostBanner: string;
  readonly ctaLabel: string;
};

export const DAILY_COPY: Readonly<Record<Locale, LocalizedDailyCopy>> = {
  it: {
    title: "La Talpa",
    modeLabel: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Rete 4×4",
      bluff: "Doppio Gioco",
    },
    rulesStandard:
      "3 vite (♥♥♥). Ogni scheda aperta dice la verità. Ogni errore o ipotesi non dimostrata logicamente consuma 1 vita.",
    rulesBluff:
      "3 vite (♥♥♥). Doppio Gioco: gli Agenti dicono sempre la verità, le Talpe mentono sempre. Ogni errore o ipotesi non dimostrata consuma 1 vita.",
    sparringTitle: "Sfida la tua IA",
    sparringInstructions:
      "Risolvi il dossier per pura deduzione logica con 3 vite (♥♥♥). Ogni mossa non forzata o errata consuma 1 vita. Usa beatai_spar_move con cellIndex e guess ('agent' | 'mole').",
    humanLabel: "Umano",
    aiLabel: "IA",
    winVerdict: "Vittoria Umana",
    aiVerdict: "Vittoria IA",
    drawVerdict: "Pareggio",
    standaloneVerdict: "Corsa IA completata",
    agentWord: "AGENTE",
    moleWord: "TALPA",
    livesLabel: "Vite",
    hintSingle: (clueCoord, targetCoord) =>
      `Indizio attivo in ${clueCoord}: forza logicamente ${targetCoord}.`,
    hintMulti: (clueCoords, targetCoord) =>
      `Combina gli indizi ${clueCoords} per dedurre ${targetCoord}.`,
    wonBanner: "Dossier risolto",
    lostBanner: "Copertura bruciata",
    ctaLabel: "Gioca su beat-ai.xyz",
  },
  en: {
    title: "The Mole",
    modeLabel: {
      standard: "3×4 Dossier",
      "weekend-4x4": "4×4 Network",
      bluff: "Double Agents",
    },
    rulesStandard:
      "3 lives (♥♥♥). Every revealed dossier card tells the truth. Any wrong deduction or unforced guess costs 1 life.",
    rulesBluff:
      "3 lives (♥♥♥). Double Agents: Agents always tell the truth, Moles always lie. Any wrong deduction or unforced guess costs 1 life.",
    sparringTitle: "Beat Your AI Sparring",
    sparringInstructions:
      "Solve the dossier by pure logical deduction with 3 lives (♥♥♥). Every unforced guess or wrong deduction costs 1 life. Call beatai_spar_move with cellIndex and guess ('agent' | 'mole').",
    humanLabel: "Human",
    aiLabel: "AI",
    winVerdict: "Human Win",
    aiVerdict: "AI Win",
    drawVerdict: "Draw",
    standaloneVerdict: "AI Run Complete",
    agentWord: "AGENT",
    moleWord: "MOLE",
    livesLabel: "Lives",
    hintSingle: (clueCoord, targetCoord) =>
      `Active clue at ${clueCoord} logically forces ${targetCoord}.`,
    hintMulti: (clueCoords, targetCoord) =>
      `Combine clues ${clueCoords} together to deduce ${targetCoord}.`,
    wonBanner: "Dossier Solved",
    lostBanner: "Cover Blown",
    ctaLabel: "Play on beat-ai.xyz",
  },
  fr: {
    title: "La Taupe",
    modeLabel: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Réseau 4×4",
      bluff: "Double Jeu",
    },
    rulesStandard:
      "3 vies (♥♥♥). Chaque fiche révélée dit la vérité. Toute erreur ou hypothèse non démontrée coûte 1 vie.",
    rulesBluff:
      "3 vies (♥♥♥). Double Jeu : les Agents disent toujours la vérité, les Taupes mentent toujours. Toute erreur ou hypothèse non démontrée coûte 1 vie.",
    sparringTitle: "Défi contre ton IA",
    sparringInstructions:
      "Résous le dossier par pure déduction logique avec 3 vies (♥♥♥). Toute hypothèse non forcée ou erreur coûte 1 vie. Appelle beatai_spar_move avec cellIndex et guess ('agent' | 'mole').",
    humanLabel: "Humain",
    aiLabel: "IA",
    winVerdict: "Victoire Humaine",
    aiVerdict: "Victoire IA",
    drawVerdict: "Égalité",
    standaloneVerdict: "Session IA terminée",
    agentWord: "AGENT",
    moleWord: "TAUPE",
    livesLabel: "Vies",
    hintSingle: (clueCoord, targetCoord) =>
      `L'indice actif en ${clueCoord} force logiquement ${targetCoord}.`,
    hintMulti: (clueCoords, targetCoord) =>
      `Combine les indices ${clueCoords} pour déduire ${targetCoord}.`,
    wonBanner: "Dossier résolu",
    lostBanner: "Couverture grillée",
    ctaLabel: "Jouer sur beat-ai.xyz",
  },
  es: {
    title: "El Topo",
    modeLabel: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Red 4×4",
      bluff: "Doble Juego",
    },
    rulesStandard:
      "3 vidas (♥♥♥). Cada ficha abierta dice la verdad. Cada error o conjetura no demostrada cuesta 1 vida.",
    rulesBluff:
      "3 vidas (♥♥♥). Doble Juego: los Agentes siempre dicen la verdad, los Topos siempre mienten. Cada error o conjetura no demostrada cuesta 1 vida.",
    sparringTitle: "Reto contra tu IA",
    sparringInstructions:
      "Resuelve el dossier por pura deducción lógica con 3 vidas (♥♥♥). Cada conjetura no forzada o error cuesta 1 vida. Llama a beatai_spar_move con cellIndex y guess ('agent' | 'mole').",
    humanLabel: "Humano",
    aiLabel: "IA",
    winVerdict: "Victoria Humana",
    aiVerdict: "Victoria IA",
    drawVerdict: "Empate",
    standaloneVerdict: "Ronda IA completada",
    agentWord: "AGENTE",
    moleWord: "TOPO",
    livesLabel: "Vidas",
    hintSingle: (clueCoord, targetCoord) =>
      `La pista activa en ${clueCoord} fuerza lógicamente ${targetCoord}.`,
    hintMulti: (clueCoords, targetCoord) =>
      `Combina las pistas ${clueCoords} para deducir ${targetCoord}.`,
    wonBanner: "Dossier resuelto",
    lostBanner: "Cobertura perdida",
    ctaLabel: "Jugar en beat-ai.xyz",
  },
};

export function parseLocaleValue(
  raw: string | null | undefined,
): Locale | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if ((SUPPORTED_LOCALES as readonly string[]).includes(trimmed)) {
    return trimmed as Locale;
  }
  return null;
}

export function resolveLocaleArg(raw: unknown): Locale {
  if (raw === undefined || raw === null) return "it";
  if (typeof raw !== "string") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid locale: expected one of 'it', 'en', 'fr', 'es'.",
    );
  }
  const parsed = parseLocaleValue(raw);
  if (!parsed) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Unsupported locale: expected one of 'it', 'en', 'fr', 'es'.",
    );
  }
  return parsed;
}

export function validateDateIso(raw: unknown, fallbackNow?: Date): string {
  if (raw === undefined || raw === null) {
    return romeDateIsoFor(fallbackNow ?? new Date());
  }
  if (typeof raw !== "string") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid dateIso: expected YYYY-MM-DD.",
    );
  }
  const match = DATE_ISO_RE.exec(raw);
  if (!match) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid dateIso: expected YYYY-MM-DD.",
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid calendar date.",
    );
  }
  if (raw < DAILY_EPOCH_ISO || raw > MAX_DAILY_DATE_ISO) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `Date is out of BeatAI calendar bounds (${DAILY_EPOCH_ISO}..${MAX_DAILY_DATE_ISO}).`,
    );
  }
  return raw;
}

export function resolveDailyModeArg(raw: unknown, dateIso: string): DailyMode {
  if (raw === undefined || raw === null) {
    return defaultModeForDate(dateIso);
  }
  if (typeof raw !== "string" || !VALID_MODES.has(raw)) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid mode: expected 'standard', 'weekend-4x4', or 'bluff'.",
    );
  }
  return raw as DailyMode;
}

export function maskFromBooleans(flags: readonly boolean[]): number {
  let mask = 0;
  for (let i = 0; i < flags.length; i += 1) {
    if (flags[i]) mask |= 1 << i;
  }
  return mask;
}

export function booleansFromMask(mask: number, length: number): boolean[] {
  return Array.from({ length }, (_, idx) => ((mask >> idx) & 1) === 1);
}

export function reconstructDailyState(
  puzzle: DailyPuzzleDefinition,
  payload: DailySessionPayload | SparDailySessionPayload,
): DailyPlayState {
  const totalCells = puzzle.cols * puzzle.rows;
  const revealed = booleansFromMask(payload.r, totalCells);
  const deducedByPlayer = booleansFromMask(payload.dp, totalCells);
  const base = createDailyPlayState(puzzle);
  const hintClueCells = payload.k === "daily" ? [...payload.hc] : [];
  return {
    ...base,
    revealed,
    deducedByPlayer,
    revealOrder: [...payload.ro],
    hintClueCells,
    hintsUsed: payload.h,
    mistakes: payload.e,
    livesRemaining: Math.max(0, MAX_MISTAKES - payload.e),
    insufficientAttempts: payload.ua,
    status: payload.st,
    lastFeedback: null,
  };
}

export function buildPublicDailyBoard(
  puzzle: DailyPuzzleDefinition,
  revealed: readonly boolean[],
  locale: Locale,
): PublicDailyBoard {
  const snapshot = toPublicBoardSnapshot(puzzle, revealed);
  const exhausted = computeExhaustedClues(snapshot);
  const cells: PublicDailyCell[] = snapshot.cells.map((cell, idx) => {
    const coord = cellCoord(cell.index, puzzle.cols);
    if (!cell.revealed) {
      return {
        index: cell.index,
        coord,
        callsign: cell.callsign,
        revealed: false,
      };
    }
    const formatted = formatClue(
      cell.clue,
      puzzle.cols,
      puzzle.rows,
      locale,
      puzzle.callsigns,
    );
    return {
      index: cell.index,
      coord,
      callsign: cell.callsign,
      revealed: true,
      identity: cell.identity,
      clue: {
        shortText: formatted.shortText,
        fullText: formatted.fullText,
        scopeLabel: formatted.scopeLabel,
        scopeCells: [...formatted.scopeCells],
        accentIdentity: formatted.accentIdentity,
      },
      exhausted: exhausted[idx] ?? false,
    };
  });

  const revealedCount = cells.filter((c) => c.revealed).length;

  return {
    cols: puzzle.cols,
    rows: puzzle.rows,
    truthRule: puzzle.truthRule,
    totalCells: puzzle.cols * puzzle.rows,
    revealedCount,
    cells,
  };
}

export function renderHearts(livesRemaining: number): string {
  const clamped = Math.max(0, Math.min(MAX_MISTAKES, livesRemaining));
  return `${"♥".repeat(clamped)}${"♡".repeat(MAX_MISTAKES - clamped)}`;
}

function buildSpoilerFreeEmojiGrid(
  puzzle: DailyPuzzleDefinition,
  deducedByPlayer: readonly boolean[],
  mistookMask: number,
  status: "won" | "lost",
): string {
  const starterSet = new Set<number>(puzzle.initialRevealed);
  const lines: string[] = [];
  for (let row = 0; row < puzzle.rows; row += 1) {
    let rowStr = "";
    for (let col = 0; col < puzzle.cols; col += 1) {
      const idx = row * puzzle.cols + col;
      if (starterSet.has(idx)) {
        rowStr += "🟦";
      } else if (deducedByPlayer[idx]) {
        rowStr += ((mistookMask >> idx) & 1) === 1 ? "🟨" : "🟩";
      } else {
        rowStr += status === "lost" ? "🟥" : "⬛";
      }
    }
    lines.push(rowStr);
  }
  return lines.join("\n");
}

export function buildDailyShareMarkdown(
  puzzle: DailyPuzzleDefinition,
  state: DailyPlayState,
  mistookMask: number,
  locale: Locale,
  webUrl: string,
): string {
  const copy = DAILY_COPY[locale];
  const hearts = renderHearts(state.livesRemaining);
  const banner = state.status === "won" ? copy.wonBanner : copy.lostBanner;
  const grid = buildSpoilerFreeEmojiGrid(
    puzzle,
    state.deducedByPlayer,
    mistookMask,
    state.status === "won" ? "won" : "lost",
  );
  return [
    `BeatAI · ${copy.title} ${puzzle.issueCode} · ${copy.modeLabel[puzzle.mode]}`,
    `${banner} · ${hearts}`,
    grid,
    `${copy.ctaLabel}: ${webUrl}`,
  ].join("\n");
}

export function renderDailyBoardMarkdown(params: {
  puzzle: DailyPuzzleDefinition;
  board: PublicDailyBoard;
  livesRemaining: number;
  status: "playing" | "won" | "lost";
  locale: Locale;
  webUrl: string;
  headline?: string;
}): string {
  const { puzzle, board, livesRemaining, status, locale, webUrl, headline } =
    params;
  const copy = DAILY_COPY[locale];
  const lines: string[] = [];
  lines.push(
    headline ??
      `BeatAI · ${copy.title} ${puzzle.issueCode} (${copy.modeLabel[puzzle.mode]}) · ${copy.livesLabel}: ${renderHearts(livesRemaining)}`,
  );

  for (let row = 0; row < board.rows; row += 1) {
    const cells: string[] = [];
    for (let col = 0; col < board.cols; col += 1) {
      const cell = board.cells[row * board.cols + col];
      if (!cell.revealed) {
        cells.push(`[${cell.coord} ${cell.callsign}: ?]`);
      } else {
        const badge =
          cell.identity === "agent" ? copy.agentWord : copy.moleWord;
        cells.push(`[${cell.coord} ${cell.callsign}: ${badge}]`);
      }
    }
    lines.push(cells.join("  "));
  }

  const revealedClues = board.cells.filter((c) => c.revealed);
  if (revealedClues.length > 0 && status === "playing") {
    lines.push("");
    for (const cell of revealedClues) {
      if (!cell.revealed) continue;
      const badge = cell.identity === "agent" ? copy.agentWord : copy.moleWord;
      lines.push(
        `- ${cell.coord} (${cell.callsign}, ${badge}): ${cell.clue.fullText}`,
      );
    }
  }

  lines.push("");
  lines.push(
    puzzle.truthRule === "mole-lies" ? copy.rulesBluff : copy.rulesStandard,
  );
  lines.push(`${copy.ctaLabel}: ${webUrl}`);
  return lines.join("\n");
}

/**
 * Pure Law #3 accuracy-only Beat-Your-AI Sparring comparison.
 * ZERO timing/duration/latency metrics are ever compared or stored.
 */
export function computeSparringWinner(
  human: SparringCompetitorStats,
  ai: SparringCompetitorStats,
): {
  readonly winner: SparringWinner;
  readonly tieBreaker: SparringTieBreaker;
} {
  if (human.status !== ai.status) {
    return {
      winner: human.status === "won" ? "human" : "ai",
      tieBreaker: "outcome",
    };
  }
  if (human.livesRemaining !== ai.livesRemaining) {
    return {
      winner: human.livesRemaining > ai.livesRemaining ? "human" : "ai",
      tieBreaker: "lives",
    };
  }
  if (human.hintsUsed !== ai.hintsUsed) {
    return {
      winner: human.hintsUsed < ai.hintsUsed ? "human" : "ai",
      tieBreaker: "hints",
    };
  }
  if (human.unforcedAttempts !== ai.unforcedAttempts) {
    return {
      winner: human.unforcedAttempts < ai.unforcedAttempts ? "human" : "ai",
      tieBreaker: "unforced",
    };
  }
  return { winner: "draw", tieBreaker: "draw" };
}

function toCompetitorStats(raw: {
  status: "won" | "lost";
  livesRemaining: number;
  hintsUsed: number;
  unforcedAttempts: number;
}): SparringCompetitorStats {
  return {
    status: raw.status,
    livesRemaining: raw.livesRemaining,
    maxLives: MAX_MISTAKES,
    hintsUsed: raw.hintsUsed,
    unforcedAttempts: raw.unforcedAttempts,
    hearts: renderHearts(raw.livesRemaining),
  };
}

export function buildSparringScorecard(params: {
  sparringId: string;
  puzzle: DailyPuzzleDefinition;
  state: DailyPlayState;
  mistookMask: number;
  locale: Locale;
  humanBaseline: SparringHumanBaseline | null;
  webUrl: string;
}): SparringScorecard {
  const {
    sparringId,
    puzzle,
    state,
    mistookMask,
    locale,
    humanBaseline,
    webUrl,
  } = params;
  const copy = DAILY_COPY[locale];
  const aiStats = toCompetitorStats({
    status: state.status === "won" ? "won" : "lost",
    livesRemaining: state.livesRemaining,
    hintsUsed: state.hintsUsed,
    unforcedAttempts: state.insufficientAttempts,
  });

  const humanStats = humanBaseline
    ? toCompetitorStats({
        status: humanBaseline.st,
        livesRemaining: humanBaseline.lv,
        hintsUsed: humanBaseline.hi,
        unforcedAttempts: humanBaseline.ua,
      })
    : null;

  const comparison = humanStats
    ? computeSparringWinner(humanStats, aiStats)
    : { winner: null, tieBreaker: "standalone" as const };

  const verdictText =
    comparison.winner === "human"
      ? `🏆 ${copy.winVerdict}`
      : comparison.winner === "ai"
        ? `🤖 ${copy.aiVerdict}`
        : comparison.winner === "draw"
          ? `🤝 ${copy.drawVerdict}`
          : `🤖 ${copy.standaloneVerdict}`;

  const grid = buildSpoilerFreeEmojiGrid(
    puzzle,
    state.deducedByPlayer,
    mistookMask,
    aiStats.status,
  );

  const scoreLine = humanStats
    ? `${copy.humanLabel} ${humanStats.hearts} (H:${humanStats.hintsUsed} U:${humanStats.unforcedAttempts}) vs ${copy.aiLabel} ${aiStats.hearts} (H:${aiStats.hintsUsed} U:${aiStats.unforcedAttempts})`
    : `${copy.aiLabel} ${aiStats.hearts} (H:${aiStats.hintsUsed} U:${aiStats.unforcedAttempts})`;

  const shareMarkdown = [
    `BeatAI · ${copy.title} ${puzzle.issueCode} · ${copy.sparringTitle}`,
    `${verdictText} · ${scoreLine}`,
    grid,
    `${copy.ctaLabel}: ${webUrl}`,
  ].join("\n");

  return {
    sparringId,
    dateIso: puzzle.dateIso,
    issueCode: puzzle.issueCode,
    mode: puzzle.mode,
    locale,
    hasHumanBaseline: humanStats !== null,
    winner: comparison.winner,
    tieBreaker: comparison.tieBreaker,
    human: humanStats,
    ai: aiStats,
    shareMarkdown,
    webUrl,
  };
}

export function formatSparringPrompt(
  commit: SparringCommitPayload | null,
  rawToken: string | null,
  locale: Locale,
): string {
  const copy = DAILY_COPY[locale];
  const webUrl = localizedAbsoluteUrl("/quotidiano", locale);
  if (commit && rawToken) {
    const hearts = renderHearts(commit.lv);
    return [
      `BeatAI · ${copy.sparringTitle} (${copy.modeLabel[commit.m]}, ${commit.d})`,
      `${copy.humanLabel}: ${commit.st.toUpperCase()} · ${hearts} · H:${commit.hi} U:${commit.ua}`,
      `beatai_spar_start { "commitToken": "${rawToken}" }`,
      `${copy.ctaLabel}: ${webUrl}`,
    ].join("\n");
  }
  return [
    `BeatAI · ${copy.sparringTitle}`,
    copy.sparringInstructions,
    `${copy.ctaLabel}: ${webUrl}`,
  ].join("\n");
}
