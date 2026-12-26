import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { engines, practice } from "../src/index.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PARITY_VECTORS_PATH = path.join(__dirname, "parity-vectors.json");

type ParityVector = {
  readonly dateIso: string;
  readonly mode: "standard" | "weekend-4x4" | "bluff";
  readonly locale: "it" | "en" | "fr" | "es";
  readonly seed: string;
  readonly issueCode: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly truthRule: "always-true" | "mole-lies";
  readonly totalMoles: number;
  readonly identitiesSha256: string;
  readonly callsignsSha256: string;
  readonly clueSpecsSha256: string;
  readonly initialRevealed: readonly number[];
  readonly openingFocusCell: number;
  readonly clueCount: number;
  readonly deductionWaveCount: number;
  readonly synergyStepCount: number;
  readonly allClueStatementsSha256: string;
  readonly initialPublicClues: readonly {
    readonly cellIndex: number;
    readonly callsign: string;
    readonly identity: "agent" | "mole";
    readonly kind: string;
    readonly shortText: string;
    readonly fullText: string;
    readonly scopeLabel: string;
    readonly scopeCells: readonly number[];
  }[];
};

function sha256Json(value: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

// ---------------------------------------------------------------------------
// 1. Core shared modules (types, levels, scoring, season)
// ---------------------------------------------------------------------------

test("core modules: localizedPath, weighted scoring, and deterministic Season 1 calendar", () => {
  assert.equal(engines.localizedPath("/quotidiano", "it"), "/quotidiano");
  assert.equal(engines.localizedPath("/quotidiano", "en"), "/en/quotidiano");
  assert.equal(engines.localizedPath("/en/manifesto", "fr"), "/fr/manifesto");
  assert.equal(engines.localizedAbsoluteUrl("/", "it"), "https://beat-ai.xyz");
  assert.equal(
    engines.localizedAbsoluteUrl("/classifica", "es"),
    "https://beat-ai.xyz/es/classifica",
  );

  assert.equal(engines.pointsForChallenge("sequence", "base"), 0);
  assert.equal(
    engines.pointsForChallenge("ai-reasoning-error", "intermediate"),
    5,
  );
  assert.equal(
    engines.pointsForChallenge("ai-reasoning-error", "advanced"),
    10,
  );
  assert.equal(engines.pointsForChallenge("firewall-defense", "advanced"), 8);
  assert.equal(engines.isCompetitiveLevel("base"), false);
  assert.equal(engines.isCompetitiveLevel("intermediate"), true);
  assert.equal(engines.gameLimitMs("sudoku", "advanced"), 15 * 60 * 1000);

  const sb = engines.weightedScoreboardFromGameRows([
    {
      type: "ai-reasoning-error",
      level: "advanced",
      attempt_count: 5,
      success_count: 3,
      fail_count: 1,
      abandoned_count: 1,
      success_rate: 0.6,
      average_duration_ms: 90_000,
    },
    {
      type: "sudoku",
      level: "base",
      attempt_count: 10,
      success_count: 10,
      fail_count: 0,
      abandoned_count: 0,
      success_rate: 1,
      average_duration_ms: 45_000,
    },
  ]);
  assert.equal(sb.humanPoints, 30);
  assert.equal(sb.aiPoints, 20);
  assert.equal(sb.humanWins, 3);
  assert.equal(sb.aiWins, 2);

  const pre = engines.getSeasonStatus(new Date("2026-12-26T12:00:00Z"));
  assert.equal(pre.phase, "preseason");
  assert.equal(pre.roundNumber, null);

  const launch = engines.getSeasonStatus(new Date("2027-01-01T12:00:00Z"));
  assert.equal(launch.phase, "season");
  assert.equal(launch.roundNumber, 1);
  assert.equal(launch.badgeCode, "ROUND 01");

  const week2 = engines.getSeasonStatus(new Date("2027-01-04T12:00:00Z"));
  assert.equal(week2.roundNumber, 2);
});

// ---------------------------------------------------------------------------
// 2. Engine 1: Daily Deduction (*La Talpa*) — 16 Golden Parity Vectors + 5 Laws
// ---------------------------------------------------------------------------

test("daily-deduction: matches all 16 canonical cross-repo parity vectors bit-for-bit", () => {
  const fileData = JSON.parse(fs.readFileSync(PARITY_VECTORS_PATH, "utf8")) as {
    schemaVersion: string;
    engine: string;
    vectors: ParityVector[];
  };
  assert.equal(fileData.schemaVersion, "1.0");
  assert.equal(fileData.vectors.length, 16);

  for (const vec of fileData.vectors) {
    const puzzle = engines.dailyDeduction.generateDailyPuzzle(
      vec.dateIso,
      vec.mode,
    );
    const verification = engines.dailyDeduction.verifyDailyPuzzle(puzzle);
    assert.equal(
      verification.valid,
      true,
      `Invalid puzzle for ${vec.dateIso}/${vec.mode}`,
    );

    assert.equal(puzzle.seedKey, vec.seed);
    assert.equal(puzzle.issueCode, vec.issueCode);
    assert.equal(puzzle.cols, vec.gridWidth);
    assert.equal(puzzle.rows, vec.gridHeight);
    assert.equal(puzzle.truthRule, vec.truthRule);
    assert.equal(
      puzzle.identities.filter((id) => id === "mole").length,
      vec.totalMoles,
    );
    assert.equal(sha256Json(puzzle.identities), vec.identitiesSha256);
    assert.equal(sha256Json(puzzle.callsigns), vec.callsignsSha256);
    assert.equal(sha256Json(puzzle.clues), vec.clueSpecsSha256);
    assert.deepEqual([...puzzle.initialRevealed], [...vec.initialRevealed]);
    assert.equal(puzzle.openingFocusCell, vec.openingFocusCell);
    assert.equal(puzzle.clues.length, vec.clueCount);
    assert.equal(puzzle.deductionWaves.length, vec.deductionWaveCount);
    assert.equal(puzzle.synergyStepCount, vec.synergyStepCount);

    const formatted = puzzle.clues.map((clue) =>
      engines.dailyDeduction.formatClue(
        clue,
        puzzle.cols,
        puzzle.rows,
        vec.locale,
        puzzle.callsigns,
      ),
    );
    assert.equal(sha256Json(formatted), vec.allClueStatementsSha256);

    const publicClues = puzzle.initialRevealed.map((cellIndex) => ({
      cellIndex,
      callsign: puzzle.callsigns[cellIndex],
      identity: puzzle.identities[cellIndex],
      kind: puzzle.clues[cellIndex].kind,
      shortText: formatted[cellIndex].shortText,
      fullText: formatted[cellIndex].fullText,
      scopeLabel: formatted[cellIndex].scopeLabel,
      scopeCells: [...formatted[cellIndex].scopeCells],
    }));
    assert.deepEqual(publicClues, vec.initialPublicClues);
  }
});

test("daily-deduction: enforces 5 Inviolable Laws, Weekend multi-card hints, share card & cellIndex guards", () => {
  const satPuzzle = engines.dailyDeduction.generateDailyPuzzle(
    "2026-12-26",
    "weekend-4x4",
  );
  let state = engines.dailyDeduction.createDailyPlayState(satPuzzle);
  assert.equal(state.livesRemaining, 3);
  assert.equal(state.status, "playing");

  // Regression D1: NaN, float, negative, and OOB cellIndex values MUST be pure no-ops
  const badIndices = [
    Number.NaN,
    1.5,
    -1,
    satPuzzle.cols * satPuzzle.rows,
    999,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (const bad of badIndices) {
    assert.equal(engines.dailyDeduction.selectCell(state, bad), state);
    assert.equal(engines.dailyDeduction.toggleClueDimmed(state, bad), state);
    const noted = engines.dailyDeduction.setCellNote(state, bad, "maybe-agent");
    assert.equal(noted, state);
    assert.equal(noted.notes.length, state.totalCells);
    assert.equal(
      Object.keys(noted.notes).length,
      state.totalCells,
      `Non-index property polluted notes for cellIndex=${String(bad)}`,
    );
    const classified = engines.dailyDeduction.submitClassification(
      state,
      satPuzzle,
      bad,
      "agent",
    );
    assert.equal(classified, state);
    assert.equal(classified.livesRemaining, 3);
    assert.equal(classified.mistakes, 0);
  }

  // Law #1: unforced guess consumes a real life and leaks ZERO identity
  const snapshot = engines.dailyDeduction.toPublicBoardSnapshot(
    satPuzzle,
    state.revealed,
  );
  practice.assertZeroLeakPublicPayload(snapshot, "PublicBoardSnapshot");
  const analysis = engines.dailyDeduction.analyzePublicBoard(snapshot);
  const unforcedCell = Array.from(
    { length: satPuzzle.cols * satPuzzle.rows },
    (_, i) => i,
  ).find((idx) => !state.revealed[idx] && analysis.forcedByCell[idx] === null);
  assert.notEqual(unforcedCell, undefined);

  const afterUnforced = engines.dailyDeduction.submitClassification(
    state,
    satPuzzle,
    unforcedCell!,
    "agent",
  );
  assert.equal(afterUnforced.lastFeedback?.kind, "insufficient-evidence");
  assert.equal(afterUnforced.lastFeedback?.revealedIdentity, undefined);
  assert.equal(afterUnforced.livesRemaining, 2);
  assert.equal(afterUnforced.mistakes, 1);
  assert.equal(afterUnforced.revealed[unforcedCell!], false);

  // Play to completion using deterministic hints, verifying multi-card Weekend hint
  let sawMultiCardHint = false;
  while (state.status === "playing") {
    const hintedState = engines.dailyDeduction.requestClueHint(
      state,
      satPuzzle,
    );
    assert.ok(
      hintedState.hintClueCells.length >= 1,
      "Hint must exist while playing",
    );
    if (hintedState.hintClueCells.length >= 2) {
      sawMultiCardHint = true;
    }
    const hint = engines.dailyDeduction.findHintMove(
      engines.dailyDeduction.toPublicBoardSnapshot(
        satPuzzle,
        hintedState.revealed,
      ),
    );
    assert.ok(hint && hint.targetCells.length >= 1);
    const target = hint.targetCells[0];
    const nextState = engines.dailyDeduction.submitClassification(
      hintedState,
      satPuzzle,
      target,
      satPuzzle.identities[target],
    );
    assert.ok(
      nextState.lastFeedback?.kind === "revealed" ||
        nextState.lastFeedback?.kind === "won",
    );
    state = nextState;
  }
  assert.equal(state.status, "won");
  assert.equal(sawMultiCardHint, true);

  // Share card round-trip across all 4 locales
  for (const locale of engines.SUPPORTED_LOCALES) {
    const payload = engines.dailyDeduction.createDailySharePayload(
      satPuzzle,
      state,
      "2:14",
      locale,
    );
    const shareUrl = engines.dailyDeduction.buildDailyShareUrl(payload);
    const parsedUrl = new URL(shareUrl);
    const reparsed = engines.dailyDeduction.parseDailyShareSearchParams(
      (...keys) => {
        for (const k of keys) {
          const val = parsedUrl.searchParams.get(k);
          if (val !== null) return val;
        }
        return undefined;
      },
      locale,
    );
    assert.ok(reparsed);
    assert.equal(reparsed.issueCode, payload.issueCode);
    assert.equal(reparsed.mode, "weekend-4x4");
    assert.equal(reparsed.outcome, "win");
    assert.equal(reparsed.gridPattern, payload.gridPattern);
    const caption = engines.dailyDeduction.buildDailyShareCaption(payload);
    assert.ok(caption.includes(payload.issueCode));
  }
});

// ---------------------------------------------------------------------------
// 3. Engine 2: Circuit Path
// ---------------------------------------------------------------------------

test("circuit-path: generates unique Hamiltonian levels, strips solution path, and completes play", () => {
  const generated = engines.circuitPath.generateCircuitLevel(20261226, "base");
  assert.equal(engines.circuitPath.countHamiltonianPaths(generated, 2), 1);

  const round = engines.circuitPath.circuitRound("base");
  assert.equal("path" in round, false);
  practice.assertZeroLeakPublicPayload(round, "circuitRound(base)");

  let play = engines.circuitPath.createCircuitPlay(generated);
  for (let i = 1; i < generated.path.length; i += 1) {
    play = engines.circuitPath.stepToCell(
      play,
      generated.path[i].row,
      generated.path[i].col,
      1_000 + i * 50,
    );
  }
  assert.equal(play.status, "success");
  const attempt = engines.circuitPath.playAttempt(play);
  assert.ok(attempt);
  assert.equal(attempt.outcome, "success");
});

// ---------------------------------------------------------------------------
// 4. Engine 3: Sudoku 9x9
// ---------------------------------------------------------------------------

test("sudoku: generates unique graded puzzles, strips solution, validates limitMs, and completes play", () => {
  const puzzle = engines.sudoku.generateSudoku({
    level: "base",
    seed: 20261226,
  });
  assert.equal(engines.sudoku.countSudokuSolutions(puzzle.givens, 2), 1);
  const grade = engines.sudoku.gradeSudoku(puzzle.givens);
  assert.equal(grade.solved, true);
  const formal = engines.sudoku.validateFormalPuzzle(puzzle, puzzle.solution);
  assert.equal(formal.track === "solver" && formal.ok, true);

  const publicSpec = engines.sudoku.toPublicSudokuSpec(puzzle);
  assert.equal("solution" in publicSpec, false);
  practice.assertZeroLeakPublicPayload(publicSpec, "toPublicSudokuSpec");

  // Regression D4: createPlay rejects invalid limitMs
  for (const badLimit of [0, -1_000, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => engines.sudoku.createPlay(puzzle.givens, badLimit),
      /limitMs must be positive/,
    );
  }

  let play = engines.sudoku.createPlay(puzzle.givens);
  for (let r = 0; r < 9; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (puzzle.givens[r][c] === 0) {
        play = engines.sudoku.enterDigit(
          play,
          r,
          c,
          puzzle.solution[r][c],
          2_000,
        );
      }
    }
  }
  play = engines.sudoku.submit(play, 5_000);
  assert.equal(play.status, "success");
});

// ---------------------------------------------------------------------------
// 5. Engine 4: Word Grid (4 locales)
// ---------------------------------------------------------------------------

test("word-grid: generates valid weekly grids across IT/EN/FR/ES, projects via toPublicWordGridSpec, and validates words", () => {
  for (const locale of engines.SUPPORTED_LOCALES) {
    const generated = engines.wordGrid.generateWeeklyWordGrid(
      locale,
      "base",
      20261226,
    );
    // Raw generated grid contains words/citedWords/insight (detected by zero-leak)
    assert.equal(practice.hasLeakedSecretFields(generated), true);

    // Regression D3: strict-whitelist toPublicWordGridSpec strips all spoilers & deep-copies grid
    const publicSpec = engines.wordGrid.toPublicWordGridSpec(generated);
    assert.deepEqual(Object.keys(publicSpec).sort(), [
      "grid",
      "level",
      "locale",
      "minWordLength",
      "seed",
      "targetCount",
    ]);
    assert.equal("words" in publicSpec, false);
    assert.equal("citedWords" in publicSpec, false);
    assert.equal("insight" in publicSpec, false);
    practice.assertZeroLeakPublicPayload(
      publicSpec,
      `toPublicWordGridSpec(${locale})`,
    );
    assert.notEqual(publicSpec.grid, generated.grid);
    assert.notEqual(publicSpec.grid[0], generated.grid[0]);

    const dict = engines.wordGrid.getWordGridDictionary(locale);
    const foundWords = engines.wordGrid.findAllBoardWords(
      publicSpec.grid,
      dict,
      publicSpec.minWordLength,
    );
    assert.ok(
      foundWords.length >= publicSpec.targetCount,
      `Expected >= ${publicSpec.targetCount} words for ${locale}, got ${foundWords.length}`,
    );

    const firstWord = foundWords[0];
    const pathCells = engines.wordGrid.findWordPath(publicSpec.grid, firstWord);
    assert.ok(pathCells && pathCells.length === firstWord.length);

    let play = engines.wordGrid.createWordGridPlay(
      publicSpec.grid,
      publicSpec.targetCount,
      engines.DEMO_LIMIT_MS,
      publicSpec.minWordLength,
    );
    play = engines.wordGrid.submitWord(play, firstWord, 1_500, dict);
    assert.equal(play.foundWords.includes(firstWord), true);
    const dup = engines.wordGrid.submitWord(play, firstWord, 1_600, dict);
    assert.equal(dup.notice, "already-found");
  }
});

// ---------------------------------------------------------------------------
// 6. Engine 5: Firewall Defense
// ---------------------------------------------------------------------------

test("firewall-defense: hides referencePlacement, validates limitMs, simulates reference victory, and generates balanced levels", () => {
  const def = engines.firewallDefense.getFirewallLevelDefinition("base");
  const pub = engines.firewallDefense.toPublicFirewallLevel(def);
  assert.equal("referencePlacement" in pub, false);
  practice.assertZeroLeakPublicPayload(pub, "toPublicFirewallLevel(base)");

  // Regression D4: createFirewallPlay rejects invalid limitMs
  for (const badLimit of [0, -1_000, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => engines.firewallDefense.createFirewallPlay(pub, badLimit),
      /limitMs must be positive/,
    );
  }

  const sim = engines.firewallDefense.simulateDefense(
    pub,
    def.referencePlacement,
    { recordFrames: false },
  );
  assert.equal(sim.coreSurvived, true);
  assert.equal(sim.leakedCount, 0);

  let play = engines.firewallDefense.createFirewallPlay(pub);
  for (const placed of def.referencePlacement) {
    play = engines.firewallDefense.placeTower(
      play,
      placed.slotId,
      placed.towerType,
      1_500,
    );
  }
  play = engines.firewallDefense.runSimulationAttempt(play, 2_000, {
    recordFrames: false,
  });
  assert.equal(play.status, "success");

  const generated = engines.firewallDefense.generateWeeklyFirewallLevel(
    "base",
    20261226,
  );
  const check = engines.firewallDefense.validateFirewallDefinition(generated);
  assert.equal(check.ok, true);
  const balance = engines.firewallDefense.analyzeFirewallBalance(generated);
  assert.ok(balance.winningPlacements >= 1);
});

// ---------------------------------------------------------------------------
// 7. Engine 6: Trial (*Processo*) — 3 Cases × 4 Locales + Strict Anti-Spoiler & Codec
// ---------------------------------------------------------------------------

test("trial: all 3 cases × 4 locales pass strict 7-field anti-spoiler and hardened duel codec", () => {
  const FORBIDDEN_TRIAL_KEYS = [
    "answer",
    "isLie",
    "verdictLine",
    "trapTag",
    "note",
    "sourceTitle",
    "sourceUrl",
  ] as const;

  for (const locale of engines.SUPPORTED_LOCALES) {
    const cases = engines.trial.listTrialCases(locale);
    assert.equal(cases.length, 3);
    for (const trialCase of cases) {
      const summary = engines.trial.toPublicTrialCase(trialCase);
      assert.equal("rounds" in summary, false);
      assert.equal(summary.totalSteps, 5);
      practice.assertZeroLeakPublicPayload(
        summary,
        `toPublicTrialCase(${trialCase.id})`,
      );

      const choices: engines.trial.TrialChoiceId[] = [];
      let total = 0;
      let streak = 0;
      for (const round of trialCase.rounds) {
        const publicStep = engines.trial.toPublicTrialStep(round);
        for (const key of FORBIDDEN_TRIAL_KEYS) {
          assert.equal(
            key in publicStep,
            false,
            `Leaked key "${key}" in PublicTrialStep ${round.id}`,
          );
        }
        if (publicStep.kind === "inspect") {
          for (const line of publicStep.lines) {
            for (const key of FORBIDDEN_TRIAL_KEYS) {
              assert.equal(
                key in line,
                false,
                `Leaked key "${key}" in inspect line ${line.id}`,
              );
            }
          }
        }
        practice.assertZeroLeakPublicPayload(
          publicStep,
          `toPublicTrialStep(${round.id})`,
        );

        const correctId = engines.trial.getCorrectChoiceId(round);
        choices.push(correctId);
        const evalRes = engines.trial.evaluateTrialStep(
          round,
          correctId,
          total,
          streak,
          2,
        );
        assert.equal(evalRes.correct, true);
        total = evalRes.totalAfter;
        streak = evalRes.streakAfter;

        const reveal = engines.trial.revealTrialStep(round);
        assert.equal(reveal.correctId, correctId);
        assert.ok(reveal.verdictLine.length > 0);
      }

      const encoded = engines.trial.encodeDuelPayload({
        caseId: trialCase.id,
        choices,
        wager: 2,
        elapsedSec: 42,
        alias: "Ada",
      });
      const decoded = engines.trial.decodeDuelPayload(encoded, locale);
      assert.ok(decoded);
      assert.equal(decoded.hits, 5);
      assert.equal(decoded.alias, "Ada");
    }
  }

  // Regression D2: strict decimal grammar rejects empty, whitespace, hex, sci, and signed tokens
  const malformedPayloads = [
    "v2.041.FRR2F.1..Ada",
    "v2.041.FRR2F.1. .Ada",
    "v2.041.FRR2F.0x1.30.Ada",
    "v2.041.FRR2F. 1 .30.Ada",
    "v2.041.FRR2F.1.0x10.Ada",
    "v2.041.FRR2F.1.1e2.Ada",
    "v2.041.FRR2F.1.-0.Ada",
    "v2.041.FRR2F.1.+10.Ada",
    "v2.041.FRR2F.1.3601.Ada",
  ];
  for (const bad of malformedPayloads) {
    assert.equal(
      engines.trial.decodeDuelPayload(bad, "it"),
      null,
      `Expected null for malformed duel payload: ${bad}`,
    );
  }
});
