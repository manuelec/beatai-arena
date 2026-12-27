import {
  circuitRound,
  toPublicCircuitSpec,
} from "../engines/circuit-path/levels.ts";
import {
  createCircuitPlay,
  resetPath,
  stepDirection,
  stepToCell,
  undoStep,
} from "../engines/circuit-path/play.ts";
import type { CircuitDirection } from "../engines/circuit-path/types.ts";
import {
  getFirewallLevelDefinition,
  toPublicFirewallLevel,
} from "../engines/firewall-defense/levels.ts";
import {
  clearTowers,
  createFirewallPlay,
  placeTower,
  remainingBudget,
  remainingSimulations,
  removeTower,
  runSimulationAttempt,
  spentBudget,
} from "../engines/firewall-defense/play.ts";
import type { TowerType } from "../engines/firewall-defense/types.ts";
import { gameLimitMs } from "../engines/levels.ts";
import { generateSudoku } from "../engines/sudoku/generator.ts";
import { toPublicSudokuSpec } from "../engines/sudoku/index.ts";
import {
  createPlay as createSudokuPlay,
  enterDigit,
  submit as submitSudoku,
  undoMove as undoSudoku,
} from "../engines/sudoku/play.ts";
import type { Locale, PuzzleLevel } from "../engines/types.ts";
import {
  generateWeeklyWordGrid,
  getWordGridDictionary,
  toPublicWordGridSpec,
} from "../engines/word-grid/generator.ts";
import { createWordGridPlay, submitWord } from "../engines/word-grid/play.ts";
import { fitBlock, headerBar, type Palette } from "./ansi.ts";
import { TUI_COPY } from "./i18n.ts";
import type { TuiRunner, TuiStepOutcome } from "./types.ts";

const SUDOKU_SEEDS: Readonly<Record<PuzzleLevel, number>> = {
  base: 20261121,
  intermediate: 20261122,
  advanced: 20261123,
};
const WORD_GRID_SEED = 20261122;

export function createCircuitRunner(
  level: PuzzleLevel,
  locale: Locale,
  palette: Palette,
): TuiRunner {
  const round = circuitRound(level);
  const spec = toPublicCircuitSpec(round);
  let state = createCircuitPlay(spec, gameLimitMs("circuit-path", level));
  const copy = TUI_COPY[locale];
  const wallSet = new Set(spec.walls.map((w) => `${w.row},${w.col}`));
  const checkpointMap = new Map(
    spec.checkpoints.map((cp) => [`${cp.row},${cp.col}`, cp.order]),
  );

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        copy.gameTitles.circuit,
        `[${level} · ${spec.width}x${spec.height} · ${state.path.length}/${state.freeCells}]`,
        p,
      ),
    );
    const pathPos = new Map<string, number>();
    state.path.forEach((cell, i) => {
      pathPos.set(`${cell.row},${cell.col}`, i);
    });
    const head = state.path[state.path.length - 1];

    for (let r = 0; r < spec.height; r += 1) {
      const rowCells: string[] = [];
      for (let c = 0; c < spec.width; c += 1) {
        const key = `${r},${c}`;
        if (wallSet.has(key)) {
          rowCells.push(`${p.dim}###${p.reset}`);
        } else if (head && head.row === r && head.col === c) {
          const cp = checkpointMap.get(key);
          rowCells.push(
            `${p.amber}${p.bold}@${cp !== undefined ? cp : "*"}${p.reset}`.padEnd(
              3,
              " ",
            ),
          );
        } else if (pathPos.has(key)) {
          const cp = checkpointMap.get(key);
          rowCells.push(
            `${p.emerald}${cp !== undefined ? String(cp).padStart(2, " ") : " ·"} ${p.reset}`,
          );
        } else if (checkpointMap.has(key)) {
          rowCells.push(
            `${p.cobalt}${String(checkpointMap.get(key)).padStart(2, " ")} ${p.reset}`,
          );
        } else {
          rowCells.push(`${p.fgMuted} . ${p.reset}`);
        }
      }
      lines.push(`${String(r).padStart(2, " ")} ${rowCells.join(" ")}`);
    }

    if (state.notice) {
      lines.push(`${p.amber}Notice: ${state.notice}${p.reset}`);
    }
    if (state.status === "success") {
      lines.push(`${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`);
    } else {
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: up|down|left|right | step <r> <c> | undo | reset | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "quit" || cmd === "q" || cmd === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (cmd === "board" || cmd === "b") {
      return { output: render(), done: state.status !== "playing" };
    }
    if (state.status !== "playing") {
      return { output: render(), done: true };
    }

    const nowMs = Date.now();
    const dirAliases: Readonly<Record<string, CircuitDirection>> = {
      up: "up",
      u: "up",
      down: "down",
      d: "down",
      left: "left",
      l: "left",
      right: "right",
      r: "right",
    };

    if (cmd in dirAliases) {
      state = stepDirection(state, dirAliases[cmd], nowMs);
      return { output: render(), done: state.status !== "playing" };
    }
    if (cmd === "undo") {
      state = undoStep(state, nowMs);
      return { output: render(), done: false };
    }
    if (cmd === "reset") {
      state = resetPath(state, nowMs);
      return { output: render(), done: false };
    }
    if (cmd === "step") {
      const r = Number(parts[1]);
      const c = Number(parts[2]);
      if (
        !Number.isInteger(r) ||
        !Number.isInteger(c) ||
        r < 0 ||
        r >= spec.height ||
        c < 0 ||
        c >= spec.width
      ) {
        return {
          output: `Coordinates out of bounds. Expected r in 0..${spec.height - 1}, c in 0..${spec.width - 1}.`,
          done: false,
        };
      }
      state = stepToCell(state, r, c, nowMs);
      return { output: render(), done: state.status !== "playing" };
    }

    return { output: copy.invalidCommand, done: false };
  }

  return { render, handleLine };
}

