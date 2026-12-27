import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { DailyMode } from "../engines/daily-deduction/types.ts";
import { PLAY_GAMES, type PlayGame } from "../engines/levels.ts";
import type { TrialChoiceId, TrialWager } from "../engines/trial/types.ts";
import {
  PUZZLE_LEVELS,
  SUPPORTED_LOCALES,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import {
  MAX_FUTURE_SKEW_MS,
  SESSION_TOKEN_PREFIX,
  SESSION_TOKEN_TTL_MS,
  SPARRING_COMMIT_PREFIX,
  SPARRING_COMMIT_TTL_MS,
  type DailySessionPayload,
  type SessionTokenPayload,
  type SolvedConnectionsGroup,
  type SparDailySessionPayload,
  type SparringCommitPayload,
  type SparringHumanBaseline,
  type TrialSessionPayload,
  type WeeklySessionPayload,
} from "./types.ts";

export {
  MAX_FUTURE_SKEW_MS,
  SESSION_TOKEN_PREFIX,
  SESSION_TOKEN_TTL_MS,
  SPARRING_COMMIT_PREFIX,
  SPARRING_COMMIT_TTL_MS,
};

const SESSION_DOMAIN = "beatai-mcp-session-v1" as const;
const SPARRING_COMMIT_DOMAIN = "beatai-sparring-commit-v1" as const;

const MAX_TOKEN_CHARS = 8_192;
const MAX_FIREWALL_SIMS = 1_024;
const UTF8_FATAL_DECODER = new TextDecoder("utf-8", { fatal: true });

const DAILY_SESSION_KEYS = new Set<string>([
  "v",
  "k",
  "d",
  "m",
  "loc",
  "r",
  "dp",
  "mc",
  "ro",
  "e",
  "h",
  "ua",
  "hc",
  "st",
  "iat",
]);
const SPAR_DAILY_SESSION_KEYS = new Set<string>([
  "v",
  "k",
  "sid",
  "d",
  "m",
  "loc",
  "r",
  "dp",
  "mc",
  "ro",
  "e",
  "h",
  "ua",
  "st",
  "hb",
  "iat",
]);
const BASELINE_KEYS = new Set<string>(["st", "lv", "hi", "ua"]);
const TRIAL_SESSION_KEYS = new Set<string>([
  "v",
  "k",
  "cid",
  "loc",
  "ch",
  "wg",
  "st",
  "iat",
]);
const WEEKLY_SESSION_KEYS = new Set<string>([
  "v",
  "k",
  "g",
  "lv",
  "loc",
  "pid",
  "st",
  "e",
  "sg",
  "th",
  "au",
  "tv",
  "fw",
  "gd",
  "pt",
  "tw",
  "su",
  "iat",
]);
const TOWER_KEYS = new Set<string>(["slotId", "towerType"]);
const SOLVED_GROUP_KEYS = new Set<string>(["category", "words", "tier"]);
const SPARRING_COMMIT_KEYS = new Set<string>([
  "v",
  "k",
  "d",
  "m",
  "loc",
  "st",
  "lv",
  "hi",
  "ua",
  "iat",
]);

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAILY_MODES = new Set<string>(["standard", "weekend-4x4", "bluff"]);
const LOCALES = new Set<string>(SUPPORTED_LOCALES);
const GAMES = new Set<string>(PLAY_GAMES);
const LEVELS = new Set<string>(PUZZLE_LEVELS);
const TRIAL_CHOICES = new Set<string>(["R", "F", "L1", "L2", "L3"]);

const GLOBAL_KEY = "__beataiMcpEphemeralSecret";

function isNonPlaceholderSecret(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length < 16) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("placeholder") ||
    lower.includes("your-project") ||
    lower.includes("example") ||
    lower.includes("dummy")
  ) {
    return false;
  }
  return true;
}

