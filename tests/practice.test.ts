import assert from "node:assert/strict";
import test from "node:test";

import { practice } from "../src/index.ts";
import { PRACTICE_CONNECTIONS } from "../src/practice/connections.ts";
import { PRACTICE_REASONING } from "../src/practice/reasoning.ts";
import { PRACTICE_SEQUENCES } from "../src/practice/sequences.ts";

// ---------------------------------------------------------------------------
// 1. All 96 MIT Offline Practice Puzzles: Feasibility, Spread, Zero-Leak, 0% Overlap
// ---------------------------------------------------------------------------

test("practice packs: 96 distinct puzzles pass feasibility, spread, zero-leak, and 0% BeatAI overlap", () => {
  assert.equal(PRACTICE_SEQUENCES.length, 36);
  assert.equal(PRACTICE_CONNECTIONS.length, 36);
  assert.equal(PRACTICE_REASONING.length, 24);
  assert.equal(practice.listPublicPracticeRounds().length, 96);

  const allIds = new Set(
    practice.listPublicPracticeRounds().map((r) => r.puzzleId),
  );
  assert.equal(allIds.size, 96);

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

// ---------------------------------------------------------------------------
// 2. Reasoning Answer-Slot Balance, Length Balance & Premise Coherence
// ---------------------------------------------------------------------------

test("practice reasoning: balanced choice slots (6 each across 0..3), balanced lengths & stated unit costs", () => {
  const slotCounts = [0, 0, 0, 0];
  let strictlyLongestCount = 0;

  for (const dossier of PRACTICE_REASONING) {
    const pub = practice.toPublicPracticeReasoning(dossier);
    const idx = pub.trapChoices.indexOf(dossier.correctTrapChoice);
    assert.ok(
      idx >= 0 && idx <= 3,
      `Missing correct choice in ${dossier.puzzleId}`,
    );
    slotCounts[idx] += 1;

    const correctLen = dossier.correctTrapChoice.length;
    const distractorLens = pub.trapChoices
      .filter((_, i) => i !== idx)
      .map((choice) => choice.length);
    const avgDistractorLen =
      distractorLens.reduce((sum, n) => sum + n, 0) / distractorLens.length;
    const ratio = correctLen / avgDistractorLen;

    assert.ok(
      ratio >= 0.8 && ratio <= 1.25,
      `${dossier.puzzleId} length ratio ${ratio.toFixed(2)} outside [0.80..1.25]`,
    );
    if (correctLen > Math.max(...distractorLens)) {
      strictlyLongestCount += 1;
    }
  }

  assert.deepEqual(slotCounts, [6, 6, 6, 6]);
  assert.ok(
    strictlyLongestCount <= 8,
    `Correct choice is longest too often (${strictlyLongestCount}/24)`,
  );

  // Premise coherence: unit costs explicitly stated in scenario
  const enLamp = PRACTICE_REASONING.find(
    (d) => d.puzzleId === "practice:ai-reasoning-error:en:intermediate:2",
  )!;
  assert.ok(enLamp.scenario.includes("$1,200"));

  const esPosts = PRACTICE_REASONING.find(
    (d) => d.puzzleId === "practice:ai-reasoning-error:es:intermediate:2",
  )!;
  assert.ok(esPosts.scenario.includes("18 €"));
});

// ---------------------------------------------------------------------------
// 3. Verification Semantics, Unicode Firewall & Whitespace-Padded puzzleId Fixes
// ---------------------------------------------------------------------------

test("practice verification: Sequence, Connections, Reasoning, Khmer digits, Unicode étape, ? parity & padded puzzleId", () => {
  // Sequence: NFKC, fullwidth, Arabic-Indic, Khmer digits (0x17e0), Unicode minus, non-finite, overlength
  const seq = PRACTICE_SEQUENCES[0]; // it:base:1 -> 72
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: "  ７２  ",
    }),
    { ok: true, game: "sequence", correct: true, source: "practice" },
  );

  // Khmer digits (U+17E0..U+17E9): "៧២" -> "72"
  assert.equal(practice.normalizeUnicodeNumericForm("៧២"), "72");
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: "៧២",
    }),
    { ok: true, game: "sequence", correct: true, source: "practice" },
  );

  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: "1e309",
    }),
    { ok: true, game: "sequence", correct: false, source: "practice" },
  );

  assert.equal(practice.normalizeUnicodeNumericForm("−１７"), "-17");
  assert.equal(practice.normalizeUnicodeNumericForm("١٧"), "17");

  assert.equal(
    practice.verifyPracticeAnswer({
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: "1".repeat(257),
    }).ok,
    false,
  );

  // Regression D8: internal "?" gap preserves index parity in isPeriodicAtMostTwo
  const gapPeriodic = practice.validatePracticeSequence({
    ...seq,
    items: ["7", "9", "?", "9", "7", "9"],
    answer: "11",
  });
  assert.equal(gapPeriodic.ok, false);
  if (!gapPeriodic.ok) {
    assert.equal(gapPeriodic.code, "sequence-trivial");
  }

  // Regression D3: Unicode boundary detects French accented "étape [1-5]" & Italian "passo [1-5]"
  for (const leaked of [
    "L'étape 2 est erronée.",
    "étape 3 contient une erreur",
    "À l'étape 4, le calcul échoue",
    "Erreur à étape 5",
    "Errore nel passo 2 del calcolo",
  ]) {
    assert.equal(
      practice.STEP_NUMBER_LEAK_RE.test(leaked),
      true,
      `Expected STEP_NUMBER_LEAK_RE match on: ${leaked}`,
    );
  }
  assert.equal(
    practice.STEP_NUMBER_LEAK_RE.test("L'étape suivante reste valide."),
    false,
  );

  // Regression D5: whitespace-padded puzzleId resolves exact variant (NOT variant 1!)
  const seqV2 = PRACTICE_SEQUENCES.find(
    (s) => s.puzzleId === "practice:sequence:it:base:2",
  )!;
  const paddedSeqId = `  ${seqV2.puzzleId}  `;
  assert.equal(practice.isPracticePuzzleId(paddedSeqId), true);
  assert.equal(
    practice.getPublicPracticeRound({ puzzleId: paddedSeqId })?.puzzleId,
    seqV2.puzzleId,
  );
  assert.equal(
    practice.getPracticeExplanation(paddedSeqId)?.puzzleId,
    seqV2.puzzleId,
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "sequence",
      puzzleId: paddedSeqId,
      level: seqV2.level,
      locale: seqV2.locale,
      answer: seqV2.answer,
    }),
    { ok: true, game: "sequence", correct: true, source: "practice" },
  );

  const connV2 = PRACTICE_CONNECTIONS.find(
    (b) => b.puzzleId === "practice:connections:it:base:2",
  )!;
  const paddedConnId = `  ${connV2.puzzleId}  `;
  assert.equal(
    practice.getPublicPracticeRound({ puzzleId: paddedConnId })?.puzzleId,
    connV2.puzzleId,
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "connections",
      puzzleId: paddedConnId,
      level: connV2.level,
      locale: connV2.locale,
      words: connV2.groups[0].words,
    }),
    {
      ok: true,
      game: "connections",
      matched: true,
      almost: false,
      groupLabel: connV2.groups[0].category,
      groupTier: 1,
      source: "practice",
    },
  );

  const reasonV2 = PRACTICE_REASONING.find(
    (d) => d.puzzleId === "practice:ai-reasoning-error:en:intermediate:2",
  )!;
  const paddedReasonId = `  ${reasonV2.puzzleId}  `;
  assert.equal(
    practice.getPublicPracticeRound({ puzzleId: paddedReasonId })?.puzzleId,
    reasonV2.puzzleId,
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "ai-reasoning-error",
      puzzleId: paddedReasonId,
      level: reasonV2.level,
      locale: reasonV2.locale,
      stepIndex: reasonV2.flawedStepIndex,
      choice: reasonV2.correctTrapChoice,
    }),
    {
      ok: true,
      game: "ai-reasoning-error",
      correct: true,
      stepIsFlawed: true,
      source: "practice",
    },
  );

  // Connections: 4/4 exact, 3/4 almost, duplicate-word protection
  const board = PRACTICE_CONNECTIONS[0];
  const g2 = board.groups[1];
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "connections",
      puzzleId: board.puzzleId,
      level: board.level,
      locale: board.locale,
      words: g2.words.map((w) => ` ${w.toLowerCase()} `),
    }),
    {
      ok: true,
      game: "connections",
      matched: true,
      almost: false,
      groupLabel: g2.category,
      groupTier: 2,
      source: "practice",
    },
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "connections",
      puzzleId: board.puzzleId,
      level: board.level,
      locale: board.locale,
      words: [g2.words[0], g2.words[1], g2.words[2], board.groups[0].words[0]],
    }),
    {
      ok: true,
      game: "connections",
      matched: false,
      almost: true,
      groupLabel: null,
      groupTier: null,
      source: "practice",
    },
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "connections",
      puzzleId: board.puzzleId,
      level: board.level,
      locale: board.locale,
      words: [g2.words[0], g2.words[0], g2.words[1], g2.words[2]],
    }),
    {
      ok: true,
      game: "connections",
      matched: false,
      almost: false,
      groupLabel: null,
      groupTier: null,
      source: "practice",
    },
  );

  // Reasoning: base rejected, 4-case matrix & post-round explanation
  assert.equal(
    practice.isPracticePuzzleId("practice:ai-reasoning-error:en:base:1"),
    false,
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "ai-reasoning-error",
      level: "base",
      locale: "en",
      stepIndex: 2,
      choice: "anything",
    }),
    { ok: false, error: "Invalid reasoning level" },
  );

  const dossier = PRACTICE_REASONING[0];
  const wrongChoice = dossier.trapChoices.find(
    (c) => c !== dossier.correctTrapChoice,
  )!;
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "ai-reasoning-error",
      puzzleId: dossier.puzzleId,
      level: dossier.level,
      locale: dossier.locale,
      stepIndex: dossier.flawedStepIndex,
      choice: wrongChoice,
    }),
    {
      ok: true,
      game: "ai-reasoning-error",
      correct: false,
      stepIsFlawed: true,
      source: "practice",
    },
  );
  assert.deepEqual(
    practice.verifyPracticeAnswer({
      game: "ai-reasoning-error",
      puzzleId: dossier.puzzleId,
      level: dossier.level,
      locale: dossier.locale,
      stepIndex: 1,
      choice: dossier.correctTrapChoice,
    }),
    {
      ok: true,
      game: "ai-reasoning-error",
      correct: false,
      stepIsFlawed: false,
      source: "practice",
    },
  );
  assert.equal(practice.getPracticeExplanation("not-a-practice-id"), null);

  // Regression E3: cross-game & malformed practice:* puzzleIds are rejected (never fall back to variant 1)
  assert.deepEqual(
    practice.verifyPracticeSequence({
      puzzleId: "practice:connections:it:base:2",
      level: "base",
      locale: "it",
      answer: seq.answer,
    }),
    { ok: false, error: "Puzzle ID game mismatch" },
  );
  assert.deepEqual(
    practice.verifyPracticeSequence({
      puzzleId: "  practice:ai-reasoning-error:en:intermediate:1  ",
      level: "base",
      locale: "it",
      answer: seq.answer,
    }),
    { ok: false, error: "Puzzle ID game mismatch" },
  );
  assert.deepEqual(
    practice.verifyPracticeConnections({
      puzzleId: "practice:sequence:it:base:2",
      level: "base",
      locale: "it",
      words: board.groups[0].words,
    }),
    { ok: false, error: "Puzzle ID game mismatch" },
  );
  assert.deepEqual(
    practice.verifyPracticeReasoning({
      puzzleId: "practice:connections:it:intermediate:2",
      level: "intermediate",
      locale: "it",
      stepIndex: dossier.flawedStepIndex,
      choice: dossier.correctTrapChoice,
    }),
    { ok: false, error: "Puzzle ID game mismatch" },
  );
  assert.deepEqual(
    practice.verifyPracticeSequence({
      puzzleId: "practice:sequence:it:base:99",
      level: "base",
      locale: "it",
      answer: seq.answer,
    }),
    { ok: false, error: "Invalid practice puzzle ID" },
  );
});

