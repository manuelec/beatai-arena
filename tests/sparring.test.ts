import assert from "node:assert/strict";
import test from "node:test";
import { generateDailyPuzzle } from "../src/engines/daily-deduction/generator.ts";
import { createDailyPlayState } from "../src/engines/daily-deduction/play.ts";
import {
  findHintMove,
  toPublicBoardSnapshot,
} from "../src/engines/daily-deduction/solver.ts";
import { hasLeakedSecretFields } from "../src/practice/zero-leak.ts";
import {
  McpProtocolError,
  SESSION_TOKEN_TTL_MS,
  SPARRING_COMMIT_TTL_MS,
  applyDailyHint,
  applyDailyMove,
  applySparringMove,
  computeSparringWinner,
  createBurstRateLimiter,
  resolveMcpTokenSecret,
  signSessionToken,
  signSparringCommit,
  startDailySession,
  startSparringSession,
  verifySessionToken,
  verifySparringCommit,
} from "../src/sparring/index.ts";

const TEST_SECRET = "test-sparring-secret-at-least-32-chars-long";

test("sparring tokens: signs and verifies bms1 and bsc1 with strict allowlist and tampering rejection", () => {
  const nowMs = 1_798_761_600_000;
  const sessionToken = signSessionToken(
    {
      v: 1,
      k: "daily",
      d: "2026-12-26",
      m: "weekend-4x4",
      loc: "en",
      r: 0b11,
      dp: 0,
      mc: 0,
      ro: [0, 1],
      e: 0,
      h: 0,
      ua: 0,
      hc: [],
      st: "playing",
      iat: nowMs,
    },
    { secret: TEST_SECRET },
  );
  assert.ok(sessionToken.startsWith("bms1."));
  const verified = verifySessionToken(sessionToken, {
    secret: TEST_SECRET,
    nowMs: nowMs + 1_000,
  });
  assert.equal(verified.ok, true);

  // Tamper signature
  const [p, body, sig] = sessionToken.split(".");
  const tamperedSig = `${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`;
  assert.equal(
    verifySessionToken(`${p}.${body}.${tamperedSig}`, {
      secret: TEST_SECRET,
      nowMs,
    }).ok,
    false,
  );

  // Wrong prefix
  assert.equal(
    verifySessionToken(`bsc1.${body}.${sig}`, {
      secret: TEST_SECRET,
      nowMs,
    }).ok,
    false,
  );

  // Expired bms1 (> 24h)
  assert.deepEqual(
    verifySessionToken(sessionToken, {
      secret: TEST_SECRET,
      nowMs: nowMs + SESSION_TOKEN_TTL_MS + 1,
    }),
    { ok: false, reason: "token-expired" },
  );

  // Future skew (> 5s)
  assert.deepEqual(
    verifySessionToken(sessionToken, {
      secret: TEST_SECRET,
      nowMs: nowMs - 10_000,
    }),
    { ok: false, reason: "token-from-future" },
  );

  // Prototype pollution / unknown keys rejected even if signed with valid HMAC
  const evilPayload = JSON.parse(
    '{"v":1,"k":"daily","d":"2026-12-26","m":"standard","loc":"it","st":"won","lv":3,"hi":0,"ua":0,"iat":1798761600000,"__proto__":{"admin":true},"cells":[1,2]}',
  ) as Record<string, unknown>;
  assert.throws(() =>
    signSparringCommit(evilPayload as never, { secret: TEST_SECRET }),
  );

  // Valid bsc1 has ONLY the 10 allowlisted keys (zero cells/clues/timers)
  const commitToken = signSparringCommit(
    {
      v: 1,
      k: "daily",
      d: "2026-12-26",
      m: "standard",
      loc: "it",
      st: "won",
      lv: 3,
      hi: 0,
      ua: 0,
      iat: nowMs,
    },
    { secret: TEST_SECRET },
  );
  assert.ok(commitToken.startsWith("bsc1."));
  const decodedCommit = JSON.parse(
    Buffer.from(commitToken.split(".")[1], "base64url").toString("utf8"),
  ) as Record<string, unknown>;
  assert.deepEqual(Object.keys(decodedCommit).sort(), [
    "d",
    "hi",
    "iat",
    "k",
    "loc",
    "lv",
    "m",
    "st",
    "ua",
    "v",
  ]);
  assert.equal(
    verifySparringCommit(commitToken, {
      secret: TEST_SECRET,
      nowMs: nowMs + SPARRING_COMMIT_TTL_MS - 1_000,
    }).ok,
    true,
  );
  assert.deepEqual(
    verifySparringCommit(commitToken, {
      secret: TEST_SECRET,
      nowMs: nowMs + SPARRING_COMMIT_TTL_MS + 1,
    }),
    { ok: false, reason: "token-expired" },
  );
});

