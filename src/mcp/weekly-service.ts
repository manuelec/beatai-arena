import { verifyArenaAnswer } from "../bridge/client.ts";
import type { BridgeClientOptions } from "../bridge/types.ts";
import {
  circuitRound,
  toPublicCircuitSpec,
} from "../engines/circuit-path/levels.ts";
import {
  FIREWALL_AUTHOR_MODEL,
  FIREWALL_JUDGE_MODEL,
  getFirewallLevelDefinition,
  toPublicFirewallLevel,
} from "../engines/firewall-defense/levels.ts";
import {
  PLAY_GAMES,
  canonicalGameHref,
  gameLimitMs,
  type PlayGame,
} from "../engines/levels.ts";
import { pointsForChallenge } from "../engines/scoring.ts";
import { generateSudoku } from "../engines/sudoku/generator.ts";
import { toPublicSudokuSpec } from "../engines/sudoku/index.ts";
import {
  PUZZLE_LEVELS,
  localizedAbsoluteUrl,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import {
  generateWeeklyWordGrid,
  toPublicWordGridSpec,
} from "../engines/word-grid/generator.ts";
import {
  CONNECTIONS_MAX_MISTAKES_BY_LEVEL,
  PRACTICE_AUTHOR_MODEL,
  PRACTICE_JUDGE_MODEL,
  getPublicPracticeConnections,
  getPublicPracticeReasoning,
  getPublicPracticeSequence,
  normalizeConnectionsWord,
} from "../practice/index.ts";
import { resolveLocaleArg } from "../sparring/daily-render.ts";
import {
  signSessionToken,
  verifySessionToken,
} from "../sparring/session-token.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type SanitizedCircuitPathRound,
  type SanitizedConnectionsRound,
  type SanitizedFirewallDefenseRound,
  type SanitizedReasoningRound,
  type SanitizedSequenceRound,
  type SanitizedSudokuRound,
  type SanitizedWeeklyRoundByGame,
  type SanitizedWordGridRound,
  type SolvedConnectionsGroup,
  type WeeklySessionPayload,
} from "./protocol-types.ts";
import {
  handleTrialAction,
  startTrialSession,
  toPublicTrialStep,
} from "./trial-service.ts";
import {
  handleLocalWeeklyAction,
  serializeSudokuGrid,
} from "./weekly-local-actions.ts";

export { startTrialSession, toPublicTrialStep };

const VALID_GAMES = new Set<string>(PLAY_GAMES);
const VALID_LEVELS = new Set<string>(PUZZLE_LEVELS);
const SUDOKU_SEEDS: Readonly<Record<PuzzleLevel, number>> = {
  base: 20261121,
  intermediate: 20261122,
  advanced: 20261123,
};
const WORD_GRID_SEED = 20261122;