function loadOrCreateLocalHmacSecret(): string {
  const candidates = [
    join(homedir(), ".config", "beatai-arena", "local-hmac.key"),
    join(tmpdir(), "beatai-arena-local-hmac.key"),
  ];
  for (const keyPath of candidates) {
    try {
      if (existsSync(keyPath)) {
        const existing = readFileSync(keyPath, "utf8").trim();
        if (/^[0-9a-f]{64,}$/i.test(existing)) {
          return existing;
        }
      }
      const generated = randomBytes(32).toString("hex");
      mkdirSync(dirname(keyPath), { recursive: true, mode: 0o700 });
      try {
        writeFileSync(keyPath, generated, {
          encoding: "utf8",
          mode: 0o600,
          flag: "wx",
        });
        return generated;
      } catch (err) {
        if (
          err &&
          typeof err === "object" &&
          "code" in err &&
          err.code === "EEXIST"
        ) {
          const raced = readFileSync(keyPath, "utf8").trim();
          if (/^[0-9a-f]{64,}$/i.test(raced)) {
            return raced;
          }
        }
        writeFileSync(keyPath, generated, { encoding: "utf8", mode: 0o600 });
        return generated;
      }
    } catch {
      // Try next candidate path
    }
  }
  return randomBytes(32).toString("hex");
}

export function resolveMcpTokenSecret(override?: string): string {
  if (typeof override === "string" && override.length > 0) {
    return override;
  }
  if (isNonPlaceholderSecret(process.env.BEATAI_MCP_SECRET)) {
    return process.env.BEATAI_MCP_SECRET.trim();
  }
  if (isNonPlaceholderSecret(process.env.SUPABASE_SECRET_KEY)) {
    return process.env.SUPABASE_SECRET_KEY.trim();
  }
  const g = globalThis as Record<string, unknown>;
  if (typeof g[GLOBAL_KEY] !== "string" || g[GLOBAL_KEY].length < 32) {
    g[GLOBAL_KEY] = loadOrCreateLocalHmacSecret();
  }
  return g[GLOBAL_KEY] as string;
}

function deriveDomainKey(secret: string, domain: string): Buffer {
  return createHmac("sha256", secret).update(domain).digest();
}

function signEncodedPayload(
  prefix: string,
  encodedPayload: string,
  secret: string,
  domain: string,
): Buffer {
  return createHmac("sha256", deriveDomainKey(secret, domain))
    .update(`${prefix}.${encodedPayload}`)
    .digest();
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegInt(value: unknown, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

function isIntArray(
  value: unknown,
  maxLen: number,
  maxVal: number,
): value is number[] {
  if (!Array.isArray(value) || value.length > maxLen) return false;
  return value.every((item) => isNonNegInt(item, maxVal));
}

function hasOnlyAllowedKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
): boolean {
  for (const key of Object.getOwnPropertyNames(record)) {
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      !allowed.has(key)
    ) {
      return false;
    }
  }
  return true;
}

function parseBaseline(value: unknown): SparringHumanBaseline | null {
  if (!isPlainRecord(value) || !hasOnlyAllowedKeys(value, BASELINE_KEYS)) {
    return null;
  }
  if (
    (value.st !== "won" && value.st !== "lost") ||
    !isNonNegInt(value.lv, 3) ||
    !isNonNegInt(value.hi, 64) ||
    !isNonNegInt(value.ua, 64)
  ) {
    return null;
  }
  return {
    st: value.st,
    lv: value.lv,
    hi: value.hi,
    ua: value.ua,
  };
}