export function createSudokuRunner(
  level: PuzzleLevel,
  locale: Locale,
  palette: Palette,
): TuiRunner {
  const generated = generateSudoku({ seed: SUDOKU_SEEDS[level], level });
  const spec = toPublicSudokuSpec(generated);
  let state = createSudokuPlay(spec.givens, gameLimitMs("sudoku", level));
  const copy = TUI_COPY[locale];

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(copy.gameTitles.sudoku, `[${level} · seed ${spec.seed}]`, p),
    );
    lines.push("    0 1 2   3 4 5   6 7 8");
    for (let r = 0; r < 9; r += 1) {
      if (r > 0 && r % 3 === 0) {
        lines.push("  +-------+-------+-------+");
      }
      const rowChunks: string[] = [];
      for (let c = 0; c < 9; c += 1) {
        if (c > 0 && c % 3 === 0) rowChunks.push("|");
        const val = state.cells[r][c];
        const given = spec.givens[r][c] !== 0;
        const ch = val === 0 ? "." : String(val);
        rowChunks.push(
          given ? `${p.bold}${ch}${p.reset}` : `${p.cobalt}${ch}${p.reset}`,
        );
      }
      lines.push(`${r} | ${rowChunks.join(" ")} |`);
    }
    if (state.notice) {
      lines.push(`${p.amber}Notice: ${state.notice}${p.reset}`);
    }
    if (state.status === "success") {
      lines.push(`${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`);
    } else {
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: set <r 0..8> <c 0..8> <0..9> | undo | submit | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "quit" || cmd === "q" || cmd === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (cmd === "board" || cmd === "b") {
      return { output: render(), done: state.status !== "playing" };
    }
    if (state.status !== "playing") {
      return { output: render(), done: true };
    }

    const nowMs = Date.now();
    if (cmd === "undo") {
      state = undoSudoku(state, nowMs);
      return { output: render(), done: false };
    }
    if (cmd === "submit") {
      state = submitSudoku(state, nowMs);
      return { output: render(), done: state.status !== "playing" };
    }
    if (cmd === "set") {
      const r = Number(parts[1]);
      const c = Number(parts[2]);
      const d = Number(parts[3]);
      if (
        !Number.isInteger(r) ||
        r < 0 ||
        r > 8 ||
        !Number.isInteger(c) ||
        c < 0 ||
        c > 8 ||
        !Number.isInteger(d) ||
        d < 0 ||
        d > 9
      ) {
        return {
          output: "Usage: set <row 0..8> <col 0..8> <digit 0..9>",
          done: false,
        };
      }
      if (spec.givens[r][c] !== 0) {
        return { output: `Cell (${r}, ${c}) is a locked given.`, done: false };
      }
      state = enterDigit(state, r, c, d, nowMs);
      return { output: render(), done: state.status !== "playing" };
    }

    return { output: copy.invalidCommand, done: false };
  }

  return { render, handleLine };
}

