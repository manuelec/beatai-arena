import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { bridge, engines, practice } from "../src/index.ts";
import { PRACTICE_SEQUENCES } from "../src/practice/sequences.ts";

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
// 1. Offline Catalog Synthesis & M1 Live Wire Contract Compatibility
// ---------------------------------------------------------------------------

test("bridge: fetchArenaCatalog parses M1 live wire format, structured format, keyed weekly & offline synthesis", async () => {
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

  // Exact M1 `GET /api/arena/catalog` wire shape (trial[], slug/availableLevels/timeLimitMs, daily.mode, scoreboard.source)
  const m1WirePayload = {
    schemaVersion: "1.0",
    locale: "en",
    romeDateIso: "2026-12-26",
    publicationWeek: "2026-12-21",
    season: {
      phase: "preseason",
      roundNumber: null,
      badgeCode: "PRE-SEASON",
      launchDateIso: "2027-01-01",
    },
    daily: {
      dateIso: "2026-12-26",
      issueCode: "#031",
      mode: "weekend-4x4",
      cols: 4,
      rows: 4,
      truthRule: "always-true",
      initialRevealedCount: 1,
      title: "The Mole",
      webUrl: "https://beat-ai.xyz/en/quotidiano",
    },
    weekly: [
      {
        game: "sequence",
        slug: "sequenze",
        title: "Sequences",
        availableLevels: ["base", "intermediate", "advanced"],
        stakes: { base: 0, intermediate: 2, advanced: 4 },
        timeLimitMs: { base: 120000, intermediate: 180000, advanced: 300000 },
        webUrl: "https://beat-ai.xyz/en/gioca/sequenze?livello=intermedio",
      },
      {
        game: "ai-reasoning-error",
        slug: "smaschera-ia",
        title: "Catch the Bluff",
        availableLevels: ["intermediate", "advanced"],
        stakes: { base: 0, intermediate: 5, advanced: 10 },
        timeLimitMs: { base: 180000, intermediate: 420000, advanced: 600000 },
        webUrl: "https://beat-ai.xyz/en/gioca/smaschera-ia?livello=intermedio",
      },
    ],
    trial: [
      {
        id: "041",
        code: "CASE #041",
        title: "Midnight Audit",
        tagline: "Catch the AI bluff in 60s",
        totalSteps: 5,
        webUrl: "https://beat-ai.xyz/en/processo?caso=041",
      },
    ],
    scoreboard: {
      locale: "en",
      season: {
        phase: "preseason",
        roundNumber: null,
        badgeCode: "PRE-SEASON",
        launchDateIso: "2027-01-01",
      },
      source: "offline",
      totals: {
        humanPoints: 0,
        aiPoints: 0,
        humanWins: 0,
        aiWins: 0,
        attempts: 0,
      },
      byGame: [],
      byModel: [],
      webUrl: "https://beat-ai.xyz/en/classifica",
    },
    webUrl: "https://beat-ai.xyz/en/gioca",
  };

  const m1Res = await bridge.fetchArenaCatalog({
    locale: "en",
    now: fixedNow,
    fetchImpl: async () =>
      new Response(JSON.stringify(m1WirePayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });
  assert.equal(m1Res.source, "live");
  assert.equal(m1Res.fallbackReason, undefined);
  assert.equal(m1Res.catalog.daily.defaultMode, "weekend-4x4");
  assert.equal(m1Res.catalog.weekly[0].routeSlug, "sequenze");
  assert.deepEqual(m1Res.catalog.weekly[1].levels, [
    "intermediate",
    "advanced",
  ]);
  assert.equal(m1Res.catalog.weekly[1].timeLimitsMs.advanced, 600000);
  assert.equal(m1Res.catalog.trial.defaultCaseId, "041");
  assert.equal(m1Res.catalog.trial.cases.length, 1);
  assert.equal(m1Res.catalog.trial.cases[0].locale, "en");
  assert.ok(m1Res.catalog.trial.cases[0].coverImage.length > 0);
  assert.equal(m1Res.catalog.scoreboard.mode, "offline");

  // Structured catalog with keyed-object weekly + live scoreboard
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);
  const keyedWeekly = Object.fromEntries(
    synth.weekly.map((item) => [item.game, item]),
  );
  const keyedRes = await bridge.fetchArenaCatalog({
    locale: "en",
    now: fixedNow,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          ...synth,
          weekly: keyedWeekly,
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
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  });
  assert.equal(keyedRes.source, "live");
  assert.equal(keyedRes.catalog.weekly.length, 7);
  assert.equal(keyedRes.catalog.scoreboard.mode, "live");
  assert.equal(keyedRes.catalog.scoreboard.totals.humanPoints, 120);
});

// ---------------------------------------------------------------------------
// 2. Real Loopback HTTP Slowloris Body Timeout & `timeoutMs: Infinity` Hardening
// ---------------------------------------------------------------------------

test("bridge: aborts Slowloris stalled response bodies cleanly and ignores Infinity/overflow timeoutMs", async () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);

  await withLoopbackServer(
    (req, res) => {
      if (req.url?.startsWith("/slow/")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.flushHeaders();
        res.write('{"schemaVersion":"1.0",');
        // Deliberately leave response body open forever (Slowloris)
        return;
      }
      if (req.url?.startsWith("/healthy/api/arena/catalog")) {
        setTimeout(() => {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(synth));
        }, 25);
        return;
      }
      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      // Slowloris on fetchArenaCatalog aborts during response.json() -> fallbackReason: "timeout"
      const t0 = performance.now();
      const stalledCatalog = await bridge.fetchArenaCatalog({
        baseUrl: `${baseUrl}/slow`,
        locale: "en",
        timeoutMs: 120,
        now: fixedNow,
      });
      const elapsedCatalog = performance.now() - t0;
      assert.equal(stalledCatalog.source, "offline");
      assert.equal(stalledCatalog.fallbackReason, "timeout");
      assert.ok(
        elapsedCatalog < 1_000,
        `Slowloris catalog hung (${Math.round(elapsedCatalog)}ms)`,
      );

      // Slowloris on verifyArenaAnswer aborts during response.json() -> strictRemoteId returns error
      const t1 = performance.now();
      const stalledVerify = await bridge.verifyArenaAnswer(
        {
          game: "sequence",
          puzzleId: "00000000-0000-4000-8000-000000000099",
          level: "base",
          locale: "it",
          answer: "72",
        },
        {
          baseUrl: `${baseUrl}/slow`,
          timeoutMs: 120,
          strictRemoteId: true,
        },
      );
      const elapsedVerify = performance.now() - t1;
      assert.deepEqual(stalledVerify, {
        ok: false,
        error: "Remote verification unavailable",
      });
      assert.ok(
        elapsedVerify < 1_000,
        `Slowloris verify hung (${Math.round(elapsedVerify)}ms)`,
      );

      // Non-finite / overflow timeoutMs defaults cleanly without 1ms overflow abort
      for (const badTimeout of [
        Number.POSITIVE_INFINITY,
        Number.NaN,
        -10,
        3_000_000_000,
      ]) {
        const res = await bridge.fetchArenaCatalog({
          baseUrl: `${baseUrl}/healthy`,
          locale: "en",
          timeoutMs: badTimeout,
          now: fixedNow,
        });
        assert.equal(
          res.source,
          "live",
          `Expected live response for timeoutMs=${String(badTimeout)}`,
        );
      }
    },
  );
});

