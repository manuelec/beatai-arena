import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { bridge, engines, practice } from "../src/index.ts";
import { PRACTICE_CONNECTIONS } from "../src/practice/connections.ts";
import { PRACTICE_REASONING } from "../src/practice/reasoning.ts";
import { PRACTICE_SEQUENCES } from "../src/practice/sequences.ts";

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

test("daily-deduction: enforces 5 Inviolable Laws, Weekend multi-card hints, and share card", () => {
  const satPuzzle = engines.dailyDeduction.generateDailyPuzzle(
    "2026-12-26",
    "weekend-4x4",
  );
  let state = engines.dailyDeduction.createDailyPlayState(satPuzzle);
  assert.equal(state.livesRemaining, 3);
  assert.equal(state.status, "playing");

  // Law #1: unforced guess consumes a real life and leaks ZERO identity
  const snapshot = engines.dailyDeduction.toPublicBoardSnapshot(
    satPuzzle,
    state.revealed,
  );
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

test("sudoku: generates unique graded puzzles, strips solution via toPublicSudokuSpec, and completes play", () => {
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

test("word-grid: generates valid weekly grids across IT/EN/FR/ES and validates words", () => {
  for (const locale of engines.SUPPORTED_LOCALES) {
    const generated = engines.wordGrid.generateWeeklyWordGrid(
      locale,
      "base",
      20261226,
    );
    const dict = engines.wordGrid.getWordGridDictionary(locale);
    const foundWords = engines.wordGrid.findAllBoardWords(
      generated.grid,
      dict,
      generated.minWordLength,
    );
    assert.ok(
      foundWords.length >= generated.targetCount,
      `Expected >= ${generated.targetCount} words for ${locale}, got ${foundWords.length}`,
    );

    const firstWord = foundWords[0];
    const pathCells = engines.wordGrid.findWordPath(generated.grid, firstWord);
    assert.ok(pathCells && pathCells.length === firstWord.length);

    let play = engines.wordGrid.createWordGridPlay(
      generated.grid,
      generated.targetCount,
      engines.DEMO_LIMIT_MS,
      generated.minWordLength,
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

test("firewall-defense: hides referencePlacement, simulates reference victory, and generates balanced levels", () => {
  const def = engines.firewallDefense.getFirewallLevelDefinition("base");
  const pub = engines.firewallDefense.toPublicFirewallLevel(def);
  assert.equal("referencePlacement" in pub, false);
  practice.assertZeroLeakPublicPayload(pub, "toPublicFirewallLevel(base)");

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
// 7. Engine 6: Trial (*Processo*) — 3 Cases × 4 Locales + Strict 7-Field Anti-Spoiler
// ---------------------------------------------------------------------------

test("trial: all 3 cases × 4 locales pass duel codec and strict 7-field anti-spoiler projection", () => {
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
});

// ---------------------------------------------------------------------------
// 8. MIT Offline Practice Packs — 96 Puzzles, Feasibility, 0% Overlap, Zero-Leak
// ---------------------------------------------------------------------------

test("practice packs: 96 distinct puzzles pass feasibility, spread, zero-leak, and 0% BeatAI overlap", () => {
  assert.equal(PRACTICE_SEQUENCES.length, 36);
  assert.equal(PRACTICE_CONNECTIONS.length, 36);
  assert.equal(PRACTICE_REASONING.length, 24);
  assert.equal(practice.listPublicPracticeRounds().length, 96);

  // Check unique IDs
  const allIds = new Set(
    practice.listPublicPracticeRounds().map((r) => r.puzzleId),
  );
  assert.equal(allIds.size, 96);

  // BeatAI excluded sequence signatures (normalized item lists)
  const EXCLUDED_SEQ_SIGNATURES = new Set([
    "3,6,5,10,9,18,?",
    "1,3,8,19,42,?",
    "10,13,18,26,38,55,?",
    "3,6,11,18,27,?",
    "2,5,12,27,58,?",
    "7,10,15,23,35,55,?",
    "1,2,3,5,?",
    "4,9,19,39,?",
  ]);

  for (const seq of PRACTICE_SEQUENCES) {
    const check = practice.validatePracticeSequence(seq);
    assert.equal(
      check.ok,
      true,
      `${seq.puzzleId}: ${check.ok ? "" : check.reason}`,
    );
    assert.equal(
      EXCLUDED_SEQ_SIGNATURES.has(seq.items.join(",")),
      false,
      `Sequence overlaps BeatAI static puzzle: ${seq.puzzleId}`,
    );
    const pub = practice.toPublicPracticeSequence(seq);
    practice.assertZeroLeakPublicPayload(pub, seq.puzzleId);
    assert.equal("answer" in pub, false);
    assert.equal("insight" in pub, false);
  }

  // BeatAI excluded Connections word quartets (52 groups, sorted uppercase)
  const EXCLUDED_CONNECTIONS_QUARTETS = new Set(
    [
      ["MELA", "PERA", "FICO", "LIMONE"],
      ["ROSSO", "VERDE", "ROSA", "VIOLA"],
      ["MARGHERITA", "TULIPANO", "GIGLIO", "ORCHIDEA"],
      ["CANE", "GATTO", "CAVALLO", "CONIGLIO"],
      ["COLLO", "TASTO", "CORDA", "CASSA"],
      ["PONTE", "PRORA", "POPPA", "CHIGLIA"],
      ["PENNE", "FARFALLE", "FUSILLI", "CONCHIGLIE"],
      ["ALA", "BECCO", "CODA", "PIUMA"],
      ["MANO", "PIEDE", "TESTA", "BRACCIO"],
      ["VIOLINO", "TROMBA", "DIRETTORE", "ARCO"],
      ["PENNE", "FUSILLI", "SPAGHETTI", "LASAGNE"],
      ["RE", "REGINA", "ALFIERE", "TORRE"],
      ["AMOR", "MORA", "ARMO", "ORMA"],
      ["TRENO", "DUELLO", "DIGIUNO", "BOTTONE"],
      ["LUNA", "NOTTE", "MANICA", "STAGIONE"],
      ["PESCA", "BANCA", "COLPA", "FOGLIA"],
      ["SUN", "MOON", "MARS", "VENUS"],
      ["ORANGE", "YELLOW", "GREEN", "BLUE"],
      ["COFFEE", "TEA", "MILK", "JUICE"],
      ["VIOLIN", "PIANO", "GUITAR", "FLUTE"],
      ["ROOK", "BISHOP", "KNIGHT", "PAWN"],
      ["BRIDGE", "BOW", "SCROLL", "PEG"],
      ["KEY", "DASH", "CLIP", "SPRING"],
      ["MATE", "LIST", "POINT", "OUT"],
      ["JACK", "BOX", "BELT", "SHEEP"],
      ["COMB", "SAW", "ZIPPER", "GEAR"],
      ["LEVEL", "CIVIC", "KAYAK", "RADAR"],
      ["SEA", "TEA", "QUEUE", "WHY"],
      ["SOLEIL", "LUNE", "MARS", "VÉNUS"],
      ["ORANGE", "JAUNE", "VERT", "BLEU"],
      ["CAFÉ", "THÉ", "LAIT", "JUS"],
      ["VIOLON", "PIANO", "GUITARE", "FLÛTE"],
      ["ROI", "DAME", "FOU", "TOUR"],
      ["ARCHET", "CHEF", "CUIVRE", "PUPITRE"],
      ["FOUDRE", "GRÂCE", "MAÎTRE", "TÊTE"],
      ["PIQUE", "CŒUR", "CARREAU", "TRÈFLE"],
      ["BLANCHE", "BLEUE", "POSTALE", "VITALE"],
      ["KAYAK", "RADAR", "ROTOR", "ÉTÉ"],
      ["GRUE", "PUCE", "SOURIS", "TAUPE"],
      ["DOMINO", "RÉSEAU", "MIROIR", "FAÇADE"],
      ["SOL", "LUNA", "MARTE", "VENUS"],
      ["NARANJA", "AMARILLO", "VERDE", "AZUL"],
      ["CAFÉ", "TÉ", "LECHE", "ZUMO"],
      ["VIOLÍN", "PIANO", "GUITARRA", "FLAUTA"],
      ["REY", "DAMA", "ALFIL", "TORRE"],
      ["ARCO", "BATUTA", "VIOLÍN", "TROMPA"],
      ["ESTADO", "SUERTE", "CALOR", "VISTA"],
      ["OROS", "COPAS", "ESPADAS", "BASTOS"],
      ["RATÓN", "NUBE", "VENTANA", "GALLETA"],
      ["RADAR", "SALAS", "SOMOS", "RECONOCER"],
      ["PEINE", "SIERRA", "CREMALLERA", "ENGRANAJE"],
      ["DOMINÓ", "REMATE", "MIRADA", "FACHADA"],
    ].map((q) => [...q].sort().join("|")),
  );

  for (const board of PRACTICE_CONNECTIONS) {
    const check = practice.validateConnectionsDefinition(board);
    assert.equal(
      check.ok,
      true,
      `${board.puzzleId}: ${check.ok ? "" : check.reason}`,
    );
    const pub = practice.toPublicPracticeConnections(board);
    assert.equal(pub.words.length, 16);
    assert.equal(
      practice.checkConnectionsSpread(pub.words, board.groups),
      true,
      `Spread violation on ${board.puzzleId}`,
    );
    assert.equal(pub.maxMistakes, board.level === "advanced" ? 3 : 4);
    for (const g of board.groups) {
      const sig = [...g.words]
        .map((w) => w.trim().toUpperCase())
        .sort()
        .join("|");
      assert.equal(
        EXCLUDED_CONNECTIONS_QUARTETS.has(sig),
        false,
        `Connections quartet overlaps BeatAI: ${board.puzzleId} (${g.category})`,
      );
    }
    practice.assertZeroLeakPublicPayload(pub, board.puzzleId);
    assert.equal("groups" in pub, false);
    assert.equal("insight" in pub, false);
  }

  // Reasoning feasibility, zero step-number leaks, and 0% BeatAI archetype overlap
  const EXCLUDED_REASONING_RE =
    /convoglio notturno|tunnel|galleria|giacca|flash discount|remise éclair|descuento relámpago|velocità media del corriere|courier's average speed|vitesse moyenne du coursier|velocidad media del mensajero/i;

  for (const dossier of PRACTICE_REASONING) {
    const check = practice.validateReasoningDefinition(dossier);
    assert.equal(
      check.ok,
      true,
      `${dossier.puzzleId}: ${check.ok ? "" : check.reason}`,
    );
    assert.equal(
      EXCLUDED_REASONING_RE.test(`${dossier.title} ${dossier.scenario}`),
      false,
      `Reasoning overlaps BeatAI archetype: ${dossier.puzzleId}`,
    );
    const pub = practice.toPublicPracticeReasoning(dossier);
    practice.assertZeroLeakPublicPayload(pub, dossier.puzzleId);
    assert.equal("flawedStepIndex" in pub, false);
    assert.equal("correctTrapChoice" in pub, false);
    assert.equal("insight" in pub, false);
  }
});

test("practice verification: exact Sequence, Connections, Reasoning & zero-leak semantics", () => {
  // Sequence: NFKC, fullwidth digits, Unicode minus, whitespace, non-finite, overlength
  const seq = PRACTICE_SEQUENCES[0]; // it:base:1 -> 72
  const seqOk = practice.verifyPracticeAnswer({
    game: "sequence",
    puzzleId: seq.puzzleId,
    level: seq.level,
    locale: seq.locale,
    answer: "  ７２  ",
  });
  assert.deepEqual(seqOk, {
    ok: true,
    game: "sequence",
    correct: true,
    source: "practice",
  });

  const seqNonFinite = practice.verifyPracticeAnswer({
    game: "sequence",
    puzzleId: seq.puzzleId,
    level: seq.level,
    locale: seq.locale,
    answer: "1e309",
  });
  assert.deepEqual(seqNonFinite, {
    ok: true,
    game: "sequence",
    correct: false,
    source: "practice",
  });

  assert.equal(practice.normalizeUnicodeNumericForm("−１７"), "-17");
  assert.equal(practice.normalizeUnicodeNumericForm("١٧"), "17");

  const seqTooLong = practice.verifyPracticeAnswer({
    game: "sequence",
    puzzleId: seq.puzzleId,
    level: seq.level,
    locale: seq.locale,
    answer: "1".repeat(257),
  });
  assert.equal(seqTooLong.ok, false);

  // Connections: 4/4 match (1-indexed tier), 3/4 almost (null label/tier), duplicate words
  const board = PRACTICE_CONNECTIONS[0];
  const g2 = board.groups[1];
  const exact = practice.verifyPracticeAnswer({
    game: "connections",
    puzzleId: board.puzzleId,
    level: board.level,
    locale: board.locale,
    words: g2.words.map((w) => ` ${w.toLowerCase()} `),
  });
  assert.deepEqual(exact, {
    ok: true,
    game: "connections",
    matched: true,
    almost: false,
    groupLabel: g2.category,
    groupTier: 2,
    source: "practice",
  });

  const almost = practice.verifyPracticeAnswer({
    game: "connections",
    puzzleId: board.puzzleId,
    level: board.level,
    locale: board.locale,
    words: [g2.words[0], g2.words[1], g2.words[2], board.groups[0].words[0]],
  });
  assert.deepEqual(almost, {
    ok: true,
    game: "connections",
    matched: false,
    almost: true,
    groupLabel: null,
    groupTier: null,
    source: "practice",
  });

  const dupWords = practice.verifyPracticeAnswer({
    game: "connections",
    puzzleId: board.puzzleId,
    level: board.level,
    locale: board.locale,
    words: [g2.words[0], g2.words[0], g2.words[1], g2.words[2]],
  });
  assert.deepEqual(dupWords, {
    ok: true,
    game: "connections",
    matched: false,
    almost: false,
    groupLabel: null,
    groupTier: null,
    source: "practice",
  });

  // Reasoning: base rejected, right step wrong choice, wrong step, exact match
  assert.equal(
    practice.isPracticePuzzleId("practice:ai-reasoning-error:en:base:1"),
    false,
  );
  const baseRejected = practice.verifyPracticeAnswer({
    game: "ai-reasoning-error",
    level: "base",
    locale: "en",
    stepIndex: 2,
    choice: "anything",
  });
  assert.deepEqual(baseRejected, {
    ok: false,
    error: "Invalid reasoning level",
  });

  const dossier = PRACTICE_REASONING[0];
  const wrongChoice = dossier.trapChoices.find(
    (c) => c !== dossier.correctTrapChoice,
  )!;
  const rightStepWrongChoice = practice.verifyPracticeAnswer({
    game: "ai-reasoning-error",
    puzzleId: dossier.puzzleId,
    level: dossier.level,
    locale: dossier.locale,
    stepIndex: dossier.flawedStepIndex,
    choice: wrongChoice,
  });
  assert.deepEqual(rightStepWrongChoice, {
    ok: true,
    game: "ai-reasoning-error",
    correct: false,
    stepIsFlawed: true,
    source: "practice",
  });

  const wrongStep = practice.verifyPracticeAnswer({
    game: "ai-reasoning-error",
    puzzleId: dossier.puzzleId,
    level: dossier.level,
    locale: dossier.locale,
    stepIndex: 1,
    choice: dossier.correctTrapChoice,
  });
  assert.deepEqual(wrongStep, {
    ok: true,
    game: "ai-reasoning-error",
    correct: false,
    stepIsFlawed: false,
    source: "practice",
  });

  const exactReasoning = practice.verifyPracticeAnswer({
    game: "ai-reasoning-error",
    puzzleId: dossier.puzzleId,
    level: dossier.level,
    locale: dossier.locale,
    stepIndex: dossier.flawedStepIndex,
    choice: dossier.correctTrapChoice,
  });
  assert.deepEqual(exactReasoning, {
    ok: true,
    game: "ai-reasoning-error",
    correct: true,
    stepIsFlawed: true,
    source: "practice",
  });

  // Post-round explanation lookup
  const exp = practice.getPracticeExplanation(dossier.puzzleId);
  assert.ok(exp && exp.insight.length > 0);
  assert.equal(practice.getPracticeExplanation("not-a-practice-id"), null);

  // Zero-leak detector negative assertions
  assert.equal(
    practice.hasLeakedSecretFields({ ok: true, nested: { solution: 42 } }),
    true,
  );
  assert.equal(
    practice.hasLeakedSecretFields({
      game: "connections",
      words: [],
      groups: [],
    }),
    true,
  );
  assert.equal(
    practice.hasLeakedSecretFields({ kind: "swipe", sourceTitle: "Leak" }),
    true,
  );
  assert.throws(() =>
    practice.assertZeroLeakPublicPayload({ identities: ["mole"] }),
  );
});

// ---------------------------------------------------------------------------
// 9. HTTP Bridge (`src/bridge/client.ts`) — Mocked `fetchImpl`, Zero Real Network
// ---------------------------------------------------------------------------

test("bridge: fetchArenaCatalog handles live 200 (array & keyed), offline, errors, timeout & leak fallback", async () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");

  // Offline synthesis across all 4 locales passes zero-leak guard
  for (const locale of engines.SUPPORTED_LOCALES) {
    const offline = await bridge.fetchArenaCatalog({
      locale,
      offline: true,
      now: fixedNow,
    });
    assert.equal(offline.source, "offline");
    assert.equal(offline.fallbackReason, "offline-mode");
    assert.equal(offline.catalog.locale, locale);
    assert.equal(offline.catalog.weekly.length, 7);
    assert.equal(offline.catalog.trial.cases.length, 3);
    practice.assertZeroLeakPublicPayload(
      offline.catalog,
      `offlineCatalog(${locale})`,
    );
  }

  // Live 200 with array weekly
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);
  const livePayload = {
    ...synth,
    scoreboard: {
      ...synth.scoreboard,
      mode: "live",
      totals: {
        humanPoints: 120,
        aiPoints: 95,
        humanWins: 25,
        aiWins: 18,
        attempts: 43,
      },
    },
  };
  const liveRes = await bridge.fetchArenaCatalog({
    locale: "en",
    now: fixedNow,
    fetchImpl: async () =>
      new Response(JSON.stringify(livePayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });
  assert.equal(liveRes.source, "live");
  assert.equal(liveRes.catalog.scoreboard.totals.humanPoints, 120);

  // Live 200 with keyed-object weekly tolerance
  const keyedWeekly = Object.fromEntries(
    synth.weekly.map((item) => [item.game, item]),
  );
  const keyedRes = await bridge.fetchArenaCatalog({
    locale: "en",
    now: fixedNow,
    fetchImpl: async () =>
      new Response(JSON.stringify({ ...livePayload, weekly: keyedWeekly }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });
  assert.equal(keyedRes.source, "live");
  assert.equal(keyedRes.catalog.weekly.length, 7);

  // Leak detected in live 200 -> silent offline fallback
  const leakedRes = await bridge.fetchArenaCatalog({
    locale: "en",
    now: fixedNow,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          ...livePayload,
          weekly: [{ ...synth.weekly[0], solution: "LEAKED" }],
        }),
        { status: 200 },
      ),
  });
  assert.equal(leakedRes.source, "offline");
  assert.equal(leakedRes.fallbackReason, "leak-detected");

  // HTTP 500 -> silent offline fallback
  const httpErr = await bridge.fetchArenaCatalog({
    locale: "it",
    now: fixedNow,
    fetchImpl: async () => new Response("error", { status: 500 }),
  });
  assert.equal(httpErr.source, "offline");
  assert.equal(httpErr.fallbackReason, "http-error");

  // Malformed JSON -> silent offline fallback
  const badJson = await bridge.fetchArenaCatalog({
    locale: "it",
    now: fixedNow,
    fetchImpl: async () => new Response("{broken", { status: 200 }),
  });
  assert.equal(badJson.source, "offline");
  assert.equal(badJson.fallbackReason, "invalid-json");

  // Timeout abort -> silent offline fallback
  const timedOut = await bridge.fetchArenaCatalog({
    locale: "it",
    now: fixedNow,
    timeoutMs: 15,
    fetchImpl: async (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      }),
  });
  assert.equal(timedOut.source, "offline");
  assert.equal(timedOut.fallbackReason, "timeout");

  // Invalid base URL -> silent offline fallback
  const badUrl = await bridge.fetchArenaCatalog({
    locale: "it",
    baseUrl: "ftp://invalid.example",
    now: fixedNow,
  });
  assert.equal(badUrl.source, "offline");
  assert.equal(badUrl.fallbackReason, "invalid-base-url");
});

test("bridge: verifyArenaAnswer short-circuits practice, parses wrapped & flat live responses, propagates 400, and guards leaks", async () => {
  let networkCalls = 0;
  const countingFetch: typeof fetch = async () => {
    networkCalls += 1;
    throw new Error("Should not hit network for practice IDs");
  };

  // Practice ID short-circuits without calling fetchImpl
  const seq = PRACTICE_SEQUENCES[0];
  const localPractice = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: seq.answer,
    },
    { fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, 0);
  assert.deepEqual(localPractice, {
    ok: true,
    game: "sequence",
    correct: true,
    source: "practice",
  });

  // Live 200 wrapped envelope (`{ ok: true, game, result }`)
  const wrapped = await bridge.verifyArenaAnswer(
    {
      game: "connections",
      puzzleId: "00000000-0000-4000-8000-000000000001",
      level: "intermediate",
      locale: "en",
      words: ["A", "B", "C", "D"],
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            ok: true,
            game: "connections",
            result: {
              matched: true,
              almost: false,
              groupLabel: "Gems",
              groupTier: 2,
            },
          }),
          { status: 200 },
        ),
    },
  );
  assert.deepEqual(wrapped, {
    ok: true,
    game: "connections",
    matched: true,
    almost: false,
    groupLabel: "Gems",
    groupTier: 2,
    source: "live",
  });

  // Live 200 flat envelope (`{ ok: true, game, correct, stepIsFlawed }`)
  const flat = await bridge.verifyArenaAnswer(
    {
      game: "ai-reasoning-error",
      puzzleId: "00000000-0000-4000-8000-000000000002",
      level: "advanced",
      locale: "en",
      stepIndex: 3,
      choice: "Some reason",
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            ok: true,
            game: "ai-reasoning-error",
            correct: false,
            stepIsFlawed: true,
            source: "rpc",
          }),
          { status: 200 },
        ),
    },
  );
  assert.deepEqual(flat, {
    ok: true,
    game: "ai-reasoning-error",
    correct: false,
    stepIsFlawed: true,
    source: "live",
  });

  // HTTP 400 propagates validation error without masking
  const http400 = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000003",
      level: "intermediate",
      locale: "it",
      answer: "42",
    },
    {
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: "Bad request payload" }), {
          status: 400,
        }),
    },
  );
  assert.deepEqual(http400, { ok: false, error: "Bad request payload" });

  // Leak in HTTP 200 falls back cleanly (and strictRemoteId returns explicit error)
  const leakedFallback = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000004",
      level: "base",
      locale: "it",
      answer: seq.answer,
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            ok: true,
            game: "sequence",
            correct: true,
            solution: "72",
          }),
          { status: 200 },
        ),
    },
  );
  assert.equal(leakedFallback.ok, true);
  if (leakedFallback.ok) {
    assert.equal(leakedFallback.source, "practice");
  }

  const strictUnavailable = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000004",
      level: "base",
      locale: "it",
      answer: "72",
    },
    {
      strictRemoteId: true,
      fetchImpl: async () => new Response("down", { status: 503 }),
    },
  );
  assert.deepEqual(strictUnavailable, {
    ok: false,
    error: "Remote verification unavailable",
  });
});
