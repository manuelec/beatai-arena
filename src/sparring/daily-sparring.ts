import { randomBytes } from "node:crypto";
import { cellCoord } from "../engines/daily-deduction/clues.ts";
import { generateDailyPuzzle } from "../engines/daily-deduction/generator.ts";
import {
  createDailyPlayState,
  requestClueHint,
  submitClassification,
} from "../engines/daily-deduction/play.ts";
import {
  findHintMove,
  toPublicBoardSnapshot,
} from "../engines/daily-deduction/solver.ts";
import type { DailyMode } from "../engines/daily-deduction/types.ts";
import { localizedAbsoluteUrl, type Locale } from "../engines/types.ts";
import {
  DAILY_COPY,
  buildDailyShareMarkdown,
  buildPublicDailyBoard,
  buildSparringScorecard,
  computeSparringWinner,
  formatSparringPrompt,
  maskFromBooleans,
  reconstructDailyState,
  renderDailyBoardMarkdown,
  renderHearts,
  resolveDailyModeArg,
  resolveLocaleArg,
  validateDateIso,
} from "./daily-render.ts";
import {
  signSessionToken,
  signSparringCommit,
  verifySessionToken,
  verifySparringCommit,
} from "./session-token.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type DailyHintPayload,
  type DailySessionPayload,
  type SparDailySessionPayload,
  type SparringHumanBaseline,
  type SparringScorecard,
} from "./types.ts";

export {
  buildPublicDailyBoard,
  computeSparringWinner,
  formatSparringPrompt,
  renderDailyBoardMarkdown,
  renderHearts,
  resolveDailyModeArg,
  resolveLocaleArg,
  validateDateIso,
};

export type DailyServiceOptions = {
  readonly secret?: string;
  readonly now?: Date;
  readonly nowMs?: number;
};

export function startDailySession(
  args: { dateIso?: unknown; mode?: unknown; locale?: unknown },
  options?: DailyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const now = options?.now ?? new Date();
  const nowMs = options?.nowMs ?? now.getTime();
  const locale = resolveLocaleArg(args.locale);
  const dateIso = validateDateIso(args.dateIso, now);
  const mode = resolveDailyModeArg(args.mode, dateIso);

  const puzzle = generateDailyPuzzle(dateIso, mode);
  const state = createDailyPlayState(puzzle);
  const board = buildPublicDailyBoard(puzzle, state.revealed, locale);
  const copy = DAILY_COPY[locale];
  const webUrl = localizedAbsoluteUrl("/quotidiano", locale);

  const tokenPayload: DailySessionPayload = {
    v: 1,
    k: "daily",
    d: dateIso,
    m: mode,
    loc: locale,
    r: maskFromBooleans(state.revealed),
    dp: maskFromBooleans(state.deducedByPlayer),
    mc: 0,
    ro: [...state.revealOrder],
    e: 0,
    h: 0,
    ua: 0,
    hc: [],
    st: "playing",
    iat: nowMs,
  };
  const sessionToken = signSessionToken(tokenPayload, {
    secret: options?.secret,
  });

  const rulesSummary =
    puzzle.truthRule === "mole-lies" ? copy.rulesBluff : copy.rulesStandard;

  const text = renderDailyBoardMarkdown({
    puzzle,
    board,
    livesRemaining: state.livesRemaining,
    status: state.status,
    locale,
    webUrl,
  });

  return {
    structuredContent: {
      dateIso,
      issueCode: puzzle.issueCode,
      mode,
      locale,
      status: state.status,
      livesRemaining: state.livesRemaining,
      mistakes: state.mistakes,
      hintsUsed: state.hintsUsed,
      unforcedAttempts: state.insufficientAttempts,
      board,
      activeClueCell: state.activeClueCell,
      sessionToken,
      rulesSummary,
      webUrl,
    },
    text,
  };
}