// ---------------------------------------------------------------------------
// 3. Catalog Error, Nested Leak Rejection & URL Security
// ---------------------------------------------------------------------------

test("bridge: fetchArenaCatalog rejects nested leaks, query/hash baseUrls, HTTP errors & invalid JSON", async () => {
  const fixedNow = new Date("2026-12-26T12:00:00Z");
  const synth = bridge.synthesizeOfflineCatalog("en", fixedNow);

  const nestedLeaks: readonly { name: string; body: unknown }[] = [
    {
      name: "weekly connections rounds[].groups",
      body: {
        ...synth,
        weekly: [
          {
            ...synth.weekly.find((w) => w.game === "connections")!,
            rounds: [{ puzzleId: "uuid-1", words: ["A"], groups: [] }],
          },
        ],
      },
    },
    {
      name: "keyed weekly['circuit-path'].rounds[].path",
      body: {
        ...synth,
        weekly: {
          "circuit-path": {
            routeSlug: "circuito",
            rounds: [{ puzzleId: "uuid-2", path: [[0, 0]] }],
          },
        },
      },
    },
    {
      name: "weekly word-grid rounds[].words",
      body: {
        ...synth,
        weekly: [
          {
            ...synth.weekly.find((w) => w.game === "word-grid")!,
            rounds: [{ puzzleId: "uuid-3", grid: [], words: ["SECRET"] }],
          },
        ],
      },
    },
    {
      name: "daily clues leak",
      body: {
        ...synth,
        daily: { dateIso: "2026-12-26", mode: "standard", clues: ["A1 mole"] },
      },
    },
    {
      name: "arbitrary *Hash leak",
      body: {
        ...synth,
        weekly: [{ ...synth.weekly[0], solutionHash: "deadbeef" }],
      },
    },
    {
      name: "E1: word-grid round with maxMistakes: 4 leaking words",
      body: {
        ...synth,
        weekly: {
          "word-grid": {
            routeSlug: "intreccio",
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
      name: "E1: circuit-path round spoofing game: sudoku leaking path",
      body: {
        ...synth,
        weekly: {
          "circuit-path": {
            routeSlug: "circuito",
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
      name: "E1: connections round spoofing game: sequence leaking groups",
      body: {
        ...synth,
        weekly: {
          connections: {
            routeSlug: "connessioni",
            rounds: [
              {
                puzzleId: "uuid-e1-3",
                game: "sequence",
                groups: [["A", "B", "C", "D"]],
              },
            ],
          },
        },
      },
    },
  ];

  for (const { name, body } of nestedLeaks) {
    const res = await bridge.fetchArenaCatalog({
      locale: "en",
      now: fixedNow,
      fetchImpl: async () =>
        new Response(JSON.stringify(body), { status: 200 }),
    });
    assert.equal(res.source, "offline", `Leak not blocked: ${name}`);
    assert.equal(res.fallbackReason, "leak-detected", `Wrong reason: ${name}`);
  }

  // HTTP 500 & malformed JSON
  const httpErr = await bridge.fetchArenaCatalog({
    locale: "it",
    now: fixedNow,
    fetchImpl: async () => new Response("error", { status: 500 }),
  });
  assert.equal(httpErr.fallbackReason, "http-error");

  const badJson = await bridge.fetchArenaCatalog({
    locale: "it",
    now: fixedNow,
    fetchImpl: async () => new Response("{broken", { status: 200 }),
  });
  assert.equal(badJson.fallbackReason, "invalid-json");

  // Query, fragment, and unsupported schemes rejected by resolveBaseUrl
  for (const badUrl of [
    "ftp://invalid.example",
    "javascript:alert(1)",
    "https://beat-ai.xyz/?foo=bar",
    "https://beat-ai.xyz/#section",
    "",
  ]) {
    assert.equal(bridge.resolveBaseUrl(badUrl), null, `Accepted: ${badUrl}`);
    const res = await bridge.fetchArenaCatalog({
      locale: "it",
      baseUrl: badUrl,
      now: fixedNow,
    });
    assert.equal(res.fallbackReason, "invalid-base-url");
  }
});

// ---------------------------------------------------------------------------
// 4. Verify Bridge: Strictness, Whitelisting, Offline+Strict, 16 KiB Cap & Envelopes
// ---------------------------------------------------------------------------

test("bridge: verifyArenaAnswer enforces strictRemoteId offline, locale/whitelist validation, envelope strictness & 16 KiB cap", async () => {
  let networkCalls = 0;
  let lastWireBody = "";
  const countingFetch: typeof fetch = async (_url, init) => {
    networkCalls += 1;
    lastWireBody = typeof init?.body === "string" ? init.body : "";
    return new Response(
      JSON.stringify({ ok: true, game: "sequence", correct: true }),
      { status: 200 },
    );
  };

  // Practice ID short-circuits locally even when strictRemoteId: true
  const seq = PRACTICE_SEQUENCES[0];
  const localPractice = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: seq.puzzleId,
      level: seq.level,
      locale: seq.locale,
      answer: seq.answer,
    },
    { fetchImpl: countingFetch, strictRemoteId: true },
  );
  assert.equal(networkCalls, 0);
  assert.deepEqual(localPractice, {
    ok: true,
    game: "sequence",
    correct: true,
    source: "practice",
  });

  // Regression B5.1: offline: true + strictRemoteId: true MUST reject remote UUID
  const offlineStrictRemote = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000001",
      level: "base",
      locale: "it",
      answer: "72",
    },
    { offline: true, strictRemoteId: true, fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, 0);
  assert.deepEqual(offlineStrictRemote, {
    ok: false,
    error: "Remote verification unavailable",
  });

  // Regression B5.3: invalid locale rejected; non-whitelisted extra fields stripped from wire body
  const invalidLocale = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000001",
      level: "base",
      locale: "de" as unknown as "it",
      answer: "72",
    },
    { fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, 0);
  assert.deepEqual(invalidLocale, { ok: false, error: "Invalid locale" });

  const withExtraField = {
    game: "sequence" as const,
    puzzleId: "00000000-0000-4000-8000-000000000001",
    level: "base" as const,
    locale: "en" as const,
    answer: "72",
    injectedAdminFlag: true,
  };
  await bridge.verifyArenaAnswer(withExtraField, { fetchImpl: countingFetch });
  assert.equal(networkCalls, 1);
  assert.equal("injectedAdminFlag" in JSON.parse(lastWireBody), false);

  // 16 KiB pre-network cap
  const oversize = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "x".repeat(17_000),
      level: "base",
      locale: "it",
      answer: "72",
    },
    { fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, 1);
  assert.equal(oversize.ok, false);

  // Wrapped & flat envelopes
  const wrapped = await bridge.verifyArenaAnswer(
    {
      game: "connections",
      puzzleId: "00000000-0000-4000-8000-000000000002",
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

  // Regression B5.4 / D6: reject game mismatch, inner.ok === false, and invalid groupTier
  const badEnvelopes: readonly unknown[] = [
    { ok: true, game: "connections", result: { correct: true } },
    { ok: true, game: "sequence", result: { ok: false, correct: true } },
  ];
  for (const bad of badEnvelopes) {
    const res = await bridge.verifyArenaAnswer(
      {
        game: "sequence",
        puzzleId: "00000000-0000-4000-8000-000000000003",
        level: "base",
        locale: "it",
        answer: "72",
      },
      {
        strictRemoteId: true,
        fetchImpl: async () =>
          new Response(JSON.stringify(bad), { status: 200 }),
      },
    );
    assert.deepEqual(res, {
      ok: false,
      error: "Remote verification unavailable",
    });
  }

  for (const badTier of [0, 5, 1.5, null]) {
    const res = await bridge.verifyArenaAnswer(
      {
        game: "connections",
        puzzleId: "00000000-0000-4000-8000-000000000004",
        level: "base",
        locale: "en",
        words: ["A", "B", "C", "D"],
      },
      {
        strictRemoteId: true,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              ok: true,
              game: "connections",
              result: {
                matched: true,
                almost: false,
                groupLabel: "Gems",
                groupTier: badTier,
              },
            }),
            { status: 200 },
          ),
      },
    );
    assert.deepEqual(res, {
      ok: false,
      error: "Remote verification unavailable",
    });
  }

  // HTTP 400 propagates validation error without masking
  const http400 = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000005",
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

  // Regression E1: flat verify response without `game` key leaking `insight` is rejected
  const flatVerifyLeak = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "00000000-0000-4000-8000-000000000006",
      level: "base",
      locale: "it",
      answer: "72",
    },
    {
      strictRemoteId: true,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            ok: true,
            correct: true,
            insight: "LEAKED_FLAT_VERIFY_INSIGHT",
          }),
          { status: 200 },
        ),
    },
  );
  assert.deepEqual(flatVerifyLeak, {
    ok: false,
    error: "Remote verification unavailable",
  });

  // Regression E3: cross-game practice:* puzzleId is rejected immediately with 0 network requests
  const preCrossGameCalls = networkCalls;
  const crossGameOfflineStrict = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "practice:connections:it:base:2",
      level: "base",
      locale: "it",
      answer: "72",
    },
    { offline: true, strictRemoteId: true, fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, preCrossGameCalls);
  assert.deepEqual(crossGameOfflineStrict, {
    ok: false,
    error: "Puzzle ID game mismatch",
  });

  const crossGameLive = await bridge.verifyArenaAnswer(
    {
      game: "connections",
      puzzleId: "  practice:sequence:it:base:2  ",
      level: "base",
      locale: "it",
      words: ["A", "B", "C", "D"],
    },
    { fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, preCrossGameCalls);
  assert.deepEqual(crossGameLive, {
    ok: false,
    error: "Puzzle ID game mismatch",
  });

  const malformedPracticeId = await bridge.verifyArenaAnswer(
    {
      game: "sequence",
      puzzleId: "practice:sequence:it:base:99",
      level: "base",
      locale: "it",
      answer: "72",
    },
    { fetchImpl: countingFetch },
  );
  assert.equal(networkCalls, preCrossGameCalls);
  assert.deepEqual(malformedPracticeId, {
    ok: false,
    error: "Invalid practice puzzle ID",
  });
});