function validateSessionPayload(value: unknown): SessionTokenPayload | null {
  if (!isPlainRecord(value) || value.v !== 1) return null;
  if (typeof value.iat !== "number" || !Number.isFinite(value.iat)) return null;

  if (value.k === "daily") {
    if (
      !hasOnlyAllowedKeys(value, DAILY_SESSION_KEYS) ||
      typeof value.d !== "string" ||
      !DATE_ISO_RE.test(value.d) ||
      typeof value.m !== "string" ||
      !DAILY_MODES.has(value.m) ||
      typeof value.loc !== "string" ||
      !LOCALES.has(value.loc) ||
      !isNonNegInt(value.r, 0xffff) ||
      !isNonNegInt(value.dp, 0xffff) ||
      !isNonNegInt(value.mc, 0xffff) ||
      !isIntArray(value.ro, 16, 15) ||
      !isNonNegInt(value.e, 3) ||
      !isNonNegInt(value.h, 64) ||
      !isNonNegInt(value.ua, 64) ||
      !isIntArray(value.hc, 16, 15) ||
      (value.st !== "playing" && value.st !== "won" && value.st !== "lost")
    ) {
      return null;
    }
    const clean: DailySessionPayload = {
      v: 1,
      k: "daily",
      d: value.d,
      m: value.m as DailyMode,
      loc: value.loc as Locale,
      r: value.r,
      dp: value.dp,
      mc: value.mc,
      ro: [...value.ro],
      e: value.e,
      h: value.h,
      ua: value.ua,
      hc: [...value.hc],
      st: value.st,
      iat: value.iat,
    };
    return clean;
  }

  if (value.k === "spar-daily") {
    if (
      !hasOnlyAllowedKeys(value, SPAR_DAILY_SESSION_KEYS) ||
      typeof value.sid !== "string" ||
      value.sid.length < 4 ||
      value.sid.length > 48 ||
      typeof value.d !== "string" ||
      !DATE_ISO_RE.test(value.d) ||
      typeof value.m !== "string" ||
      !DAILY_MODES.has(value.m) ||
      typeof value.loc !== "string" ||
      !LOCALES.has(value.loc) ||
      !isNonNegInt(value.r, 0xffff) ||
      !isNonNegInt(value.dp, 0xffff) ||
      !isNonNegInt(value.mc, 0xffff) ||
      !isIntArray(value.ro, 16, 15) ||
      !isNonNegInt(value.e, 3) ||
      !isNonNegInt(value.h, 64) ||
      !isNonNegInt(value.ua, 64) ||
      (value.st !== "playing" && value.st !== "won" && value.st !== "lost")
    ) {
      return null;
    }
    let cleanHb: SparringHumanBaseline | null = null;
    if (value.hb !== null) {
      cleanHb = parseBaseline(value.hb);
      if (!cleanHb) return null;
    }
    const clean: SparDailySessionPayload = {
      v: 1,
      k: "spar-daily",
      sid: value.sid,
      d: value.d,
      m: value.m as DailyMode,
      loc: value.loc as Locale,
      r: value.r,
      dp: value.dp,
      mc: value.mc,
      ro: [...value.ro],
      e: value.e,
      h: value.h,
      ua: value.ua,
      st: value.st,
      hb: cleanHb,
      iat: value.iat,
    };
    return clean;
  }

  if (value.k === "trial") {
    if (
      !hasOnlyAllowedKeys(value, TRIAL_SESSION_KEYS) ||
      typeof value.cid !== "string" ||
      value.cid.length < 1 ||
      value.cid.length > 16 ||
      typeof value.loc !== "string" ||
      !LOCALES.has(value.loc) ||
      !Array.isArray(value.ch) ||
      value.ch.length > 5 ||
      !value.ch.every((c) => typeof c === "string" && TRIAL_CHOICES.has(c)) ||
      (value.wg !== 1 && value.wg !== 2 && value.wg !== 3) ||
      (value.st !== "playing" && value.st !== "won" && value.st !== "lost")
    ) {
      return null;
    }
    const clean: TrialSessionPayload = {
      v: 1,
      k: "trial",
      cid: value.cid,
      loc: value.loc as Locale,
      ch: [...(value.ch as TrialChoiceId[])],
      wg: value.wg,
      st: value.st,
      iat: value.iat,
    };
    return clean;
  }

  if (value.k === "weekly") {
    if (
      !hasOnlyAllowedKeys(value, WEEKLY_SESSION_KEYS) ||
      typeof value.g !== "string" ||
      !GAMES.has(value.g) ||
      typeof value.lv !== "string" ||
      !LEVELS.has(value.lv) ||
      typeof value.loc !== "string" ||
      !LOCALES.has(value.loc) ||
      (value.pid !== null && typeof value.pid !== "string") ||
      !isNonNegInt(value.e, 64) ||
      (value.st !== "playing" && value.st !== "won" && value.st !== "lost")
    ) {
      return null;
    }
    if (
      value.gd !== undefined &&
      (typeof value.gd !== "string" || !/^[0-9]{81}$/.test(value.gd))
    ) {
      return null;
    }
    if (
      value.fw !== undefined &&
      (!Array.isArray(value.fw) ||
        value.fw.length > 64 ||
        !value.fw.every((w) => typeof w === "string" && w.length <= 32))
    ) {
      return null;
    }
    if (
      value.th !== undefined &&
      (!Array.isArray(value.th) ||
        value.th.length > 32 ||
        !value.th.every((h) => typeof h === "string" && h.length <= 256))
    ) {
      return null;
    }
    if (
      value.tv !== undefined &&
      (!Array.isArray(value.tv) ||
        value.tv.length > 16 ||
        !value.tv.every((t) => typeof t === "string" && t.length <= 512))
    ) {
      return null;
    }
    if (value.au !== undefined && !isNonNegInt(value.au, 16)) return null;
    if (value.su !== undefined && !isNonNegInt(value.su, MAX_FIREWALL_SIMS)) {
      return null;
    }
    let cleanPt: (readonly [number, number])[] | undefined;
    if (value.pt !== undefined) {
      if (
        !Array.isArray(value.pt) ||
        value.pt.length > 64 ||
        !value.pt.every(
          (pair) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            isNonNegInt(pair[0], 12) &&
            isNonNegInt(pair[1], 12),
        )
      ) {
        return null;
      }
      cleanPt = (value.pt as [number, number][]).map(
        (pair) => [pair[0], pair[1]] as const,
      );
    }
    let cleanTw:
      | {
          readonly slotId: string;
          readonly towerType: "laser" | "slow" | "emp";
        }[]
      | undefined;
    if (value.tw !== undefined) {
      if (!Array.isArray(value.tw) || value.tw.length > 32) return null;
      cleanTw = [];
      for (const item of value.tw) {
        if (
          !isPlainRecord(item) ||
          !hasOnlyAllowedKeys(item, TOWER_KEYS) ||
          typeof item.slotId !== "string" ||
          (item.towerType !== "laser" &&
            item.towerType !== "slow" &&
            item.towerType !== "emp")
        ) {
          return null;
        }
        cleanTw.push({ slotId: item.slotId, towerType: item.towerType });
      }
    }
    let cleanSg: SolvedConnectionsGroup[] | undefined;
    if (value.sg !== undefined) {
      if (!Array.isArray(value.sg) || value.sg.length > 4) return null;
      cleanSg = [];
      for (const item of value.sg) {
        if (
          !isPlainRecord(item) ||
          !hasOnlyAllowedKeys(item, SOLVED_GROUP_KEYS) ||
          typeof item.category !== "string" ||
          !Array.isArray(item.words) ||
          item.words.length !== 4 ||
          !item.words.every((w) => typeof w === "string") ||
          (item.tier !== undefined &&
            item.tier !== null &&
            !isNonNegInt(item.tier, 16))
        ) {
          return null;
        }
        cleanSg.push({
          category: item.category,
          words: [...(item.words as string[])],
          ...(item.tier !== undefined ? { tier: item.tier } : {}),
        });
      }
    }
    const clean: WeeklySessionPayload = {
      v: 1,
      k: "weekly",
      g: value.g as PlayGame,
      lv: value.lv as PuzzleLevel,
      loc: value.loc as Locale,
      pid: value.pid,
      st: value.st,
      e: value.e,
      ...(cleanSg !== undefined ? { sg: cleanSg } : {}),
      ...(value.th !== undefined ? { th: [...(value.th as string[])] } : {}),
      ...(value.au !== undefined ? { au: value.au } : {}),
      ...(value.tv !== undefined ? { tv: [...(value.tv as string[])] } : {}),
      ...(value.fw !== undefined ? { fw: [...(value.fw as string[])] } : {}),
      ...(value.gd !== undefined ? { gd: value.gd } : {}),
      ...(cleanPt !== undefined ? { pt: cleanPt } : {}),
      ...(cleanTw !== undefined ? { tw: cleanTw } : {}),
      ...(value.su !== undefined ? { su: value.su } : {}),
      iat: value.iat,
    };
    return clean;
  }

  return null;
}

