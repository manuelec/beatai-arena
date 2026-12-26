import { DEFAULT_LOCALE, type Locale } from "../engines/types.ts";
import {
  checkPracticePuzzleIdForGame,
  hasLeakedSecretFields,
  verifyPracticeAnswer,
} from "../practice/index.ts";
import {
  publicationWeekForRomeDate,
  resolveBaseUrl,
  synthesizeOfflineCatalog,
} from "./offline-catalog.ts";
import { parseLiveCatalogPayload, parseLiveVerifyEnvelope } from "./parsers.ts";
import {
  DEFAULT_BEATAI_API_BASE_URL,
  DEFAULT_BRIDGE_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  MAX_VERIFY_BODY_BYTES,
  isRecord,
  isSupportedLocale,
  normalizeLocale,
  resolveBridgeTimeoutMs,
  type ArenaCatalog,
  type ArenaCatalogResult,
  type ArenaDailyCatalog,
  type ArenaScoreboard,
  type ArenaTrialCatalog,
  type ArenaVerifyRequest,
  type ArenaVerifyResponse,
  type ArenaWeeklyCatalogItem,
  type BridgeClientOptions,
  type CatalogFallbackReason,
} from "./types.ts";

export {
  DEFAULT_BEATAI_API_BASE_URL,
  DEFAULT_BRIDGE_TIMEOUT_MS,
  MAX_VERIFY_BODY_BYTES,
  publicationWeekForRomeDate,
  resolveBaseUrl,
  synthesizeOfflineCatalog,
  type ArenaCatalog,
  type ArenaCatalogResult,
  type ArenaDailyCatalog,
  type ArenaScoreboard,
  type ArenaTrialCatalog,
  type ArenaVerifyRequest,
  type ArenaVerifyResponse,
  type ArenaWeeklyCatalogItem,
  type BridgeClientOptions,
  type CatalogFallbackReason,
};

function isAbortError(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true;
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

async function cancelResponseBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // Ignore body cancellation errors on already closed or aborted streams
  }
}

/**
 * Fetches the public BeatAI Arena catalog from `GET /api/arena/catalog`.
 * Keeps the timeout timer active across BOTH headers and body read (preventing
 * Slowloris body hangs), runs a recursive zero-leak guard on every live payload,
 * and silently falls back to `synthesizeOfflineCatalog` on failure.
 */