export function applyDailyMove(
  args: { sessionToken?: unknown; cellIndex?: unknown; guess?: unknown },
  options?: DailyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const nowMs = options?.nowMs ?? Date.now();
  const verified = verifySessionToken(args.sessionToken, {
    secret: options?.secret,
    nowMs,
  });
  if (!verified.ok || verified.payload.k !== "daily") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid or expired daily sessionToken.",
    );
  }

  const payload = verified.payload;
  const puzzle = generateDailyPuzzle(payload.d, payload.m);
  const totalCells = puzzle.cols * puzzle.rows;

  if (payload.st !== "playing") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Daily session is already complete.",
    );
  }
  if (
    typeof args.cellIndex !== "number" ||
    !Number.isInteger(args.cellIndex) ||
    args.cellIndex < 0 ||
    args.cellIndex >= totalCells
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `cellIndex must be an integer between 0 and ${totalCells - 1}.`,
    );
  }
  if (args.guess !== "agent" && args.guess !== "mole") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "guess must be 'agent' or 'mole'.",
    );
  }

  const prevState = reconstructDailyState(puzzle, payload);
  if (prevState.revealed[args.cellIndex]) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `Cell ${args.cellIndex} is already revealed.`,
    );
  }

  const nextState = submitClassification(
    prevState,
    puzzle,
    args.cellIndex,
    args.guess,
  );
  const outcome: "correct" | "wrong" | "unforced" =
    nextState.lastFeedback?.kind === "revealed" ||
    nextState.lastFeedback?.kind === "won"
      ? "correct"
      : nextState.insufficientAttempts > prevState.insufficientAttempts
        ? "unforced"
        : "wrong";

  const nextMistookMask =
    outcome === "correct" ? payload.mc : payload.mc | (1 << args.cellIndex);

  const board = buildPublicDailyBoard(puzzle, nextState.revealed, payload.loc);
  const webUrl = localizedAbsoluteUrl("/quotidiano", payload.loc);

  const nextTokenPayload: DailySessionPayload = {
    v: 1,
    k: "daily",
    d: payload.d,
    m: payload.m,
    loc: payload.loc,
    r: maskFromBooleans(nextState.revealed),
    dp: maskFromBooleans(nextState.deducedByPlayer),
    mc: nextMistookMask,
    ro: [...nextState.revealOrder],
    e: nextState.mistakes,
    h: nextState.hintsUsed,
    ua: nextState.insufficientAttempts,
    hc: [...nextState.hintClueCells],
    st: nextState.status,
    iat: nowMs,
  };
  const sessionToken = signSessionToken(nextTokenPayload, {
    secret: options?.secret,
  });

  let sparringCommitToken: string | undefined;
  let shareCard: string | undefined;
  if (nextState.status === "won" || nextState.status === "lost") {
    sparringCommitToken = signSparringCommit(
      {
        v: 1,
        k: "daily",
        d: payload.d,
        m: payload.m,
        loc: payload.loc,
        st: nextState.status,
        lv: nextState.livesRemaining,
        hi: nextState.hintsUsed,
        ua: nextState.insufficientAttempts,
        iat: nowMs,
      },
      { secret: options?.secret },
    );
    shareCard = buildDailyShareMarkdown(
      puzzle,
      nextState,
      nextMistookMask,
      payload.loc,
      webUrl,
    );
  }

  const text =
    shareCard ??
    renderDailyBoardMarkdown({
      puzzle,
      board,
      livesRemaining: nextState.livesRemaining,
      status: nextState.status,
      locale: payload.loc,
      webUrl,
    });

  return {
    structuredContent: {
      outcome,
      status: nextState.status,
      livesRemaining: nextState.livesRemaining,
      mistakes: nextState.mistakes,
      hintsUsed: nextState.hintsUsed,
      unforcedAttempts: nextState.insufficientAttempts,
      board,
      activeClueCell: nextState.activeClueCell,
      sessionToken,
      ...(sparringCommitToken ? { sparringCommitToken } : {}),
      ...(shareCard ? { shareCard } : {}),
      webUrl,
    },
    text,
  };
}