function validateSparringCommitPayload(
  value: unknown,
): SparringCommitPayload | null {
  if (!isPlainRecord(value)) return null;
  // Strict Zero-Leak allowlist: bsc1 may NEVER contain board cells, clues, or timing fields.
  if (!hasOnlyAllowedKeys(value, SPARRING_COMMIT_KEYS)) return null;
  if (
    value.v !== 1 ||
    value.k !== "daily" ||
    typeof value.d !== "string" ||
    !DATE_ISO_RE.test(value.d) ||
    typeof value.m !== "string" ||
    !DAILY_MODES.has(value.m) ||
    typeof value.loc !== "string" ||
    !LOCALES.has(value.loc) ||
    (value.st !== "won" && value.st !== "lost") ||
    !isNonNegInt(value.lv, 3) ||
    !isNonNegInt(value.hi, 64) ||
    !isNonNegInt(value.ua, 64) ||
    typeof value.iat !== "number" ||
    !Number.isFinite(value.iat)
  ) {
    return null;
  }
  return {
    v: 1,
    k: "daily",
    d: value.d,
    m: value.m as DailyMode,
    loc: value.loc as Locale,
    st: value.st,
    lv: value.lv,
    hi: value.hi,
    ua: value.ua,
    iat: value.iat,
  };
}