export type WeeklyServiceOptions = BridgeClientOptions & {
  readonly secret?: string;
  readonly nowMs?: number;
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function loadSanitizedWordGrid(
  level: PuzzleLevel,
  locale: Locale,
): SanitizedWordGridRound {
  const generated = generateWeeklyWordGrid(locale, level, WORD_GRID_SEED);
  const spec = toPublicWordGridSpec(generated);
  return {
    grid: spec.grid,
    targetCount: spec.targetCount,
    minWordLength: spec.minWordLength,
    authorModel: PRACTICE_AUTHOR_MODEL,
    judgeModel: PRACTICE_JUDGE_MODEL,
  };
}

export function loadSanitizedSudoku(level: PuzzleLevel): SanitizedSudokuRound {
  const puzzle = generateSudoku({ seed: SUDOKU_SEEDS[level], level });
  const spec = toPublicSudokuSpec(puzzle);
  return {
    seed: spec.seed,
    givens: spec.givens,
    authorModel: "Solver deterministico",
    judgeModel: "Unicità Sudoku",
  };
}

export function loadSanitizedCircuitPath(
  level: PuzzleLevel,
): SanitizedCircuitPathRound {
  const round = circuitRound(level);
  const spec = toPublicCircuitSpec(round);
  return {
    width: spec.width,
    height: spec.height,
    walls: spec.walls,
    checkpoints: spec.checkpoints,
    seed: round.seed,
    level,
    authorModel: round.authorModel,
    judgeModel: round.judgeModel,
  };
}

export function loadSanitizedFirewall(
  level: PuzzleLevel,
): SanitizedFirewallDefenseRound {
  const def = getFirewallLevelDefinition(level);
  const pub = toPublicFirewallLevel(def);
  return {
    level: {
      ...pub,
      waves: pub.waves.map(({ groups, ...waveRest }) => ({
        ...waveRest,
        spawnGroups: groups,
      })),
    } as unknown as SanitizedFirewallDefenseRound["level"],
    authorModel: FIREWALL_AUTHOR_MODEL,
    judgeModel: FIREWALL_JUDGE_MODEL,
  };
}

export function loadSanitizedWeeklyRound<G extends PlayGame>(
  game: G,
  level: PuzzleLevel,
  locale: Locale,
): SanitizedWeeklyRoundByGame[G] {
  if (game === "sequence") {
    const pub = getPublicPracticeSequence(locale, level, 1);
    if (!pub) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        `Sequence round unavailable for ${locale}/${level}.`,
      );
    }
    const round: SanitizedSequenceRound = {
      puzzleId: pub.puzzleId,
      locale: pub.locale,
      domain: pub.domain,
      prompt: pub.prompt,
      items: pub.items,
      authorModel: pub.authorModel,
      judgeModel: pub.judgeModel,
    };
    return round as SanitizedWeeklyRoundByGame[G];
  }

  if (game === "connections") {
    const pub = getPublicPracticeConnections(locale, level, 1);
    if (!pub) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        `Connections round unavailable for ${locale}/${level}.`,
      );
    }
    const round: SanitizedConnectionsRound = {
      puzzleId: pub.puzzleId,
      locale: pub.locale,
      words: pub.words,
      maxMistakes: pub.maxMistakes,
      authorModel: pub.authorModel,
      judgeModel: pub.judgeModel,
    };
    return round as SanitizedWeeklyRoundByGame[G];
  }

  if (game === "ai-reasoning-error") {
    if (level === "base") {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Challenge 'ai-reasoning-error' is only available at 'intermediate' or 'advanced' levels.",
      );
    }
    const pub = getPublicPracticeReasoning(locale, level, 1);
    if (!pub) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        `Reasoning round unavailable for ${locale}/${level}.`,
      );
    }
    const round: SanitizedReasoningRound = {
      puzzleId: pub.puzzleId,
      locale: pub.locale,
      title: pub.title,
      scenario: pub.scenario,
      steps: pub.steps,
      aiConclusion: pub.aiConclusion,
      trapChoices: pub.trapChoices,
      authorModel: pub.authorModel,
      judgeModel: pub.judgeModel,
    };
    return round as SanitizedWeeklyRoundByGame[G];
  }

  if (game === "word-grid") {
    return loadSanitizedWordGrid(
      level,
      locale,
    ) as SanitizedWeeklyRoundByGame[G];
  }

  if (game === "sudoku") {
    return loadSanitizedSudoku(level) as SanitizedWeeklyRoundByGame[G];
  }

  if (game === "circuit-path") {
    return loadSanitizedCircuitPath(level) as SanitizedWeeklyRoundByGame[G];
  }

  return loadSanitizedFirewall(level) as SanitizedWeeklyRoundByGame[G];
}