export async function fetchArenaCatalog(
  options?: BridgeClientOptions & { readonly locale?: Locale },
): Promise<ArenaCatalogResult> {
  const locale = normalizeLocale(options?.locale);
  const now = options?.now ?? new Date();
  const fallbackCatalog = synthesizeOfflineCatalog(locale, now);

  if (options?.offline === true) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "offline-mode",
    };
  }

  const baseUrl = resolveBaseUrl(options?.baseUrl);
  if (!baseUrl) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "invalid-base-url",
    };
  }

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "network-error",
    };
  }

  const timeoutMs = resolveBridgeTimeoutMs(options?.timeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let parsed: unknown;
  try {
    let response: Response;
    try {
      response = await fetchImpl(
        `${baseUrl}/api/arena/catalog?locale=${encodeURIComponent(locale)}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "User-Agent": options?.userAgent ?? DEFAULT_USER_AGENT,
          },
          signal: controller.signal,
        },
      );
    } catch (error) {
      return {
        source: "offline",
        catalog: fallbackCatalog,
        fallbackReason: isAbortError(error, controller.signal)
          ? "timeout"
          : "network-error",
      };
    }

    if (!response.ok) {
      await cancelResponseBody(response);
      return {
        source: "offline",
        catalog: fallbackCatalog,
        fallbackReason: "http-error",
      };
    }

    try {
      parsed = await response.json();
    } catch (error) {
      await cancelResponseBody(response);
      return {
        source: "offline",
        catalog: fallbackCatalog,
        fallbackReason: isAbortError(error, controller.signal)
          ? "timeout"
          : "invalid-json",
      };
    }
  } finally {
    clearTimeout(timer);
  }

  if (hasLeakedSecretFields(parsed)) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "leak-detected",
    };
  }

  const normalized = parseLiveCatalogPayload(parsed, locale, fallbackCatalog);
  if (!normalized) {
    return {
      source: "offline",
      catalog: fallbackCatalog,
      fallbackReason: "invalid-schema",
    };
  }

  return {
    source: "live",
    catalog: normalized,
  };
}

function validateVerifyRequestBounds(
  request: ArenaVerifyRequest,
):
  | { readonly ok: true; readonly bodyText: string; readonly locale: Locale }
  | { readonly ok: false; readonly error: string } {
  let locale: Locale = DEFAULT_LOCALE;
  if (request.locale !== undefined && request.locale !== null) {
    if (!isSupportedLocale(request.locale)) {
      return { ok: false, error: "Invalid locale" };
    }
    locale = request.locale;
  }

  if (
    request.level !== "base" &&
    request.level !== "intermediate" &&
    request.level !== "advanced"
  ) {
    return { ok: false, error: "Invalid puzzle level" };
  }

  const basePayload: Record<string, unknown> = {
    game: request.game,
    level: request.level,
    locale,
    ...(request.puzzleId !== undefined && request.puzzleId !== null
      ? { puzzleId: request.puzzleId }
      : {}),
  };

  if (request.game === "sequence") {
    if (typeof request.answer !== "string" || request.answer.length > 256) {
      return { ok: false, error: "Invalid sequence answer" };
    }
    basePayload.answer = request.answer;
  } else if (request.game === "connections") {
    if (
      !Array.isArray(request.words) ||
      request.words.length > 16 ||
      request.words.some((w) => typeof w !== "string" || w.length > 128)
    ) {
      return { ok: false, error: "Invalid connections words" };
    }
    basePayload.words = [...request.words];
  } else if (request.game === "ai-reasoning-error") {
    if (request.level === "base") {
      return { ok: false, error: "Invalid reasoning level" };
    }
    if (
      typeof request.stepIndex !== "number" ||
      !Number.isInteger(request.stepIndex) ||
      request.stepIndex < 0 ||
      request.stepIndex > 64 ||
      typeof request.choice !== "string" ||
      request.choice.length > 512
    ) {
      return { ok: false, error: "Invalid reasoning verdict" };
    }
    basePayload.stepIndex = request.stepIndex;
    basePayload.choice = request.choice;
  } else {
    return { ok: false, error: "Unsupported game" };
  }

  const bodyText = JSON.stringify(basePayload);
  if (Buffer.byteLength(bodyText, "utf8") > MAX_VERIFY_BODY_BYTES) {
    return { ok: false, error: "Verify payload exceeds 16 KiB limit" };
  }
  return { ok: true, bodyText, locale };
}

function fallbackPracticeVerify(
  request: ArenaVerifyRequest,
  options?: BridgeClientOptions,
): ArenaVerifyResponse {
  const idCheck = checkPracticePuzzleIdForGame(request.puzzleId, request.game);
  if (idCheck.kind === "error") {
    return { ok: false, error: idCheck.error };
  }
  if (
    options?.strictRemoteId === true &&
    request.puzzleId &&
    idCheck.kind !== "match"
  ) {
    return { ok: false, error: "Remote verification unavailable" };
  }
  const local = verifyPracticeAnswer(request);
  if (!local.ok) return local;
  if (local.game === "sequence") {
    return {
      ok: true,
      game: "sequence",
      correct: local.correct,
      source: "practice",
    };
  }
  if (local.game === "connections") {
    return {
      ok: true,
      game: "connections",
      matched: local.matched,
      almost: local.almost,
      groupLabel: local.groupLabel,
      groupTier: local.groupTier,
      source: "practice",
    };
  }
  return {
    ok: true,
    game: "ai-reasoning-error",
    correct: local.correct,
    stepIsFlawed: local.stepIsFlawed,
    source: "practice",
  };
}

/**
 * Verifies a Sequence, Connections, or Reasoning submission either against local
 * MIT practice verifiers (`practice:*` or `offline: true`) or read-only against
 * `POST /api/arena/verify` with full-body timeout protection, zero-leak guarding,
 * and silent offline fallback.
 */
export async function verifyArenaAnswer(
  request: ArenaVerifyRequest,
  options?: BridgeClientOptions,
): Promise<ArenaVerifyResponse> {
  const checked = validateVerifyRequestBounds(request);
  if (!checked.ok) return checked;

  const idCheck = checkPracticePuzzleIdForGame(request.puzzleId, request.game);
  if (idCheck.kind === "error") {
    return { ok: false, error: idCheck.error };
  }
  if (options?.offline === true || idCheck.kind === "match") {
    return fallbackPracticeVerify(request, options);
  }

  const baseUrl = resolveBaseUrl(options?.baseUrl);
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (!baseUrl || typeof fetchImpl !== "function") {
    return fallbackPracticeVerify(request, options);
  }

  const timeoutMs = resolveBridgeTimeoutMs(options?.timeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let parsed: unknown;
  try {
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}/api/arena/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": options?.userAgent ?? DEFAULT_USER_AGENT,
        },
        body: checked.bodyText,
        signal: controller.signal,
      });
    } catch {
      return fallbackPracticeVerify(request, options);
    }

    if (response.status === 400) {
      try {
        const errBody = (await response.json()) as unknown;
        if (isRecord(errBody) && typeof errBody.error === "string") {
          return { ok: false, error: errBody.error };
        }
      } catch {
        await cancelResponseBody(response);
      }
      return { ok: false, error: "Invalid verification request" };
    }

    if (!response.ok) {
      await cancelResponseBody(response);
      return fallbackPracticeVerify(request, options);
    }

    try {
      parsed = await response.json();
    } catch {
      await cancelResponseBody(response);
      return fallbackPracticeVerify(request, options);
    }
  } finally {
    clearTimeout(timer);
  }

  if (
    hasLeakedSecretFields(parsed) ||
    hasLeakedSecretFields({ game: request.game, result: parsed })
  ) {
    return fallbackPracticeVerify(request, options);
  }

  const normalized = parseLiveVerifyEnvelope(request.game, parsed);
  if (!normalized) {
    return fallbackPracticeVerify(request, options);
  }

  return normalized;
}