export type TokenVerifyResult<T> =
  | { readonly ok: true; readonly payload: T }
  | { readonly ok: false; readonly reason: string };

function verifySignedToken<T extends { readonly iat: number }>(
  rawToken: unknown,
  expectedPrefix: string,
  domain: string,
  ttlMs: number,
  validate: (parsed: unknown) => T | null,
  options?: { secret?: string; nowMs?: number },
): TokenVerifyResult<T> {
  if (
    typeof rawToken !== "string" ||
    rawToken.length === 0 ||
    rawToken.length > MAX_TOKEN_CHARS
  ) {
    return { ok: false, reason: "invalid-token-format" };
  }

  const parts = rawToken.split(".");
  if (parts.length !== 3) {
    return { ok: false, reason: "invalid-token-segments" };
  }

  const [prefix, encodedPayload, encodedSig] = parts;
  if (prefix !== expectedPrefix) {
    return { ok: false, reason: "wrong-token-prefix" };
  }
  if (
    !encodedPayload ||
    !encodedSig ||
    encodedPayload.length % 4 === 1 ||
    encodedSig.length % 4 === 1 ||
    !BASE64URL_RE.test(encodedPayload) ||
    !BASE64URL_RE.test(encodedSig)
  ) {
    return { ok: false, reason: "invalid-base64url" };
  }

  const secret = resolveMcpTokenSecret(options?.secret);
  const expectedSig = signEncodedPayload(
    prefix,
    encodedPayload,
    secret,
    domain,
  );
  const expectedEncodedSig = expectedSig.toString("base64url");

  if (
    encodedSig.length !== expectedEncodedSig.length ||
    !timingSafeEqual(
      Buffer.from(encodedSig, "utf8"),
      Buffer.from(expectedEncodedSig, "utf8"),
    )
  ) {
    return { ok: false, reason: "signature-mismatch" };
  }

  const payloadBuf = Buffer.from(encodedPayload, "base64url");
  if (payloadBuf.toString("base64url") !== encodedPayload) {
    return { ok: false, reason: "invalid-base64url" };
  }

  let parsed: unknown;
  try {
    const json = UTF8_FATAL_DECODER.decode(payloadBuf);
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, reason: "malformed-payload" };
  }

  const validated = validate(parsed);
  if (!validated) {
    return { ok: false, reason: "invalid-payload-schema" };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const iat = validated.iat;
  if (iat - nowMs > MAX_FUTURE_SKEW_MS) {
    return { ok: false, reason: "token-from-future" };
  }
  if (nowMs - iat > ttlMs) {
    return { ok: false, reason: "token-expired" };
  }

  return { ok: true, payload: validated };
}

export function signSessionToken(
  payload: SessionTokenPayload,
  options?: { secret?: string },
): string {
  const secret = resolveMcpTokenSecret(options?.secret);
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signEncodedPayload(
    SESSION_TOKEN_PREFIX,
    encodedPayload,
    secret,
    SESSION_DOMAIN,
  ).toString("base64url");
  return `${SESSION_TOKEN_PREFIX}.${encodedPayload}.${sig}`;
}