export function startWeeklySession(
  args: { game?: unknown; level?: unknown; locale?: unknown },
  options?: WeeklyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  if (typeof args.game !== "string" || !VALID_GAMES.has(args.game)) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `Invalid game: expected one of ${PLAY_GAMES.join(", ")}.`,
    );
  }
  const game = args.game as PlayGame;

  const rawLevel = args.level ?? "intermediate";
  if (typeof rawLevel !== "string" || !VALID_LEVELS.has(rawLevel)) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid level: expected 'base', 'intermediate', or 'advanced'.",
    );
  }
  const level = rawLevel as PuzzleLevel;
  if (game === "ai-reasoning-error" && level === "base") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Challenge 'ai-reasoning-error' is only available at 'intermediate' or 'advanced' levels.",
    );
  }
  const locale = resolveLocaleArg(args.locale);
  const nowMs = options?.nowMs ?? Date.now();

  const round = loadSanitizedWeeklyRound(game, level, locale);
  const stakePoints = pointsForChallenge(game, level);
  const timeLimitMs = gameLimitMs(game, level);
  const webUrl = localizedAbsoluteUrl(canonicalGameHref(game, level), locale);
  const puzzleId =
    "puzzleId" in round && typeof round.puzzleId === "string"
      ? round.puzzleId
      : null;

  const firstCheckpoint =
    game === "circuit-path" && "checkpoints" in round
      ? round.checkpoints.find((c) => c.order === 1)
      : undefined;

  const basePayload: WeeklySessionPayload = {
    v: 1,
    k: "weekly",
    g: game,
    lv: level,
    loc: locale,
    pid: puzzleId,
    st: "playing",
    e: 0,
    ...(game === "connections" ? { sg: [], th: [] } : {}),
    ...(game === "ai-reasoning-error" ? { au: 0, tv: [] } : {}),
    ...(game === "word-grid" ? { fw: [] } : {}),
    ...(game === "sudoku" && "givens" in round
      ? { gd: serializeSudokuGrid(round.givens) }
      : {}),
    ...(game === "circuit-path"
      ? {
          pt: [[firstCheckpoint?.row ?? 0, firstCheckpoint?.col ?? 0] as const],
        }
      : {}),
    ...(game === "firewall-defense" ? { tw: [], su: 0 } : {}),
    iat: nowMs,
  };

  const sessionToken = signSessionToken(basePayload, {
    secret: options?.secret,
  });

  const text = [
    `BeatAI · ${game} (${level}, ${locale}) · Stake: +${stakePoints} pt`,
    `Author: ${round.authorModel} · Judge: ${round.judgeModel}`,
    `Play ranked on web: ${webUrl}`,
  ].join("\n");

  return {
    structuredContent: {
      kind: "weekly",
      game,
      level,
      locale,
      puzzleId,
      stakePoints,
      timeLimitMs,
      round,
      sessionToken,
      webUrl,
    },
    text,
  };
}