export function applyDailyHint(
  args: { sessionToken?: unknown },
  options?: DailyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const nowMs = options?.nowMs ?? Date.now();
  const verified = verifySessionToken(args.sessionToken, {
    secret: options?.secret,
    nowMs,
  });
  if (!verified.ok || verified.payload.k !== "daily") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid or expired daily sessionToken.",
    );
  }

  const payload = verified.payload;
  const puzzle = generateDailyPuzzle(payload.d, payload.m);
  const prevState = reconstructDailyState(puzzle, payload);
  const copy = DAILY_COPY[payload.loc];

  if (prevState.status !== "playing") {
    return {
      structuredContent: {
        status: prevState.status,
        hint: null,
        hintsUsed: prevState.hintsUsed,
        sessionToken: args.sessionToken as string,
      },
      text: prevState.status === "won" ? copy.wonBanner : copy.lostBanner,
    };
  }

  const rawHint = findHintMove(
    toPublicBoardSnapshot(puzzle, prevState.revealed),
  );
  const nextState = requestClueHint(prevState, puzzle);

  const nextTokenPayload: DailySessionPayload = {
    v: 1,
    k: "daily",
    d: payload.d,
    m: payload.m,
    loc: payload.loc,
    r: payload.r,
    dp: payload.dp,
    mc: payload.mc,
    ro: payload.ro,
    e: payload.e,
    h: nextState.hintsUsed,
    ua: payload.ua,
    hc: [...nextState.hintClueCells],
    st: nextState.status,
    iat: nowMs,
  };
  const sessionToken = signSessionToken(nextTokenPayload, {
    secret: options?.secret,
  });

  if (
    !rawHint ||
    rawHint.clueCells.length === 0 ||
    rawHint.targetCells.length === 0
  ) {
    return {
      structuredContent: {
        status: nextState.status,
        hint: null,
        hintsUsed: nextState.hintsUsed,
        sessionToken,
      },
      text: "No pending hint available.",
    };
  }

  const targetCell = rawHint.targetCells[0];
  const targetCoord = cellCoord(targetCell, puzzle.cols);
  const hintClueCoords = rawHint.clueCells.map((idx) =>
    cellCoord(idx, puzzle.cols),
  );
  const message =
    hintClueCoords.length > 1
      ? copy.hintMulti(hintClueCoords.join(" + "), targetCoord)
      : copy.hintSingle(hintClueCoords[0], targetCoord);

  const hint: DailyHintPayload = {
    targetCell,
    targetCoord,
    hintClueCells: [...rawHint.clueCells],
    hintClueCoords,
    message,
  };

  return {
    structuredContent: {
      status: nextState.status,
      hint,
      hintsUsed: nextState.hintsUsed,
      sessionToken,
    },
    text: message,
  };
}

export function startSparringSession(
  args: {
    commitToken?: unknown;
    dateIso?: unknown;
    mode?: unknown;
    locale?: unknown;
  },
  options?: DailyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const now = options?.now ?? new Date();
  const nowMs = options?.nowMs ?? now.getTime();

  let dateIso: string;
  let mode: DailyMode;
  let locale: Locale;
  let humanBaseline: SparringHumanBaseline | null = null;

  if (args.commitToken !== undefined && args.commitToken !== null) {
    const verified = verifySparringCommit(args.commitToken, {
      secret: options?.secret,
      nowMs,
    });
    if (!verified.ok) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        `Invalid or expired sparring commitToken (${verified.reason}).`,
      );
    }
    dateIso = verified.payload.d;
    mode = verified.payload.m;
    locale = verified.payload.loc;
    humanBaseline = {
      st: verified.payload.st,
      lv: verified.payload.lv,
      hi: verified.payload.hi,
      ua: verified.payload.ua,
    };
  } else {
    locale = resolveLocaleArg(args.locale);
    dateIso = validateDateIso(args.dateIso, now);
    mode = resolveDailyModeArg(args.mode, dateIso);
  }

  const puzzle = generateDailyPuzzle(dateIso, mode);
  const state = createDailyPlayState(puzzle);
  const board = buildPublicDailyBoard(puzzle, state.revealed, locale);
  const copy = DAILY_COPY[locale];
  const webUrl = localizedAbsoluteUrl("/quotidiano", locale);
  const sparringId = `sp_${randomBytes(6).toString("hex")}`;

  const tokenPayload: SparDailySessionPayload = {
    v: 1,
    k: "spar-daily",
    sid: sparringId,
    d: dateIso,
    m: mode,
    loc: locale,
    r: maskFromBooleans(state.revealed),
    dp: maskFromBooleans(state.deducedByPlayer),
    mc: 0,
    ro: [...state.revealOrder],
    e: 0,
    h: 0,
    ua: 0,
    st: "playing",
    hb: humanBaseline,
    iat: nowMs,
  };
  const sessionToken = signSessionToken(tokenPayload, {
    secret: options?.secret,
  });

  const text = renderDailyBoardMarkdown({
    puzzle,
    board,
    livesRemaining: state.livesRemaining,
    status: state.status,
    locale,
    webUrl,
    headline: `BeatAI · ${copy.sparringTitle} · ${copy.title} ${puzzle.issueCode} · ${renderHearts(state.livesRemaining)}`,
  });

  return {
    structuredContent: {
      sparringId,
      dateIso,
      issueCode: puzzle.issueCode,
      mode,
      locale,
      hasHumanBaseline: humanBaseline !== null,
      livesRemaining: state.livesRemaining,
      board,
      sessionToken,
      instructions: copy.sparringInstructions,
      webUrl,
    },
    text,
  };
}

