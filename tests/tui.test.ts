import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { generateDailyPuzzle } from "../src/engines/daily-deduction/generator.ts";
import {
  analyzePublicBoard,
  toPublicBoardSnapshot,
} from "../src/engines/daily-deduction/solver.ts";
import { verifySparringCommit } from "../src/sparring/session-token.ts";
import { stripAnsi } from "../src/tui/ansi.ts";
import { runPlayTui } from "../src/tui/index.ts";
import { runPlayTui as runPlayEntry } from "../src/play.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DIST_PLAY = path.join(REPO_ROOT, "dist", "play.mjs");

async function execTui(
  argv: readonly string[],
  lines: readonly string[],
): Promise<{
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}> {
  let stdout = "";
  let stderr = "";
  const stdin = Readable.from(lines.map((l) => `${l}\n`));
  const code = await runPlayTui(argv, {
    stdout: (t) => {
      stdout += t;
    },
    stderr: (t) => {
      stderr += t;
    },
    stdin,
    isTty: false,
    noColor: true,
  });
  return { code, stdout, stderr };
}

function assertAllLinesFit80(output: string, label: string): void {
  for (const line of output.split("\n")) {
    const plain = stripAnsi(line);
    if (plain.startsWith("bsc1.")) continue;
    assert.ok(
      plain.length <= 80,
      `${label}: line exceeded 80 cols (${plain.length}): ${line}`,
    );
  }
}

test("tui: --help exits 0 and invalid flags exit 1", async () => {
  const help = await execTui(["--help"], []);
  assert.equal(help.code, 0);
  assert.ok(help.stdout.includes("beatai-play"));
  assert.equal(typeof runPlayEntry, "function");

  for (const badArgs of [
    ["--game", "unknown-game"],
    ["--locale", "de"],
    ["--level", "impossible"],
    ["--mode", "turbo"],
    ["--date", "2026-02-30"],
    ["--game", "reasoning", "--level", "base"],
    ["--unknown-flag"],
  ]) {
    const res = await execTui(badArgs, []);
    assert.equal(res.code, 1, `Expected exit 1 for ${badArgs.join(" ")}`);
    assert.ok(res.stderr.length > 0);
  }
});

test("tui: daily game solves cleanly in --stdin mode, fits 80 cols, has zero leaks, and emits valid bsc1 token", async () => {
  const dateIso = "2026-12-26";
  const puzzle = generateDailyPuzzle(dateIso, "weekend-4x4");
  const totalCells = puzzle.cols * puzzle.rows;
  const revealed = new Array<boolean>(totalCells).fill(false);
  for (const idx of puzzle.initialRevealed) {
    revealed[idx] = true;
  }

  const moveLines: string[] = ["agent 999", "agent abc", "hint"];
  while (revealed.some((r) => !r)) {
    const analysis = analyzePublicBoard(
      toPublicBoardSnapshot(puzzle, revealed),
    );
    assert.ok(analysis.deducibleCells.length > 0, "Expected forced moves");
    for (const cellIdx of analysis.deducibleCells) {
      const id = analysis.forcedByCell[cellIdx];
      assert.ok(id !== null);
      revealed[cellIdx] = true;
      moveLines.push(`${id} ${cellIdx}`);
    }
  }

  const res = await execTui(
    ["--game", "daily", "--date", dateIso, "--locale", "en", "--stdin"],
    moveLines,
  );
  assert.equal(res.code, 0);
  assert.ok(res.stdout.includes("VICTORY"));
  assert.ok(res.stdout.includes("Invalid cell index"));
  assertAllLinesFit80(res.stdout, "daily");

  const tokenMatch = /bsc1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/.exec(res.stdout);
  assert.ok(tokenMatch, "Expected bsc1 sparring commit token on daily finish");
  const verified = verifySparringCommit(tokenMatch[0]);
  assert.equal(verified.ok, true);
  if (verified.ok) {
    assert.equal(verified.payload.d, dateIso);
    assert.equal(verified.payload.st, "won");
    assert.equal(verified.payload.loc, "en");
  }
});

test("tui: all 9 games render in --stdin mode across 4 locales within 80 cols and handle bad inputs safely", async () => {
  const games: readonly {
    readonly args: readonly string[];
    readonly inputs: readonly string[];
    readonly expectText: string;
  }[] = [
    {
      args: ["--game", "trial", "--locale", "it", "--stdin"],
      inputs: ["badchoice", "wager 9", "R", "quit"],
      expectText: "Il Processo",
    },
    {
      args: ["--game", "sequence", "--locale", "fr", "--offline", "--stdin"],
      inputs: ["board", "answer wrong-guess-xyz"],
      expectText: "Séquences",
    },
    {
      args: ["--game", "connections", "--locale", "es", "--offline", "--stdin"],
      inputs: ["guess onlytwo", "board", "quit"],
      expectText: "Conexiones",
    },
    {
      args: [
        "--game",
        "ai-reasoning-error",
        "--level",
        "intermediate",
        "--locale",
        "en",
        "--offline",
        "--stdin",
      ],
      inputs: ["step 999 1", "board", "quit"],
      expectText: "Catch the Bluff",
    },
    {
      args: [
        "--game",
        "circuit",
        "--level",
        "base",
        "--locale",
        "it",
        "--stdin",
      ],
      inputs: ["step 99 99", "up", "undo", "reset", "quit"],
      expectText: "Circuito Continuo",
    },
    {
      args: [
        "--game",
        "sudoku",
        "--level",
        "base",
        "--locale",
        "en",
        "--stdin",
      ],
      inputs: ["set 99 0 5", "set 0 0 1", "undo", "submit", "quit"],
      expectText: "Sudoku 9x9",
    },
    {
      args: [
        "--game",
        "word-grid",
        "--level",
        "base",
        "--locale",
        "fr",
        "--stdin",
      ],
      inputs: ["word zzz", "board", "quit"],
      expectText: "Mots Mêlés",
    },
    {
      args: [
        "--game",
        "firewall",
        "--level",
        "base",
        "--locale",
        "es",
        "--stdin",
      ],
      inputs: ["place s1 invalid", "clear", "run", "quit"],
      expectText: "Defensa Firewall",
    },
  ];

  for (const g of games) {
    const res = await execTui(g.args, g.inputs);
    assert.equal(res.code, 0, `Failed for ${g.args.join(" ")}: ${res.stderr}`);
    assert.ok(
      res.stdout.includes(g.expectText),
      `Missing '${g.expectText}' in ${g.args.join(" ")}`,
    );
    assert.ok(!res.stdout.includes("referencePlacement"));
    assert.ok(!res.stdout.includes("verdictLine"));
    assert.ok(
      !res.stdout.includes("?  |  ?"),
      `Duplicate '?' placeholder in ${g.args.join(" ")}`,
    );
    assertAllLinesFit80(res.stdout, g.args.join(" "));
  }
});

test("dist/play.mjs: executes standalone TUI binary cleanly", () => {
  const help = spawnSync(process.execPath, [DIST_PLAY, "--help"], {
    encoding: "utf8",
  });
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes("beatai-play"));

  const run = spawnSync(
    process.execPath,
    [
      DIST_PLAY,
      "--game",
      "daily",
      "--date",
      "2026-12-26",
      "--locale",
      "en",
      "--stdin",
    ],
    { input: "quit\n", encoding: "utf8" },
  );
  assert.equal(run.status, 0);
  assert.ok(run.stdout.includes("The Mole"));
  assertAllLinesFit80(run.stdout, "dist/play.mjs");
});