export async function applyWeeklyAction(
  args: { sessionToken?: unknown; action?: unknown; payload?: unknown },
  options?: WeeklyServiceOptions,
): Promise<{
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
}> {
  const nowMs = options?.nowMs ?? Date.now();
  const verified = verifySessionToken(args.sessionToken, {
    secret: options?.secret,
    nowMs,
  });
  if (
    !verified.ok ||
    (verified.payload.k !== "weekly" && verified.payload.k !== "trial")
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid or expired weekly/trial sessionToken.",
    );
  }
  if (typeof args.action !== "string" || args.action.length === 0) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "action must be a non-empty string.",
    );
  }
  if (!isPlainRecord(args.payload)) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "payload must be a JSON object.",
    );
  }
  const actionPayload = args.payload;

  if (verified.payload.k === "trial") {
    return handleTrialAction(
      verified.payload,
      args.action,
      actionPayload,
      nowMs,
      options?.secret,
    );
  }

  const session = verified.payload;
  if (session.st !== "playing") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Weekly session is already complete.",
    );
  }
  const webUrl = localizedAbsoluteUrl(
    canonicalGameHref(session.g, session.lv),
    session.loc,
  );

  if (session.g === "sequence") {
    if (
      args.action !== "submit_sequence" &&
      args.action !== "submit_answer" &&
      args.action !== "submit"
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid action for sequence.",
      );
    }
    if (
      typeof actionPayload.answer !== "string" ||
      actionPayload.answer.trim().length === 0
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "payload.answer must be a non-empty string.",
      );
    }
    const verify = await verifyArenaAnswer(
      {
        game: "sequence",
        puzzleId: session.pid,
        level: session.lv,
        locale: session.loc,
        answer: actionPayload.answer,
      },
      options,
    );
    if (!verify.ok || verify.game !== "sequence") {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        verify.ok ? "Verification mismatch." : verify.error,
      );
    }
    const nextStatus: "playing" | "won" | "lost" = verify.correct
      ? "won"
      : "lost";
    const nextToken = signSessionToken(
      { ...session, st: nextStatus, iat: nowMs },
      { secret: options?.secret },
    );
    const feedback = verify.correct
      ? "Sequence solved!"
      : "Incorrect sequence answer.";
    const shareCard = `BeatAI · sequence (${session.lv}, ${session.loc}) · ${verify.correct ? "SOLVED" : "MISSED"}\n${webUrl}`;
    return {
      structuredContent: {
        ok: verify.correct,
        status: nextStatus,
        feedback,
        state: { correct: verify.correct, source: verify.source },
        sessionToken: nextToken,
        shareCard,
        webUrl,
      },
      text: `${feedback}\n${webUrl}`,
    };
  }

  if (session.g === "connections") {
    if (
      args.action !== "submit_connections" &&
      args.action !== "submit_group" &&
      args.action !== "submit"
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid action for connections.",
      );
    }
    if (
      !Array.isArray(actionPayload.words) ||
      actionPayload.words.length !== 4 ||
      !actionPayload.words.every((w) => typeof w === "string")
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "payload.words must be an array of 4 strings.",
      );
    }

    const round = loadSanitizedWeeklyRound(
      "connections",
      session.lv,
      session.loc,
    );
    const allowedWords = new Set(
      round.words.map((w) => normalizeConnectionsWord(w)),
    );
    const solvedWords = new Set(
      (session.sg ?? []).flatMap((g) =>
        g.words.map((w) => normalizeConnectionsWord(w)),
      ),
    );
    const submittedNorm = (actionPayload.words as string[]).map((w) =>
      normalizeConnectionsWord(w),
    );
    if (
      new Set(submittedNorm).size !== 4 ||
      submittedNorm.some((w) => !allowedWords.has(w) || solvedWords.has(w))
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Selected words must be 4 distinct unsolved words from the active board.",
      );
    }

    const guessKey = [...submittedNorm].sort().join("|");
    const history = new Set(session.th ?? []);
    if (history.has(guessKey)) {
      const nextToken = signSessionToken(
        { ...session, iat: nowMs },
        { secret: options?.secret },
      );
      return {
        structuredContent: {
          ok: false,
          status: "playing",
          feedback: "Already tried that 4-word combination.",
          state: {
            solvedGroups: session.sg ?? [],
            mistakes: session.e,
            maxMistakes: CONNECTIONS_MAX_MISTAKES_BY_LEVEL[session.lv],
            notice: "duplicate-guess",
          },
          sessionToken: nextToken,
          webUrl,
        },
        text: "Already tried that 4-word combination.",
      };
    }

    const verify = await verifyArenaAnswer(
      {
        game: "connections",
        puzzleId: session.pid,
        level: session.lv,
        locale: session.loc,
        words: actionPayload.words as string[],
      },
      options,
    );
    if (!verify.ok || verify.game !== "connections") {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        verify.ok ? "Verification mismatch." : verify.error,
      );
    }

    const maxMistakes = CONNECTIONS_MAX_MISTAKES_BY_LEVEL[session.lv];
    const nextSolved: SolvedConnectionsGroup[] = [...(session.sg ?? [])];
    let nextMistakes = session.e;
    if (verify.matched && verify.groupLabel) {
      nextSolved.push({
        category: verify.groupLabel,
        words: [...(actionPayload.words as string[])],
        tier: verify.groupTier,
      });
    } else {
      nextMistakes += 1;
    }

    const nextHistory = [...history, guessKey];
    const nextStatus: "playing" | "won" | "lost" =
      nextSolved.length >= 4
        ? "won"
        : nextMistakes >= maxMistakes
          ? "lost"
          : "playing";

    const nextToken = signSessionToken(
      {
        ...session,
        e: nextMistakes,
        sg: nextSolved,
        th: nextHistory,
        st: nextStatus,
        iat: nowMs,
      },
      { secret: options?.secret },
    );

    const feedback = verify.matched
      ? `Matched group: ${verify.groupLabel ?? "Category"}`
      : verify.almost
        ? `One away! (${nextMistakes}/${maxMistakes} mistakes)`
        : `Not a group (${nextMistakes}/${maxMistakes} mistakes)`;

    const shareCard =
      nextStatus !== "playing"
        ? `BeatAI · connections (${session.lv}, ${session.loc}) · ${nextSolved.length}/4 groups · ${nextMistakes}/${maxMistakes} mistakes\n${webUrl}`
        : undefined;

    return {
      structuredContent: {
        ok: verify.matched,
        status: nextStatus,
        feedback,
        state: {
          matched: verify.matched,
          almost: verify.almost,
          groupLabel: verify.groupLabel,
          solvedGroups: nextSolved,
          mistakes: nextMistakes,
          maxMistakes,
        },
        sessionToken: nextToken,
        ...(shareCard ? { shareCard } : {}),
        webUrl,
      },
      text: shareCard ?? feedback,
    };
  }

  if (session.g === "ai-reasoning-error") {
    if (
      args.action !== "submit_reasoning" &&
      args.action !== "submit_verdict" &&
      args.action !== "submit"
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid action for ai-reasoning-error.",
      );
    }
    const stepIndex = actionPayload.stepIndex;
    const choice = actionPayload.choice;
    if (
      typeof stepIndex !== "number" ||
      !Number.isInteger(stepIndex) ||
      typeof choice !== "string" ||
      choice.length === 0
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "submit_reasoning requires integer stepIndex and string choice.",
      );
    }

    const round = loadSanitizedWeeklyRound(
      "ai-reasoning-error",
      session.lv,
      session.loc,
    );
    const stepNumbers = round.steps.map((s) => s.index);
    if (!stepNumbers.includes(stepIndex)) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        `stepIndex must be one of ${stepNumbers.join(", ")}.`,
      );
    }

    const verify = await verifyArenaAnswer(
      {
        game: "ai-reasoning-error",
        puzzleId: session.pid,
        level: session.lv,
        locale: session.loc,
        stepIndex,
        choice,
      },
      options,
    );
    if (!verify.ok || verify.game !== "ai-reasoning-error") {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        verify.ok ? "Verification mismatch." : verify.error,
      );
    }

    const nextAttempts = (session.au ?? 0) + 1;
    const nextMistakes = verify.correct ? session.e : session.e + 1;
    const nextStatus: "playing" | "won" | "lost" = verify.correct
      ? "won"
      : nextAttempts >= 2
        ? "lost"
        : "playing";

    const nextToken = signSessionToken(
      {
        ...session,
        au: nextAttempts,
        e: nextMistakes,
        st: nextStatus,
        iat: nowMs,
      },
      { secret: options?.secret },
    );

    const feedback = verify.correct
      ? "Flawed reasoning step & trap unmasked!"
      : verify.stepIsFlawed
        ? "Right step, wrong trap diagnosis."
        : "That step is valid — inspect the deduction again.";

    const shareCard =
      nextStatus !== "playing"
        ? `BeatAI · ai-reasoning-error (${session.lv}, ${session.loc}) · ${nextStatus.toUpperCase()}\n${webUrl}`
        : undefined;

    return {
      structuredContent: {
        ok: verify.correct,
        status: nextStatus,
        feedback,
        state: {
          correct: verify.correct,
          stepIsFlawed: verify.stepIsFlawed,
          attemptsUsed: nextAttempts,
          maxAttempts: 2,
        },
        sessionToken: nextToken,
        ...(shareCard ? { shareCard } : {}),
        webUrl,
      },
      text: shareCard ?? feedback,
    };
  }

  return handleLocalWeeklyAction(
    session,
    args.action,
    actionPayload,
    webUrl,
    nowMs,
    {
      secret: options?.secret,
      loadWordGrid: loadSanitizedWordGrid,
      loadSudoku: loadSanitizedSudoku,
      loadCircuitPath: loadSanitizedCircuitPath,
    },
  );
}
