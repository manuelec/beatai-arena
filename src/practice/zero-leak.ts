/**
 * Canonical recursive zero-leak detector shared across MIT practice projections,
 * the live `beat-ai.xyz` HTTP bridge, and anti-spoiler test suites.
 */

const ALWAYS_FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "solution",
  "answer",
  "answerHash",
  "groupHash",
  "verdictHash",
  "flawedStepIndex",
  "flawedStepHash",
  "correctTrapChoice",
  "referencePlacement",
  "identities",
  "isLie",
  "verdictLine",
  "user_id",
  "anonymous_id",
]);

const KNOWN_GAME_NAMES: ReadonlySet<string> = new Set([
  "connections",
  "circuit-path",
  "word-grid",
  "sequence",
  "ai-reasoning-error",
  "sudoku",
  "firewall-defense",
]);

type LeakContext = {
  readonly activeGame?: string;
  readonly inDaily: boolean;
  readonly inRoundOrVerify: boolean;
};

const ROOT_CONTEXT: LeakContext = {
  activeGame: undefined,
  inDaily: false,
  inRoundOrVerify: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isConnectionsObject(obj: Record<string, unknown>): boolean {
  if (obj.game === "connections") return true;
  if (
    typeof obj.puzzleId === "string" &&
    obj.puzzleId.trim().startsWith("practice:connections:")
  ) {
    return true;
  }
  return Array.isArray(obj.words) && typeof obj.maxMistakes === "number";
}

function isConnectionsGroupsArray(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.some(
    (entry) =>
      isRecord(entry) &&
      typeof entry.category === "string" &&
      Array.isArray(entry.words),
  );
}

function isCircuitObject(obj: Record<string, unknown>): boolean {
  if (obj.game === "circuit-path") return true;
  return (
    Array.isArray(obj.checkpoints) &&
    Array.isArray(obj.walls) &&
    typeof obj.width === "number" &&
    typeof obj.height === "number"
  );
}

function isWordGridObject(obj: Record<string, unknown>): boolean {
  if (obj.game === "word-grid") return true;
  return Array.isArray(obj.grid) && typeof obj.minWordLength === "number";
}

function isActiveTrialStepObject(obj: Record<string, unknown>): boolean {
  return (
    obj.kind === "swipe" || obj.kind === "inspect" || obj.kind === "boss-wager"
  );
}

function isDailyBoardOrCatalogObject(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.dateIso === "string" ||
    (typeof obj.gridWidth === "number" && typeof obj.gridHeight === "number") ||
    (typeof obj.cols === "number" && typeof obj.rows === "number")
  );
}

function isPublicPracticeRoundObject(obj: Record<string, unknown>): boolean {
  return (
    (obj.game === "sequence" ||
      obj.game === "connections" ||
      obj.game === "ai-reasoning-error") &&
    (typeof obj.puzzleId === "string" ||
      Array.isArray(obj.items) ||
      Array.isArray(obj.words) ||
      Array.isArray(obj.steps))
  );
}

function resolveObjectGame(
  obj: Record<string, unknown>,
  inherited?: string,
): string | undefined {
  if (typeof obj.game === "string" && KNOWN_GAME_NAMES.has(obj.game)) {
    return obj.game;
  }
  if (isConnectionsObject(obj)) return "connections";
  if (isCircuitObject(obj)) return "circuit-path";
  if (isWordGridObject(obj)) return "word-grid";
  if (typeof obj.puzzleId === "string") {
    const trimmed = obj.puzzleId.trim();
    if (trimmed.startsWith("practice:connections:")) return "connections";
    if (trimmed.startsWith("practice:sequence:")) return "sequence";
    if (trimmed.startsWith("practice:ai-reasoning-error:")) {
      return "ai-reasoning-error";
    }
  }
  return inherited;
}