export function verifySessionToken(
  token: unknown,
  options?: { secret?: string; nowMs?: number },
): TokenVerifyResult<SessionTokenPayload> {
  return verifySignedToken(
    token,
    SESSION_TOKEN_PREFIX,
    SESSION_DOMAIN,
    SESSION_TOKEN_TTL_MS,
    validateSessionPayload,
    options,
  );
}

export function signSparringCommit(
  payload: SparringCommitPayload,
  options?: { secret?: string },
): string {
  const sanitized = validateSparringCommitPayload(payload);
  if (!sanitized) {
    throw new Error("Invalid sparring commitment payload");
  }
  const secret = resolveMcpTokenSecret(options?.secret);
  const encodedPayload = Buffer.from(
    JSON.stringify(sanitized),
    "utf8",
  ).toString("base64url");
  const sig = signEncodedPayload(
    SPARRING_COMMIT_PREFIX,
    encodedPayload,
    secret,
    SPARRING_COMMIT_DOMAIN,
  ).toString("base64url");
  return `${SPARRING_COMMIT_PREFIX}.${encodedPayload}.${sig}`;
}

export function verifySparringCommit(
  token: unknown,
  options?: { secret?: string; nowMs?: number },
): TokenVerifyResult<SparringCommitPayload> {
  return verifySignedToken(
    token,
    SPARRING_COMMIT_PREFIX,
    SPARRING_COMMIT_DOMAIN,
    SPARRING_COMMIT_TTL_MS,
    validateSparringCommitPayload,
    options,
  );
}

export type BurstRateLimitCheck = {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
};

export type BurstRateLimiter = {
  check(rawHint: string, nowMs?: number): BurstRateLimitCheck;
  reset(): void;
};

export function createBurstRateLimiter(config?: {
  windowMs?: number;
  maxRequests?: number;
  maxBuckets?: number;
}): BurstRateLimiter {
  const windowMs = config?.windowMs ?? 10_000;
  const maxRequests = config?.maxRequests ?? 60;
  const maxBuckets = config?.maxBuckets ?? 1_024;
  const ephemeralSalt = randomBytes(32);
  const buckets = new Map<string, number[]>();

  function bucketKey(rawHint: string): string {
    return createHmac("sha256", ephemeralSalt)
      .update(rawHint || "local")
      .digest("hex")
      .slice(0, 16);
  }

  function pruneExpired(nowMs: number): void {
    const cutoff = nowMs - windowMs;
    for (const [key, timestamps] of buckets) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else if (fresh.length !== timestamps.length) {
        buckets.set(key, fresh);
      }
    }
  }

  return {
    check(rawHint: string, nowMs: number = Date.now()): BurstRateLimitCheck {
      const key = bucketKey(rawHint);
      const cutoff = nowMs - windowMs;
      const existing = buckets.get(key);
      const active = existing ? existing.filter((ts) => ts > cutoff) : [];

      if (active.length >= maxRequests) {
        const oldest = active[0] ?? nowMs;
        const retryMs = Math.max(1_000, windowMs - (nowMs - oldest));
        buckets.set(key, active);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1_000)),
        };
      }

      if (!existing && buckets.size >= maxBuckets) {
        pruneExpired(nowMs);
        if (buckets.size >= maxBuckets) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }

      active.push(nowMs);
      buckets.set(key, active);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSeconds: 0,
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

export const sharedMcpBurstLimiter = createBurstRateLimiter({
  windowMs: 10_000,
  maxRequests: 60,
  maxBuckets: 1_024,
});

export function extractRateLimitHint(
  headers: Headers | Readonly<Record<string, string | string[] | undefined>>,
): string {
  const getHeader = (name: string): string | undefined => {
    if (headers instanceof Headers) {
      return headers.get(name) ?? undefined;
    }
    const raw = headers[name] ?? headers[name.toLowerCase()];
    if (Array.isArray(raw)) return raw[0];
    return raw;
  };
  const forwarded = getHeader("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeader("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}