export function applySparringMove(
  args: {
    sessionToken?: unknown;
    cellIndex?: unknown;
    guess?: unknown;
  },
  options?: DailyServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const nowMs = options?.nowMs ?? Date.now();
  const verified = verifySessionToken(args.sessionToken, {
    secret: options?.secret,
    nowMs,
  });
  if (!verified.ok || verified.payload.k !== "spar-daily") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Invalid or expired sparring sessionToken.",
    );
  }

  const payload = verified.payload;
  const puzzle = generateDailyPuzzle(payload.d, payload.m);
  const totalCells = puzzle.cols * puzzle.rows;

  if (payload.st !== "playing") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Sparring session is already complete.",
    );
  }
  if (
    typeof args.cellIndex !== "number" ||
    !Number.isInteger(args.cellIndex) ||
    args.cellIndex < 0 ||
    args.cellIndex >= totalCells
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `cellIndex must be an integer between 0 and ${totalCells - 1}.`,
    );
  }
  if (args.guess !== "agent" && args.guess !== "mole") {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "guess must be 'agent' or 'mole'.",
    );
  }

  const prevState = reconstructDailyState(puzzle, payload);
  if (prevState.revealed[args.cellIndex]) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `Cell ${args.cellIndex} is already revealed.`,
    );
  }

  const nextState = submitClassification(
    prevState,
    puzzle,
    args.cellIndex,
    args.guess,
  );

  const outcome: "correct" | "wrong" | "unforced" =
    nextState.lastFeedback?.kind === "revealed" ||
    nextState.lastFeedback?.kind === "won"
      ? "correct"
      : nextState.insufficientAttempts > prevState.insufficientAttempts
        ? "unforced"
        : "wrong";

  const nextMistookMask =
    outcome === "correct" ? payload.mc : payload.mc | (1 << args.cellIndex);

  const board = buildPublicDailyBoard(puzzle, nextState.revealed, payload.loc);
  const webUrl = localizedAbsoluteUrl("/quotidiano", payload.loc);

  const nextTokenPayload: SparDailySessionPayload = {
    v: 1,
    k: "spar-daily",
    sid: payload.sid,
    d: payload.d,
    m: payload.m,
    loc: payload.loc,
    r: maskFromBooleans(nextState.revealed),
    dp: maskFromBooleans(nextState.deducedByPlayer),
    mc: nextMistookMask,
    ro: [...nextState.revealOrder],
    e: nextState.mistakes,
    h: nextState.hintsUsed,
    ua: nextState.insufficientAttempts,
    st: nextState.status,
    hb: payload.hb,
    iat: nowMs,
  };
  const sessionToken = signSessionToken(nextTokenPayload, {
    secret: options?.secret,
  });

  let sparringScorecard: SparringScorecard | undefined;
  if (nextState.status === "won" || nextState.status === "lost") {
    sparringScorecard = buildSparringScorecard({
      sparringId: payload.sid,
      puzzle,
      state: nextState,
      mistookMask: nextMistookMask,
      locale: payload.loc,
      humanBaseline: payload.hb,
      webUrl,
    });
  }

  const copy = DAILY_COPY[payload.loc];
  const text =
    sparringScorecard?.shareMarkdown ??
    renderDailyBoardMarkdown({
      puzzle,
      board,
      livesRemaining: nextState.livesRemaining,
      status: nextState.status,
      locale: payload.loc,
      webUrl,
      headline: `BeatAI · ${copy.sparringTitle} · ${copy.title} ${puzzle.issueCode} · ${renderHearts(nextState.livesRemaining)}`,
    });

  return {
    structuredContent: {
      outcome,
      status: nextState.status,
      livesRemaining: nextState.livesRemaining,
      mistakes: nextState.mistakes,
      unforcedAttempts: nextState.insufficientAttempts,
      board,
      sessionToken,
      ...(sparringScorecard ? { sparringScorecard } : {}),
      webUrl,
    },
    text,
  };
}
