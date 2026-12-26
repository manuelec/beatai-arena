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
  readonly activeGames: ReadonlySet<string>;
  readonly inDaily: boolean;
  readonly inUnrevealedDailyCell: boolean;
  readonly inRoundOrVerify: boolean;
  readonly inTrialStep: boolean;
};

const ROOT_CONTEXT: LeakContext = {
  activeGames: new Set(),
  inDaily: false,
  inUnrevealedDailyCell: false,
  inRoundOrVerify: false,
  inTrialStep: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeKnownGame(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return KNOWN_GAME_NAMES.has(trimmed) ? trimmed : null;
}

function isConnectionsObject(obj: Record<string, unknown>): boolean {
  if (normalizeKnownGame(obj.game) === "connections") return true;
  if (
    typeof obj.puzzleId === "string" &&
    obj.puzzleId.trim().startsWith("practice:connections:")
  ) {
    return true;
  }
  return (
    (Array.isArray(obj.words) && typeof obj.maxMistakes === "number") ||
    (typeof obj.matched === "boolean" && typeof obj.almost === "boolean")
  );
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
  if (normalizeKnownGame(obj.game) === "circuit-path") return true;
  return (
    Array.isArray(obj.checkpoints) &&
    Array.isArray(obj.walls) &&
    typeof obj.width === "number" &&
    typeof obj.height === "number"
  );
}

function isWordGridObject(obj: Record<string, unknown>): boolean {
  if (normalizeKnownGame(obj.game) === "word-grid") return true;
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

function isRoundOrVerifyObject(obj: Record<string, unknown>): boolean {
  if (isPublicPracticeRoundObject(obj)) return true;
  if (typeof obj.puzzleId === "string") return true;
  if (
    typeof obj.ok === "boolean" &&
    (typeof obj.game === "string" ||
      typeof obj.correct === "boolean" ||
      typeof obj.matched === "boolean" ||
      typeof obj.stepIsFlawed === "boolean")
  ) {
    return true;
  }
  return false;
}

function collectObjectGames(
  obj: Record<string, unknown>,
  inherited: ReadonlySet<string>,
): ReadonlySet<string> {
  const next = new Set(inherited);
  const explicitGame = normalizeKnownGame(obj.game);
  if (explicitGame) next.add(explicitGame);
  if (isConnectionsObject(obj)) next.add("connections");
  if (isCircuitObject(obj)) next.add("circuit-path");
  if (isWordGridObject(obj)) next.add("word-grid");
  if (typeof obj.puzzleId === "string") {
    const trimmed = obj.puzzleId.trim();
    if (trimmed.startsWith("practice:")) {
      const prefixGame = normalizeKnownGame(trimmed.split(":")[1]);
      if (prefixGame) next.add(prefixGame);
    }
  }
  return next;
}

function contextSignature(
  activeGames: ReadonlySet<string>,
  inDaily: boolean,
  inUnrevealedDailyCell: boolean,
  inRoundOrVerify: boolean,
  inTrialStep: boolean,
): string {
  const gamesKey =
    activeGames.size === 0
      ? ""
      : activeGames.size === 1
        ? [...activeGames][0]
        : [...activeGames].sort().join(",");
  return `${gamesKey}|${inDaily ? 1 : 0}${inUnrevealedDailyCell ? 1 : 0}${inRoundOrVerify ? 1 : 0}${inTrialStep ? 1 : 0}`;
}

function markVisited(
  seen: WeakMap<object, Set<string>>,
  value: object,
  sig: string,
): boolean {
  let visited = seen.get(value);
  if (visited?.has(sig)) return false;
  if (!visited) {
    visited = new Set<string>();
    seen.set(value, visited);
  }
  visited.add(sig);
  return true;
}

function walkForLeaks(
  value: unknown,
  pathPrefix: string,
  seen: WeakMap<object, Set<string>>,
  leaks: string[],
  context: LeakContext,
): void {
  if (typeof value !== "object" || value === null) return;

  if (Array.isArray(value)) {
    const arraySig = contextSignature(
      context.activeGames,
      context.inDaily,
      context.inUnrevealedDailyCell,
      context.inRoundOrVerify,
      context.inTrialStep,
    );
    if (!markVisited(seen, value, arraySig)) return;
    for (let i = 0; i < value.length; i += 1) {
      walkForLeaks(value[i], `${pathPrefix}[${i}]`, seen, leaks, context);
    }
    return;
  }

  if (!isRecord(value)) return;

  const activeGames = collectObjectGames(value, context.activeGames);
  const inDaily = context.inDaily || isDailyBoardOrCatalogObject(value);
  const inUnrevealedDailyCell =
    context.inUnrevealedDailyCell ||
    (value.revealed === false &&
      (inDaily || typeof value.callsign === "string"));
  const inRoundOrVerify =
    context.inRoundOrVerify || isRoundOrVerifyObject(value);
  const inTrialStep = context.inTrialStep || isActiveTrialStepObject(value);

  const objectSig = contextSignature(
    activeGames,
    inDaily,
    inUnrevealedDailyCell,
    inRoundOrVerify,
    inTrialStep,
  );
  if (!markVisited(seen, value, objectSig)) return;

  for (const [key, nested] of Object.entries(value)) {
    const fieldPath = pathPrefix ? `${pathPrefix}.${key}` : key;

    if (ALWAYS_FORBIDDEN_KEYS.has(key) || key.endsWith("Hash")) {
      leaks.push(fieldPath);
      continue;
    }
    if (
      key === "groups" &&
      (activeGames.has("connections") || isConnectionsGroupsArray(nested))
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (activeGames.has("circuit-path") && key === "path") {
      leaks.push(fieldPath);
      continue;
    }
    if (
      activeGames.has("word-grid") &&
      (key === "words" || key === "citedWords")
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (inDaily && key === "clues") {
      leaks.push(fieldPath);
      continue;
    }
    if (inUnrevealedDailyCell && (key === "identity" || key === "clue")) {
      leaks.push(fieldPath);
      continue;
    }
    if (
      (inRoundOrVerify || activeGames.has("word-grid")) &&
      (key === "insight" || key === "explanation")
    ) {
      leaks.push(fieldPath);
      continue;
    }
    if (
      inTrialStep &&
      (key === "trapTag" ||
        key === "note" ||
        key === "sourceTitle" ||
        key === "sourceUrl")
    ) {
      leaks.push(fieldPath);
      continue;
    }

    const childGames = KNOWN_GAME_NAMES.has(key)
      ? new Set([...activeGames, key])
      : activeGames;
    const childContext: LeakContext = {
      activeGames: childGames,
      inDaily: inDaily || key === "daily",
      inUnrevealedDailyCell,
      inRoundOrVerify:
        inRoundOrVerify ||
        key === "rounds" ||
        key === "round" ||
        key === "result",
      inTrialStep,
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
  walkForLeaks(
    payload,
    "",
    new WeakMap<object, Set<string>>(),
    leaks,
    ROOT_CONTEXT,
  );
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