export function createWordGridRunner(
  level: PuzzleLevel,
  locale: Locale,
  palette: Palette,
): TuiRunner {
  const generated = generateWeeklyWordGrid(locale, level, WORD_GRID_SEED);
  const spec = toPublicWordGridSpec(generated);
  const dictionary = getWordGridDictionary(locale);
  let state = createWordGridPlay(
    spec.grid,
    spec.targetCount,
    gameLimitMs("word-grid", level),
    spec.minWordLength,
  );
  const copy = TUI_COPY[locale];

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    lines.push(
      headerBar(
        copy.gameTitles["word-grid"],
        `[${level} · ${locale.toUpperCase()} · ${state.foundWords.length}/${state.targetCount} · min ${state.minWordLength}]`,
        p,
      ),
    );
    for (let r = 0; r < 4; r += 1) {
      const row = spec.grid[r]
        .map((ch) => `${p.bgWell}[${ch}]${p.reset}`)
        .join(" ");
      lines.push(`  ${row}`);
    }
    if (state.foundWords.length > 0) {
      lines.push(`${p.emerald}Found: ${state.foundWords.join(", ")}${p.reset}`);
    }
    if (state.notice) {
      lines.push(`${p.amber}Notice: ${state.notice}${p.reset}`);
    }
    if (state.status === "success") {
      lines.push(`${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`);
    } else {
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: word <text> | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const lower = trimmed.toLowerCase();
    if (lower === "quit" || lower === "q" || lower === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (lower === "board" || lower === "b") {
      return { output: render(), done: state.status !== "playing" };
    }
    if (state.status !== "playing") {
      return { output: render(), done: true };
    }

    const word = lower.startsWith("word ")
      ? trimmed.slice("word ".length).trim()
      : trimmed;
    if (!word) {
      return { output: "Provide a word.", done: false };
    }
    state = submitWord(state, word, Date.now(), dictionary);
    return { output: render(), done: state.status !== "playing" };
  }

  return { render, handleLine };
}

export function createFirewallRunner(
  level: PuzzleLevel,
  locale: Locale,
  palette: Palette,
): TuiRunner {
  const def = getFirewallLevelDefinition(level);
  const publicLevel = toPublicFirewallLevel(def);
  let state = createFirewallPlay(def, gameLimitMs("firewall-defense", level));
  const copy = TUI_COPY[locale];

  function render(): string {
    const p = palette;
    const lines: string[] = [];
    const remSims = remainingSimulations(state);
    lines.push(
      headerBar(
        copy.gameTitles.firewall,
        `[${level} · Budget ${remainingBudget(state)}/${publicLevel.budget} · Sims ${remSims ?? "inf"}]`,
        p,
      ),
    );
    lines.push(
      `Allowed towers: ${publicLevel.allowedTowers.join(", ")} | Slots: ${publicLevel.buildSlots.map((s) => s.id).join(", ")}`,
    );
    if (state.placedTowers.length === 0) {
      lines.push(`${p.fgMuted}Placed: none${p.reset}`);
    } else {
      lines.push(
        `Placed: ${state.placedTowers.map((t) => `${t.slotId}:${t.towerType}`).join(", ")} (spent ${spentBudget(state)})`,
      );
    }
    if (state.lastSimulation) {
      const sim = state.lastSimulation;
      lines.push(
        sim.coreSurvived
          ? `${p.emerald}Simulation: Core held (${sim.neutralizedCount}/${sim.totalPackets})${p.reset}`
          : `${p.coral}Simulation: Breached (${sim.leakedCount} leaked)${p.reset}`,
      );
    }
    if (state.notice) {
      lines.push(`${p.amber}Notice: ${state.notice}${p.reset}`);
    }
    if (state.status === "success") {
      lines.push(`${p.emerald}${p.bold}${copy.wonLabel}${p.reset}`);
    } else if (state.status === "fail") {
      lines.push(`${p.coral}${p.bold}${copy.lostLabel}${p.reset}`);
    } else {
      lines.push(
        `${p.fgMuted}${copy.commandsLabel}: place <slotId> <laser|slow|emp> | remove <slotId> | clear | run | board | quit${p.reset}`,
      );
    }
    return fitBlock(lines);
  }

  function handleLine(rawLine: string): TuiStepOutcome {
    const trimmed = rawLine.trim();
    if (!trimmed) return { output: "", done: false };
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "quit" || cmd === "q" || cmd === "exit") {
      return { output: copy.quitMessage, done: true };
    }
    if (cmd === "board" || cmd === "b") {
      return { output: render(), done: state.status !== "playing" };
    }
    if (state.status !== "playing") {
      return { output: render(), done: true };
    }

    const nowMs = Date.now();
    if (cmd === "clear") {
      state = clearTowers(state, nowMs);
      return { output: render(), done: false };
    }
    if (cmd === "run") {
      state = runSimulationAttempt(state, nowMs);
      return { output: render(), done: state.status !== "playing" };
    }
    if (cmd === "remove") {
      const slotId = parts[1];
      if (!slotId) {
        return { output: "Usage: remove <slotId>", done: false };
      }
      state = removeTower(state, slotId, nowMs);
      return { output: render(), done: false };
    }
    if (cmd === "place") {
      const slotId = parts[1];
      const tower = parts[2]?.toLowerCase();
      if (
        !slotId ||
        (tower !== "laser" && tower !== "slow" && tower !== "emp")
      ) {
        return {
          output: "Usage: place <slotId> <laser|slow|emp>",
          done: false,
        };
      }
      state = placeTower(state, slotId, tower as TowerType, nowMs);
      return { output: render(), done: false };
    }

    return { output: copy.invalidCommand, done: false };
  }

  return { render, handleLine };
}