function walkForLeaks(
  value: unknown,
  pathPrefix: string,
  seen: WeakSet<object>,
  leaks: string[],
  context: LeakContext,
): void {
  if (typeof value !== "object" || value === null) return;
  if (seen.has(value)) return;
  seen.add(value);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      walkForLeaks(value[i], `${pathPrefix}[${i}]`, seen, leaks, context);
    }
    return;
  }

  if (!isRecord(value)) return;

  const activeGame = resolveObjectGame(value, context.activeGame);
  const inDaily = context.inDaily || isDailyBoardOrCatalogObject(value);
  const inRoundOrVerify =
    context.inRoundOrVerify ||
    isPublicPracticeRoundObject(value) ||
    typeof value.puzzleId === "string" ||
    (typeof value.ok === "boolean" && typeof value.game === "string");
  const trialStepObj = isActiveTrialStepObject(value);

  const nextContext: LeakContext = {
    activeGame,
    inDaily,
    inRoundOrVerify,
  };

  for (const [key, nested] of Object.entries(value)) {
    const fieldPath = pathPrefix ? `${pathPrefix}.${key}` : key;

    if (ALWAYS_FORBIDDEN_KEYS.has(key) || key.endsWith("Hash")) {
      leaks.push(fieldPath);
      continue;
    }
    if (
      key === "groups" &&
      (activeGame === "connections" || isConnectionsGroupsArray(nested))
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (activeGame === "circuit-path" && key === "path") {
      leaks.push(fieldPath);
      continue;
    }
    if (
      activeGame === "word-grid" &&
      (key === "words" || key === "citedWords")
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (inDaily && key === "clues") {
      leaks.push(fieldPath);
      continue;
    }
    if (
      (inRoundOrVerify || activeGame === "word-grid") &&
      (key === "insight" || key === "explanation")
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (
      trialStepObj &&
      (key === "trapTag" ||
        key === "note" ||
        key === "sourceTitle" ||
        key === "sourceUrl")
    ) {
      leaks.push(fieldPath);
      continue;
    }

    // Check inspect lines nested inside active Trial steps for spoiler metadata
    if (trialStepObj && key === "lines" && Array.isArray(nested)) {
      for (let i = 0; i < nested.length; i += 1) {
        const line = nested[i];
        if (isRecord(line)) {
          for (const lineKey of Object.keys(line)) {
            if (
              ALWAYS_FORBIDDEN_KEYS.has(lineKey) ||
              lineKey.endsWith("Hash") ||
              lineKey === "note" ||
              lineKey === "sourceTitle" ||
              lineKey === "sourceUrl"
            ) {
              leaks.push(`${fieldPath}[${i}].${lineKey}`);
            }
          }
        }
      }
      continue;
    }

    const childContext: LeakContext = {
      activeGame: KNOWN_GAME_NAMES.has(key) ? key : nextContext.activeGame,
      inDaily: nextContext.inDaily || key === "daily",
      inRoundOrVerify:
        nextContext.inRoundOrVerify ||
        key === "rounds" ||
        key === "round" ||
        key === "result",
    };

    walkForLeaks(nested, fieldPath, seen, leaks, childContext);
  }
}

/**
 * Returns every dotted path inside `payload` that violates BeatAI Arena's
 * zero-leak anti-spoiler contract. Empty array means clean.
 */
export function findLeakedSecretFieldPaths(payload: unknown): string[] {
  const leaks: string[] = [];
  walkForLeaks(payload, "", new WeakSet<object>(), leaks, ROOT_CONTEXT);
  return leaks;
}

/**
 * Returns `true` if `payload` contains any forbidden solution, hash, or
 * unrevealed spoiler key at any nesting depth.
 */
export function hasLeakedSecretFields(payload: unknown): boolean {
  return findLeakedSecretFieldPaths(payload).length > 0;
}

/**
 * Throws an Error listing offending key paths if `payload` leaks any secret or
 * spoiler field.
 */
export function assertZeroLeakPublicPayload(
  payload: unknown,
  context = "public payload",
): void {
  const leaks = findLeakedSecretFieldPaths(payload);
  if (leaks.length > 0) {
    throw new Error(
      `Zero-leak violation in ${context}: forbidden fields detected (${leaks.join(", ")})`,
    );
  }
}
