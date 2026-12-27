import readline from "node:readline";
import { defaultModeForDate } from "../engines/daily-deduction/generator.ts";
import type { DailyMode } from "../engines/daily-deduction/types.ts";
import { romeDateIsoFor } from "../engines/season.ts";
import {
  DEFAULT_LOCALE,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import { parseLocaleValue, validateDateIso } from "../sparring/daily-render.ts";
import { createPalette } from "./ansi.ts";
import { createDailyRunner } from "./daily-runner.ts";
import { TUI_COPY } from "./i18n.ts";
import {
  createConnectionsRunner,
  createReasoningRunner,
  createSequenceRunner,
} from "./practice-runner.ts";
import { createTrialRunner } from "./trial-runner.ts";
import type { TuiGame, TuiIo, TuiOptions, TuiRunner } from "./types.ts";
import {
  createCircuitRunner,
  createFirewallRunner,
  createSudokuRunner,
  createWordGridRunner,
} from "./weekly-runner.ts";

export type { TuiGame, TuiIo, TuiOptions, TuiRunner } from "./types.ts";

const PLAY_HELP_TEXT = `beatai-play — BeatAI Arena Dark-First Terminal TUI

Usage:
  beatai-play [options]
  beatai-arena play [options]

Options:
  --game <name>      daily | trial | sequence | connections | reasoning |
                     ai-reasoning-error | circuit | sudoku | word-grid | firewall
                     (default: daily)
  --level <tier>     base | intermediate | advanced (default: intermediate)
  --locale <lang>    it | en | fr | es (default: it)
  --date YYYY-MM-DD  Daily puzzle date in Europe/Rome (default: today)
  --mode <mode>      standard | weekend-4x4 | bluff (default: auto by date)
  --case <id>        Trial dossier ID (default: 041)
  --offline          Disable live bridge verification and use local packs only
  --stdin            Deterministic line-based non-TTY mode
  -h, --help         Show this help message
`;

const GAME_ALIASES: Readonly<Record<string, TuiGame>> = {
  daily: "daily",
  trial: "trial",
  sequence: "sequence",
  connections: "connections",
  reasoning: "reasoning",
  "ai-reasoning-error": "reasoning",
  circuit: "circuit",
  sudoku: "sudoku",
  "word-grid": "word-grid",
  firewall: "firewall",
};

const VALID_LEVELS = new Set<string>(["base", "intermediate", "advanced"]);
const VALID_MODES = new Set<string>(["standard", "weekend-4x4", "bluff"]);

function takeFlagValue(
  args: readonly string[],
  index: number,
  flagName: string,
): { readonly value: string; readonly nextIndex: number } {
  const arg = args[index];
  const eqIdx = arg.indexOf("=");
  if (eqIdx !== -1) {
    const val = arg.slice(eqIdx + 1);
    if (!val) throw new Error(`Missing value for ${flagName}`);
    return { value: val, nextIndex: index };
  }
  const next = args[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new Error(`Missing value for ${flagName}`);
  }
  return { value: next, nextIndex: index + 1 };
}

export function parsePlayArgs(argv: readonly string[]): TuiOptions {
  let game: TuiGame = "daily";
  let level: PuzzleLevel = "intermediate";
  let locale: Locale = DEFAULT_LOCALE;
  let dateIso = romeDateIsoFor(new Date());
  let explicitMode: DailyMode | null = null;
  let caseId: string | undefined;
  let offline = false;
  let stdinMode = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--offline") {
      offline = true;
    } else if (arg === "--stdin") {
      stdinMode = true;
    } else if (arg === "--game" || arg.startsWith("--game=")) {
      const res = takeFlagValue(argv, i, "--game");
      const mapped = GAME_ALIASES[res.value];
      if (!mapped) {
        throw new Error(
          `Unsupported game '${res.value}'. Expected: daily, trial, sequence, connections, reasoning, ai-reasoning-error, circuit, sudoku, word-grid, firewall.`,
        );
      }
      game = mapped;
      i = res.nextIndex;
    } else if (arg === "--level" || arg.startsWith("--level=")) {
      const res = takeFlagValue(argv, i, "--level");
      if (!VALID_LEVELS.has(res.value)) {
        throw new Error(
          `Unsupported level '${res.value}'. Expected: base, intermediate, advanced.`,
        );
      }
      level = res.value as PuzzleLevel;
      i = res.nextIndex;
    } else if (arg === "--locale" || arg.startsWith("--locale=")) {
      const res = takeFlagValue(argv, i, "--locale");
      const parsed = parseLocaleValue(res.value);
      if (!parsed) {
        throw new Error(
          `Unsupported locale '${res.value}'. Expected: it, en, fr, es.`,
        );
      }
      locale = parsed;
      i = res.nextIndex;
    } else if (arg === "--date" || arg.startsWith("--date=")) {
      const res = takeFlagValue(argv, i, "--date");
      const checked = validateDateIso(res.value);
      if (!checked) {
        throw new Error(
          `Invalid date '${res.value}'. Expected valid YYYY-MM-DD.`,
        );
      }
      dateIso = checked;
      i = res.nextIndex;
    } else if (arg === "--mode" || arg.startsWith("--mode=")) {
      const res = takeFlagValue(argv, i, "--mode");
      if (!VALID_MODES.has(res.value)) {
        throw new Error(
          `Unsupported mode '${res.value}'. Expected: standard, weekend-4x4, bluff.`,
        );
      }
      explicitMode = res.value as DailyMode;
      i = res.nextIndex;
    } else if (arg === "--case" || arg.startsWith("--case=")) {
      const res = takeFlagValue(argv, i, "--case");
      caseId = res.value;
      i = res.nextIndex;
    } else {
      throw new Error(`Unknown option '${arg}'. Run with --help for usage.`);
    }
  }

  if (game === "reasoning" && level === "base") {
    throw new Error(
      "Game 'reasoning' (ai-reasoning-error) is only available at 'intermediate' or 'advanced' level.",
    );
  }

  return {
    game,
    level,
    locale,
    dateIso,
    mode: explicitMode ?? defaultModeForDate(dateIso),
    caseId,
    offline,
    stdinMode,
    help,
  };
}

