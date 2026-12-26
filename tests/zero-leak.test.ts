import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { bridge, engines, practice } from "../src/index.ts";

async function withLoopbackServer(
  handler: http.RequestListener,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

// ---------------------------------------------------------------------------
// 1. F1 — Monotonic Trial Step Spoiler Zone (All Descendants, Not Just `lines`)
// ---------------------------------------------------------------------------

test("zero-leak F1: catches nested Trial spoilers under arbitrary keys across swipe, inspect, and boss-wager while keeping all 60/60 public steps clean", async () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");
  let checkedSteps = 0;

  // Positive control: all 60/60 real public Trial steps across 4 locales x 3 cases x 5 rounds
  for (const locale of engines.SUPPORTED_LOCALES) {
    for (const trialCase of engines.trial.listTrialCases(locale)) {
      assert.deepEqual(
        practice.findLeakedSecretFieldPaths(
          engines.trial.toPublicTrialCase(trialCase),
        ),
        [],
      );
      for (const round of trialCase.rounds) {
        checkedSteps += 1;
        assert.deepEqual(
          practice.findLeakedSecretFieldPaths(
            engines.trial.toPublicTrialStep(round),
          ),
          [],
        );
      }
    }
  }
  assert.equal(checkedSteps, 60);

  const sampleCase = engines.trial.listTrialCases("en")[0];
  const swipeRound = sampleCase.rounds.find((r) => r.kind === "swipe");
  const inspectRound = sampleCase.rounds.find((r) => r.kind === "inspect");
  const bossRound = sampleCase.rounds.find((r) => r.kind === "boss-wager");
  assert.ok(swipeRound && inspectRound && bossRound);

  // Direct detection across non-`lines` nested objects on all 3 Trial step kinds
  const leakySwipe = {
    ...engines.trial.toPublicTrialStep(swipeRound),
    metadata: {
      trapTag: "FABRICATED_METRIC",
      note: "Hidden spoiler note",
      sourceTitle: "Internal Ledger",
      sourceUrl: "https://example.invalid/source",
    },
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(leakySwipe), [
    "metadata.trapTag",
    "metadata.note",
    "metadata.sourceTitle",
    "metadata.sourceUrl",
  ]);

  const leakyInspect = {
    ...engines.trial.toPublicTrialStep(inspectRound),
    extra: {
      deep: [
        {
          trapTag: "DATE_SWAP",
          note: "Line 2 is fabricated",
          sourceTitle: "Archive",
          sourceUrl: "https://example.invalid/archive",
        },
      ],
    },
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(leakyInspect), [
    "extra.deep[0].trapTag",
    "extra.deep[0].note",
    "extra.deep[0].sourceTitle",
    "extra.deep[0].sourceUrl",
  ]);

  const leakyBoss = {
    ...engines.trial.toPublicTrialStep(bossRound),
    reveal: {
      trapTag: "FALSE_CITATION",
      note: "Spoiler",
      sourceTitle: "Ledger",
      sourceUrl: "https://example.invalid/boss",
    },
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(leakyBoss), [
    "reveal.trapTag",
    "reveal.note",
    "reveal.sourceTitle",
    "reveal.sourceUrl",
  ]);

  // End-to-end loopback HTTP bridge rejects live catalog embedding leaky Trial step
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);
  await withLoopbackServer(
    (req, res) => {
      if (req.url?.startsWith("/leaky-swipe/api/arena/catalog")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ...synth,
            trial: { ...synth.trial, currentStep: leakySwipe },
          }),
        );
        return;
      }
      if (req.url?.startsWith("/leaky-inspect/api/arena/catalog")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ...synth,
            trial: { ...synth.trial, currentStep: leakyInspect },
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      const swipeRes = await bridge.fetchArenaCatalog({
        baseUrl: `${baseUrl}/leaky-swipe`,
        locale: "en",
        now: fixedNow,
      });
      assert.equal(swipeRes.source, "offline");
      assert.equal(swipeRes.fallbackReason, "leak-detected");

      const inspectRes = await bridge.fetchArenaCatalog({
        baseUrl: `${baseUrl}/leaky-inspect`,
        locale: "en",
        now: fixedNow,
      });
      assert.equal(inspectRes.source, "offline");
      assert.equal(inspectRes.fallbackReason, "leak-detected");
    },
  );
});

// ---------------------------------------------------------------------------
// 2. F2 — Unrevealed La Talpa Cells Leaking `identity` or `clue`
// ---------------------------------------------------------------------------