// ---------------------------------------------------------------------------
// 4. Zero-Leak Context-Propagation & Key-Pattern Regression Suite
// ---------------------------------------------------------------------------

test("zero-leak detector: blocks all nested context-propagation & *Hash bypass vectors", () => {
  const vectors: readonly { name: string; payload: unknown }[] = [
    {
      name: "wrapped verify connections result.groups",
      payload: {
        ok: true,
        game: "connections",
        result: {
          matched: false,
          almost: true,
          groupLabel: null,
          groupTier: null,
          groups: [{ category: "Secret", words: ["A", "B", "C", "D"] }],
        },
      },
    },
    {
      name: "nested weekly array connections rounds[].groups",
      payload: {
        weekly: [
          {
            game: "connections",
            rounds: [{ puzzleId: "uuid-1", words: ["A"], groups: [] }],
          },
        ],
      },
    },
    {
      name: "keyed weekly.connections rounds[].groups",
      payload: {
        weekly: {
          connections: {
            rounds: [{ puzzleId: "uuid-1", words: ["A"], groups: [] }],
          },
        },
      },
    },
    {
      name: "nested weekly array circuit-path rounds[].path",
      payload: {
        weekly: [
          {
            game: "circuit-path",
            rounds: [{ puzzleId: "uuid-2", path: [[0, 0]] }],
          },
        ],
      },
    },
    {
      name: "keyed weekly['circuit-path'] rounds[].path",
      payload: {
        weekly: {
          "circuit-path": {
            rounds: [{ puzzleId: "uuid-2", path: [[0, 0]] }],
          },
        },
      },
    },
    {
      name: "nested weekly array word-grid rounds[].words",
      payload: {
        weekly: [
          {
            game: "word-grid",
            rounds: [{ puzzleId: "uuid-3", grid: [], words: ["SECRET"] }],
          },
        ],
      },
    },
    {
      name: "keyed weekly['word-grid'] rounds[].words",
      payload: {
        weekly: {
          "word-grid": {
            rounds: [{ puzzleId: "uuid-3", grid: [], words: ["SECRET"] }],
          },
        },
      },
    },
    {
      name: "nested weekly sequence rounds[].insight",
      payload: {
        weekly: [
          {
            game: "sequence",
            rounds: [
              { puzzleId: "uuid-4", items: ["1", "2", "?"], insight: "3" },
            ],
          },
        ],
      },
    },
    {
      name: "verify envelope explanation leak",
      payload: {
        ok: true,
        game: "sequence",
        result: { correct: false, explanation: "Add 2 each step" },
      },
    },
    {
      name: "daily catalog with M1 mode leaking clues",
      payload: {
        daily: {
          dateIso: "2026-12-26",
          mode: "standard",
          clues: ["A1 is a mole"],
        },
      },
    },
    {
      name: "daily catalog omitting mode leaking clues",
      payload: {
        daily: { dateIso: "2026-12-26", clues: [{ cell: 0, text: "LEAK" }] },
      },
    },
    {
      name: "arbitrary *Hash keys (solutionHash, clueHash)",
      payload: { puzzleId: "uuid-5", solutionHash: "deadbeef" },
    },
    {
      name: "anonymous groups array with category + words",
      payload: {
        groups: [{ category: "Gems", words: ["RUBY", "OPAL", "JADE", "ONYX"] }],
      },
    },
    {
      name: "trial active step sourceTitle leak",
      payload: { kind: "swipe", sourceTitle: "Leak" },
    },
    // Regression E1: monotonic activeGames prevents child heuristics or spoofed `game` from erasing parent game
    {
      name: "E1: word-grid round adding maxMistakes: 4 cannot erase word-grid context",
      payload: {
        weekly: {
          "word-grid": {
            rounds: [
              {
                puzzleId: "uuid-e1-1",
                grid: [
                  ["A", "B"],
                  ["C", "D"],
                ],
                minWordLength: 4,
                maxMistakes: 4,
                words: ["LEAKED_WORD_GRID_SOLUTION"],
              },
            ],
          },
        },
      },
    },
    {
      name: "E1: circuit-path round spoofing game: sudoku cannot erase circuit-path context",
      payload: {
        weekly: {
          "circuit-path": {
            rounds: [
              {
                puzzleId: "uuid-e1-2",
                game: "sudoku",
                path: [
                  [0, 0],
                  [0, 1],
                ],
              },
            ],
          },
        },
      },
    },
    {
      name: "E1: word-grid round spoofing game: sequence cannot erase word-grid context",
      payload: {
        weekly: {
          "word-grid": {
            rounds: [
              {
                puzzleId: "uuid-e1-3",
                game: "sequence",
                words: ["LEAKED_WG_WORDS"],
              },
            ],
          },
        },
      },
    },
    {
      name: "E1: connections round spoofing game: sequence cannot erase connections context",
      payload: {
        weekly: {
          connections: {
            rounds: [
              {
                puzzleId: "uuid-e1-4",
                game: "sequence",
                groups: [["A", "B", "C", "D"]],
              },
            ],
          },
        },
      },
    },
    {
      name: "E1: nested leak inside Trial inspect lines[].metadata",
      payload: {
        kind: "inspect",
        lines: [
          {
            id: "L1",
            text: "ok",
            metadata: {
              solution: "HIDDEN_IN_INSPECT_LINE",
              answerHash: "deadbeef",
            },
          },
        ],
      },
    },
    {
      name: "E1: flat verify response without game key leaking insight",
      payload: { ok: true, correct: true, insight: "LEAKED_FLAT_INSIGHT" },
    },
    {
      name: "E1: flat connections verify without game key leaking explanation",
      payload: {
        ok: true,
        matched: false,
        almost: true,
        explanation: "LEAKED_FLAT_EXPLANATION",
      },
    },
    {
      name: "E1: flat reasoning verify without game key leaking insight",
      payload: {
        ok: true,
        stepIsFlawed: true,
        insight: "LEAKED_FLAT_REASONING_INSIGHT",
      },
    },
  ];

  for (const { name, payload } of vectors) {
    assert.equal(
      practice.hasLeakedSecretFields(payload),
      true,
      `Expected zero-leak violation for: ${name}`,
    );
  }

  // Verify Trial inspect nested path reports both nested keys explicitly
  const inspectLeaks = practice.findLeakedSecretFieldPaths({
    kind: "inspect",
    lines: [
      {
        id: "L1",
        text: "ok",
        metadata: { solution: "HIDDEN", answerHash: "deadbeef" },
      },
    ],
  });
  assert.deepEqual(inspectLeaks, [
    "lines[0].metadata.solution",
    "lines[0].metadata.answerHash",
  ]);

  // Sibling game contexts remain isolated (legitimate connections words next to word-grid stay clean)
  assert.equal(
    practice.hasLeakedSecretFields({
      weekly: {
        "word-grid": {
          rounds: [
            {
              puzzleId: "uuid-wg-clean",
              grid: [
                ["A", "B"],
                ["C", "D"],
              ],
              minWordLength: 4,
            },
          ],
        },
        connections: {
          rounds: [
            {
              puzzleId: "uuid-conn-clean",
              words: ["A", "B", "C", "D"],
              maxMistakes: 4,
            },
          ],
        },
      },
    }),
    false,
  );

  // Non-Hash SHA-256 digest metadata (e.g. parity vectors) stays clean
  assert.equal(
    practice.hasLeakedSecretFields({
      identitiesSha256: "abc123",
      callsignsSha256: "def456",
    }),
    false,
  );
  assert.throws(() =>
    practice.assertZeroLeakPublicPayload({ identities: ["mole"] }),
  );
});