export function createRunnerForOptions(
  opts: TuiOptions,
  isTty: boolean,
  noColor: boolean,
): TuiRunner {
  const palette = createPalette({ isTty, noColor });
  switch (opts.game) {
    case "daily":
      return createDailyRunner(opts.dateIso, opts.mode, opts.locale, palette);
    case "trial":
      return createTrialRunner(opts.locale, opts.caseId, palette);
    case "sequence":
      return createSequenceRunner(
        opts.locale,
        opts.level,
        opts.offline,
        palette,
      );
    case "connections":
      return createConnectionsRunner(
        opts.locale,
        opts.level,
        opts.offline,
        palette,
      );
    case "reasoning":
      return createReasoningRunner(
        opts.locale,
        opts.level,
        opts.offline,
        palette,
      );
    case "circuit":
      return createCircuitRunner(opts.level, opts.locale, palette);
    case "sudoku":
      return createSudokuRunner(opts.level, opts.locale, palette);
    case "word-grid":
      return createWordGridRunner(opts.level, opts.locale, palette);
    case "firewall":
      return createFirewallRunner(opts.level, opts.locale, palette);
  }
}

export async function runPlayTui(
  argv: readonly string[],
  io: TuiIo = {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  },
): Promise<number> {
  let opts: TuiOptions;
  try {
    opts = parsePlayArgs(argv);
  } catch (err) {
    io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }

  if (opts.help) {
    io.stdout(PLAY_HELP_TEXT);
    return 0;
  }

  const stdinStream = io.stdin ?? process.stdin;
  const isTty =
    io.isTty ??
    Boolean(
      !opts.stdinMode &&
      process.stdout.isTTY &&
      (stdinStream as NodeJS.ReadStream).isTTY,
    );
  const noColor =
    io.noColor ??
    (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "");

  let runner: TuiRunner;
  try {
    runner = createRunnerForOptions(opts, isTty, noColor);
  } catch (err) {
    io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }

  io.stdout(`${runner.render()}\n`);

  const copy = TUI_COPY[opts.locale];
  const rl = readline.createInterface({
    input: stdinStream,
    terminal: false,
    crlfDelay: Infinity,
  });

  if (isTty) {
    io.stdout(`${copy.promptLabel} `);
  }

  for await (const line of rl) {
    const outcome = await runner.handleLine(line);
    if (outcome.output) {
      io.stdout(`${outcome.output}\n`);
    }
    if (outcome.done) {
      rl.close();
      break;
    }
    if (isTty) {
      io.stdout(`${copy.promptLabel} `);
    }
  }

  return 0;
}