test("zero-leak F2: catches unrevealed La Talpa cells leaking identity/clue while keeping valid PublicBoardSnapshots clean", async () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");

  // Positive controls: all 3 modes (standard, weekend-4x4, bluff) valid snapshots stay clean
  const sampleDates: readonly {
    readonly dateIso: string;
    readonly mode: engines.dailyDeduction.DailyMode;
  }[] = [
    { dateIso: "2026-12-23", mode: "standard" },
    { dateIso: "2026-12-26", mode: "weekend-4x4" },
    { dateIso: "2026-12-27", mode: "bluff" },
  ];

  for (const { dateIso, mode } of sampleDates) {
    const puzzle = engines.dailyDeduction.generateDailyPuzzle(dateIso, mode);
    const state = engines.dailyDeduction.createDailyPlayState(puzzle);
    const cleanSnapshot = engines.dailyDeduction.toPublicBoardSnapshot(
      puzzle,
      state.revealed,
    );
    assert.deepEqual(
      practice.findLeakedSecretFieldPaths(cleanSnapshot),
      [],
      `Clean PublicBoardSnapshot for ${dateIso}/${mode} must not trigger false positives`,
    );
  }

  // Direct leaks on an unrevealed cell (`revealed: false`)
  const puzzle = engines.dailyDeduction.generateDailyPuzzle(
    "2026-12-26",
    "weekend-4x4",
  );
  const state = engines.dailyDeduction.createDailyPlayState(puzzle);
  const cleanSnapshot = engines.dailyDeduction.toPublicBoardSnapshot(
    puzzle,
    state.revealed,
  );
  const hiddenIdx = cleanSnapshot.cells.findIndex((c) => !c.revealed);
  assert.ok(hiddenIdx >= 0);

  const leakyBoard = {
    ...cleanSnapshot,
    cells: cleanSnapshot.cells.map((cell, idx) =>
      idx === hiddenIdx
        ? {
            ...cell,
            identity: puzzle.identities[cell.index],
            clue: puzzle.clues[cell.index],
          }
        : cell,
    ),
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(leakyBoard), [
    `cells[${hiddenIdx}].identity`,
    `cells[${hiddenIdx}].clue`,
  ]);

  // Nested leak under an unrevealed cell's custom sub-object
  const nestedLeakyBoard = {
    ...cleanSnapshot,
    cells: cleanSnapshot.cells.map((cell, idx) =>
      idx === hiddenIdx
        ? {
            ...cell,
            meta: {
              identity: puzzle.identities[cell.index],
              clue: puzzle.clues[cell.index],
            },
          }
        : cell,
    ),
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(nestedLeakyBoard), [
    `cells[${hiddenIdx}].meta.identity`,
    `cells[${hiddenIdx}].meta.clue`,
  ]);

  // Standalone unrevealed cell object (without outer board wrapper)
  assert.deepEqual(
    practice.findLeakedSecretFieldPaths({
      index: 3,
      revealed: false,
      callsign: "Nora",
      identity: "mole",
      clue: { kind: "row_exact", row: 0, identity: "mole", count: 1, tier: 1 },
    }),
    ["identity", "clue"],
  );

  // End-to-end loopback HTTP bridge: leaky daily.board rejected, clean daily.board accepted
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);
  await withLoopbackServer(
    (req, res) => {
      if (req.url?.startsWith("/leaky-daily/api/arena/catalog")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ...synth,
            daily: { ...synth.daily, board: leakyBoard },
          }),
        );
        return;
      }
      if (req.url?.startsWith("/clean-daily/api/arena/catalog")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ...synth,
            daily: { ...synth.daily, board: cleanSnapshot },
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      const leakyRes = await bridge.fetchArenaCatalog({
        baseUrl: `${baseUrl}/leaky-daily`,
        locale: "en",
        now: fixedNow,
      });
      assert.equal(leakyRes.source, "offline");
      assert.equal(leakyRes.fallbackReason, "leak-detected");

      const cleanRes = await bridge.fetchArenaCatalog({
        baseUrl: `${baseUrl}/clean-daily`,
        locale: "en",
        now: fixedNow,
      });
      assert.equal(cleanRes.source, "live");
      assert.equal(cleanRes.fallbackReason, undefined);
    },
  );
});

// ---------------------------------------------------------------------------
// 3. F3 — Context-Keyed Visited Tracking (Shared DAG References & Cycles)
// ---------------------------------------------------------------------------

test("zero-leak F3: detects shared in-memory DAG references across contexts and terminates safely on circular graphs", () => {
  // Shared object visited under neutral `meta` before game-scoped keys
  const sharedObj = {
    path: [{ row: 0, col: 0 }],
    words: ["CASA"],
    groups: [["A", "B", "C", "D"]],
  };
  const dagPayload = {
    meta: sharedObj,
    weekly: {
      "circuit-path": sharedObj,
      "word-grid": sharedObj,
      connections: sharedObj,
    },
  };
  assert.deepEqual(practice.findLeakedSecretFieldPaths(dagPayload), [
    "weekly.circuit-path.path",
    "weekly.word-grid.words",
    "weekly.connections.groups",
  ]);

  // Shared array visited under neutral `meta` before game-scoped key
  const sharedArr = [{ path: [{ row: 1, col: 1 }] }];
  assert.deepEqual(
    practice.findLeakedSecretFieldPaths({
      meta: sharedArr,
      weekly: { "circuit-path": sharedArr },
    }),
    ["weekly.circuit-path[0].path"],
  );

  // Clean circular object graph terminates cleanly with 0 leaks
  const cleanCycle: Record<string, unknown> = {
    label: "arena",
    nested: { ok: true },
  };
  cleanCycle.self = cleanCycle;
  (cleanCycle.nested as Record<string, unknown>).parent = cleanCycle;
  assert.deepEqual(practice.findLeakedSecretFieldPaths(cleanCycle), []);

  // Leaky mutual circular graph across contexts terminates cleanly and reports leaks
  const cycleA: Record<string, unknown> = {
    game: "circuit-path",
    path: [{ row: 0, col: 0 }],
  };
  const cycleB: Record<string, unknown> = {
    back: cycleA,
    clues: ["LEAKED_CLUE"],
  };
  cycleA.daily = cycleB;
  const cycleLeaks = practice.findLeakedSecretFieldPaths(cycleA);
  assert.ok(cycleLeaks.includes("path"));
  assert.ok(cycleLeaks.includes("daily.clues"));
});
