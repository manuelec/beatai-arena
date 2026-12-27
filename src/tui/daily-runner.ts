import { generateDailyPuzzle } from "../engines/daily-deduction/generator.ts";
import {
  createDailyPlayState,
  requestClueHint,
  submitClassification,
} from "../engines/daily-deduction/play.ts";
import { toPublicBoardSnapshot } from "../engines/daily-deduction/solver.ts";
import type {
  DailyMode,
  DailyPlayState,
  DailyPuzzleDefinition,
} from "../engines/daily-deduction/types.ts";
import type { Locale } from "../engines/types.ts";
import {
  DAILY_COPY,
  buildPublicDailyBoard,
  renderHearts,
} from "../sparring/daily-render.ts";
import { signSparringCommit } from "../sparring/session-token.ts";
import { fitBlock, headerBar, wrapWords, type Palette } from "./ansi.ts";
import { TUI_COPY } from "./i18n.ts";
import type { TuiRunner, TuiStepOutcome } from "./types.ts";

export function createDailyRunner(
  dateIso: string,
  mode: DailyMode,
  locale: Locale,
  palette: Palette,
): TuiRunner {
  const puzzle: DailyPuzzleDefinition = generateDailyPuzzle(dateIso, mode);
  let state: DailyPlayState = createDailyPlayState(puzzle);
  const copy = TUI_COPY[locale];
  const dailyCopy = DAILY_COPY[locale];
  let commitToken: string | null = null;

  function ensureCommitToken(): string | null {
    if (state.status === "playing") return null;
    if (commitToken !== null) return commitToken;
    commitToken = signSparringCommit({
      v: 1,
      k: "daily",
      d: puzzle.dateIso,
      m: puzzle.mode,
      loc: locale,
      st: state.status,
      lv: state.livesRemaining,
      hi: state.hintsUsed,
      ua: state.insufficientAttempts,
      iat: Date.now(),
    });
    return commitToken;
  }

  function render(): string {
    const p = palette;
    // Strict zero-leak projection: only revealed cells have identity & clue.
    const snapshot = toPublicBoardSnapshot(puzzle, state.revealed);
    const board = buildPublicDailyBoard(
      puzzle,
      snapshot.cells.map((c) => c.revealed),
      locale,
    );
    const lines: string[] = [];
    lines.push(
      headerBar(
        `${copy.gameTitles.daily} (${puzzle.issueCode})`,
        `[${puzzle.dateIso} · ${puzzle.mode} · ${locale.toUpperCase()}]`,
        p,
      ),
    );
    const hearts = renderHearts(state.livesRemaining);
    const statusBadge =
      state.status === "won"
        ? `${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`
        : state.status === "lost"
          ? `${p.coral}${p.bold}${copy.lostLabel}${p.reset}`
          : `${p.cobalt}${board.revealedCount}/${board.totalCells}${p.reset}`;
    lines.push(
      `${copy.livesLabel}: ${hearts}  |  Hints: ${state.hintsUsed}  |  ${statusBadge}`,
    );

    if (puzzle.truthRule === "mole-lies") {
      lines.push(`${p.amber}! ${dailyCopy.rulesBluff}${p.reset}`);
    }

    lines.push("");
    const hintSet = new Set(state.hintClueCells);
    for (let r = 0; r < board.rows; r += 1) {
      const rowTokens: string[] = [];
      for (let c = 0; c < board.cols; c += 1) {
        const idx = r * board.cols + c;
        const cell = board.cells[idx];
        const idxLabel = String(idx).padStart(2, " ");
        if (!cell.revealed) {
          rowTokens.push(
            `${p.bgWell}[${idxLabel} ?? ${cell.callsign}]${p.reset}`,
          );
        } else {
          const tag = cell.identity === "agent" ? "AG" : "ML";
          const color = hintSet.has(idx)
            ? p.amber
            : cell.identity === "agent"
              ? p.emerald
              : p.coral;
          rowTokens.push(
            `${color}[${idxLabel} ${tag} ${cell.callsign}]${p.reset}`,
          );
        }
      }
      lines.push(rowTokens.join(" "));
    }

    lines.push("");
    for (const cell of board.cells) {
      if (!cell.revealed || !cell.clue) continue;
      const marker = hintSet.has(cell.index)
        ? `${p.amber}*${p.reset}`
        : cell.exhausted
          ? `${p.dim}-${p.reset}`
          : `${p.cobalt}>${p.reset}`;
      const prefix = `${marker} [${cell.index} ${cell.callsign}] `;
      const wrapped = wrapWords(cell.clue.fullText, 76 - prefix.length);
      lines.push(`${prefix}${wrapped[0] ?? ""}`);
      for (let i = 1; i < wrapped.length; i += 1) {
        lines.push(`    ${wrapped[i]}`);
      }
    }

    if (state.lastFeedback) {
      const fb = state.lastFeedback;
      if (fb.kind === "revealed" || fb.kind === "won") {
        lines.push(
          `${p.emerald}OK [${fb.cellIndex}] -> ${fb.revealedIdentity ?? fb.chosenIdentity}${p.reset}`,
        );
      } else if (fb.kind === "mistake" || fb.kind === "lost") {
        lines.push(
          `${p.coral}ERR [${fb.cellIndex}] -1 ${copy.livesLabel}${p.reset}`,
        );
      } else if (fb.kind === "insufficient-evidence") {
        lines.push(
          `${p.amber}UNFORCED [${fb.cellIndex}] -1 ${copy.livesLabel}${p.reset}`,
        );
      } else if (fb.kind === "already-revealed") {
        lines.push(`${p.fgMuted}[${fb.cellIndex}] already revealed${p.reset}`);
      }
    }

    const token = ensureCommitToken();
    if (token) {
      lines.push("");
      lines.push(`${p.emerald}${copy.commitLabel}:${p.reset}`);
      lines.push(token);
    } else {
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: agent <0..${board.totalCells - 1}> | mole <0..${board.totalCells - 1}> | hint | board | quit${p.reset}`,
      );
    }

    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      return { output: "", done: false };
    }
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "quit" || cmd === "q" || cmd === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (cmd === "board" || cmd === "b") {
      return { output: render(), done: state.status !== "playing" };
    }
    if (cmd === "hint" || cmd === "h") {
      if (state.status !== "playing") {
        return { output: render(), done: true };
      }
      state = requestClueHint(state, puzzle);
      return { output: render(), done: false };
    }
    if (cmd === "agent" || cmd === "a" || cmd === "mole" || cmd === "m") {
      if (state.status !== "playing") {
        return { output: render(), done: true };
      }
      const rawIdx = parts[1];
      const idx = rawIdx !== undefined ? Number(rawIdx) : Number.NaN;
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.totalCells) {
        return {
          output: `Invalid cell index '${rawIdx ?? ""}'. Expected 0..${state.totalCells - 1}.`,
          done: false,
        };
      }
      const guess = cmd === "agent" || cmd === "a" ? "agent" : "mole";
      state = submitClassification(state, puzzle, idx, guess);
      return { output: render(), done: state.status !== "playing" };
    }

    return { output: copy.invalidCommand, done: false };
  }

  return { render, handleLine };
}