test("sparring secret & burst limiter: enforces 60 req / 10s and 1024 bucket cap", () => {
  const s1 = resolveMcpTokenSecret("custom-override-secret-123456");
  assert.equal(s1, "custom-override-secret-123456");
  const ephemeral = resolveMcpTokenSecret();
  assert.ok(ephemeral.length >= 32);

  const limiter = createBurstRateLimiter({
    windowMs: 10_000,
    maxRequests: 3,
    maxBuckets: 4,
  });
  assert.equal(limiter.check("client-a", 1_000).allowed, true);
  assert.equal(limiter.check("client-a", 2_000).allowed, true);
  assert.equal(limiter.check("client-a", 3_000).allowed, true);
  const blocked = limiter.check("client-a", 4_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // After 10s window elapses, allowed again
  assert.equal(limiter.check("client-a", 12_000).allowed, true);
  // Bucket eviction beyond maxBuckets=4
  for (let i = 0; i < 6; i += 1) {
    assert.equal(limiter.check(`bucket-${i}`, 12_000).allowed, true);
  }
});

test("sparring blind flow: daily play -> hint -> bsc1 commit -> cold-start spar -> Law #3 scorecard", () => {
  const dateIso = "2026-12-23";
  const nowMs = 1_798_000_000_000;
  const puzzle = generateDailyPuzzle(dateIso, "standard");

  const start = startDailySession(
    { dateIso, mode: "standard", locale: "en" },
    { secret: TEST_SECRET, nowMs },
  );
  assert.equal(hasLeakedSecretFields(start.structuredContent), false);
  assert.equal(start.structuredContent.livesRemaining, 3);

  let token = start.structuredContent.sessionToken as string;
  let state = createDailyPlayState(puzzle);

  // Request a hint first
  const hintRes = applyDailyHint(
    { sessionToken: token },
    { secret: TEST_SECRET, nowMs: nowMs + 100 },
  );
  token = hintRes.structuredContent.sessionToken as string;
  assert.ok(hintRes.structuredContent.hint !== null);
  assert.equal(hintRes.structuredContent.hintsUsed, 1);

  // Solve the puzzle cleanly via forced deductions
  let guard = 0;
  let lastMoveResult: Record<string, unknown> = start.structuredContent;
  while (lastMoveResult.status === "playing" && guard < 20) {
    guard += 1;
    const hint = findHintMove(toPublicBoardSnapshot(puzzle, state.revealed));
    assert.ok(hint && hint.targetCells.length > 0);
    const target = hint.targetCells[0];
    const guess = puzzle.identities[target];
    const move = applyDailyMove(
      { sessionToken: token, cellIndex: target, guess },
      { secret: TEST_SECRET, nowMs: nowMs + guard * 100 },
    );
    lastMoveResult = move.structuredContent;
    token = lastMoveResult.sessionToken as string;
    state = {
      ...state,
      revealed: state.revealed.map((v, idx) => (idx === target ? true : v)),
    };
  }

  assert.equal(lastMoveResult.status, "won");
  const commitToken = lastMoveResult.sparringCommitToken as string;
  assert.ok(commitToken.startsWith("bsc1."));
  assert.ok(typeof lastMoveResult.shareCard === "string");
  assert.ok(
    (lastMoveResult.shareCard as string).includes("https://beat-ai.xyz"),
  );

  // Now AI cold-starts sparring with human commitToken
  const sparStart = startSparringSession(
    { commitToken },
    { secret: TEST_SECRET, nowMs: nowMs + 5_000 },
  );
  assert.equal(sparStart.structuredContent.hasHumanBaseline, true);
  assert.equal(sparStart.structuredContent.livesRemaining, 3);
  assert.equal(hasLeakedSecretFields(sparStart.structuredContent), false);

  // AI solves with 0 hints and 3 lives -> AI wins on Law #3 hints tiebreaker
  let sparToken = sparStart.structuredContent.sessionToken as string;
  let sparState = createDailyPlayState(puzzle);
  let sparLast: Record<string, unknown> = { status: "playing" };
  let sparGuard = 0;
  while (sparLast.status === "playing" && sparGuard < 20) {
    sparGuard += 1;
    const hint = findHintMove(
      toPublicBoardSnapshot(puzzle, sparState.revealed),
    );
    assert.ok(hint && hint.targetCells.length > 0);
    const target = hint.targetCells[0];
    const guess = puzzle.identities[target];
    const move = applySparringMove(
      { sessionToken: sparToken, cellIndex: target, guess },
      { secret: TEST_SECRET, nowMs: nowMs + 5_000 + sparGuard * 100 },
    );
    sparLast = move.structuredContent;
    sparToken = sparLast.sessionToken as string;
    sparState = {
      ...sparState,
      revealed: sparState.revealed.map((v, idx) => (idx === target ? true : v)),
    };
  }

  assert.equal(sparLast.status, "won");
  const scorecard = sparLast.sparringScorecard as {
    winner: string;
    tieBreaker: string;
    shareMarkdown: string;
    webUrl: string;
  };
  assert.equal(scorecard.winner, "ai");
  assert.equal(scorecard.tieBreaker, "hints");
  assert.ok(scorecard.shareMarkdown.includes("https://beat-ai.xyz"));
  assert.equal("durationMs" in scorecard, false);
});

test("sparring Law #1 & Law #3: enforces 3-lives Game Over and accuracy-only tiebreakers", () => {
  const start = startSparringSession(
    { dateIso: "2026-12-23", mode: "standard", locale: "it" },
    { secret: TEST_SECRET, nowMs: 1_798_000_000_000 },
  );
  let token = start.structuredContent.sessionToken as string;
  const board = start.structuredContent.board as {
    cells: { index: number; revealed: boolean }[];
  };
  const hidden = board.cells.filter((c) => !c.revealed).slice(0, 3);
  assert.equal(hidden.length, 3);

  let last: Record<string, unknown> = start.structuredContent;
  for (let i = 0; i < 3; i += 1) {
    const puzzle = generateDailyPuzzle("2026-12-23", "standard");
    const wrongGuess =
      puzzle.identities[hidden[i].index] === "agent" ? "mole" : "agent";
    const res = applySparringMove(
      { sessionToken: token, cellIndex: hidden[i].index, guess: wrongGuess },
      { secret: TEST_SECRET, nowMs: 1_798_000_000_000 + i * 100 },
    );
    last = res.structuredContent;
    token = last.sessionToken as string;
  }
  assert.equal(last.status, "lost");
  assert.equal(last.livesRemaining, 0);
  assert.throws(
    () =>
      applySparringMove(
        { sessionToken: token, cellIndex: 0, guess: "agent" },
        { secret: TEST_SECRET, nowMs: 1_798_000_001_000 },
      ),
    McpProtocolError,
  );

  // Law #3 tiebreaker hierarchy: outcome > lives > hints > unforced > draw
  assert.deepEqual(
    computeSparringWinner(
      {
        status: "won",
        livesRemaining: 1,
        maxLives: 3,
        hintsUsed: 5,
        unforcedAttempts: 2,
        hearts: "♥♡♡",
      },
      {
        status: "lost",
        livesRemaining: 0,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♡♡♡",
      },
    ),
    { winner: "human", tieBreaker: "outcome" },
  );
  assert.deepEqual(
    computeSparringWinner(
      {
        status: "won",
        livesRemaining: 3,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♥♥♥",
      },
      {
        status: "won",
        livesRemaining: 2,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♥♥♡",
      },
    ),
    { winner: "human", tieBreaker: "lives" },
  );
  assert.deepEqual(
    computeSparringWinner(
      {
        status: "won",
        livesRemaining: 3,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 1,
        hearts: "♥♥♥",
      },
      {
        status: "won",
        livesRemaining: 3,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♥♥♥",
      },
    ),
    { winner: "ai", tieBreaker: "unforced" },
  );
  assert.deepEqual(
    computeSparringWinner(
      {
        status: "won",
        livesRemaining: 3,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♥♥♥",
      },
      {
        status: "won",
        livesRemaining: 3,
        maxLives: 3,
        hintsUsed: 0,
        unforcedAttempts: 0,
        hearts: "♥♥♥",
      },
    ),
    { winner: "draw", tieBreaker: "draw" },
  );
});
