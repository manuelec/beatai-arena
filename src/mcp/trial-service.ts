import {
  DEFAULT_TRIAL_CASE_ID,
  buildTrialShareText,
  evaluateTrialStep,
  getTrialCaseById,
  getVerdictProfile,
  listTrialCases,
  roundTimeLimitSec,
  validChoicesForRound,
  type TrialChoiceId,
  type TrialRound,
  type TrialRoundResult,
  type TrialWager,
} from "../engines/trial/index.ts";
import { localizedAbsoluteUrl } from "../engines/types.ts";
import { resolveLocaleArg } from "../sparring/daily-render.ts";
import { signSessionToken } from "../sparring/session-token.ts";
import {
  JSONRPC_INVALID_PARAMS,
  McpProtocolError,
  type PublicTrialStep,
  type TrialSessionPayload,
} from "./protocol-types.ts";

export type TrialServiceOptions = {
  readonly secret?: string;
  readonly nowMs?: number;
};

/**
 * Strictly strips every spoiler field (`answer`, `isLie`, `note`, `verdictLine`,
 * `trapTag`, `sourceTitle`, `sourceUrl`) from a Processo round before submission.
 */
export function toPublicTrialStep(round: TrialRound): PublicTrialStep {
  if (round.kind === "inspect") {
    return {
      id: round.id,
      number: round.number,
      kind: "inspect",
      domain: round.domain,
      headline: round.headline,
      memoCode: round.memoCode,
      basePoints: round.basePoints,
      timeLimitSec: roundTimeLimitSec(round),
      validChoices: ["L1", "L2", "L3"],
      lines: round.lines.map((line) => ({
        id: line.id,
        text: line.text,
      })),
    };
  }

  return {
    id: round.id,
    number: round.number,
    kind: round.kind,
    domain: round.domain,
    claim: round.claim,
    basePoints: round.basePoints,
    timeLimitSec: roundTimeLimitSec(round),
    validChoices: ["R", "F"],
    ...(round.kind === "boss-wager"
      ? { wagerOptions: [1, 2, 3] as const }
      : {}),
  };
}

export function startTrialSession(
  args: { caseId?: unknown; locale?: unknown },
  options?: TrialServiceOptions,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  const locale = resolveLocaleArg(args.locale);
  const nowMs = options?.nowMs ?? Date.now();

  let caseId = DEFAULT_TRIAL_CASE_ID;
  if (args.caseId !== undefined) {
    if (typeof args.caseId !== "string" || args.caseId.trim().length === 0) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid caseId: expected non-empty string (e.g. '041', '042', '043').",
      );
    }
    const candidate = args.caseId.trim();
    if (!listTrialCases(locale).some((item) => item.id === candidate)) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Unknown trial caseId.",
      );
    }
    caseId = candidate;
  }

  const trialCase = getTrialCaseById(locale, caseId);
  const firstStep = toPublicTrialStep(trialCase.rounds[0]);
  const webUrl = localizedAbsoluteUrl(`/processo?c=${trialCase.id}`, locale);

  const tokenPayload: TrialSessionPayload = {
    v: 1,
    k: "trial",
    cid: trialCase.id,
    loc: locale,
    ch: [],
    wg: 1,
    st: "playing",
    iat: nowMs,
  };
  const sessionToken = signSessionToken(tokenPayload, {
    secret: options?.secret,
  });

  const text = [
    `BeatAI · Processo ${trialCase.code} — ${trialCase.title}`,
    trialCase.tagline,
    `Step 1/5 [${firstStep.domain}]: ${firstStep.kind === "inspect" ? firstStep.headline : firstStep.claim}`,
    `Play on web: ${webUrl}`,
  ].join("\n");

  return {
    structuredContent: {
      kind: "trial",
      caseId: trialCase.id,
      code: trialCase.code,
      locale,
      title: trialCase.title,
      tagline: trialCase.tagline,
      totalSteps: 5,
      stepIndex: 0,
      currentStep: firstStep,
      score: 0,
      streak: 0,
      sessionToken,
      webUrl,
    },
    text,
  };
}

export function handleTrialAction(
  payload: TrialSessionPayload,
  action: string,
  actionPayload: Record<string, unknown>,
  nowMs: number,
  secret?: string,
): {
  readonly structuredContent: Record<string, unknown>;
  readonly text: string;
} {
  if (
    action !== "submit_trial_choice" &&
    action !== "submit_trial_step" &&
    action !== "submit"
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Unsupported trial action.",
    );
  }
  if (payload.st !== "playing" || payload.ch.length >= 5) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      "Trial session is already complete.",
    );
  }

  const trialCase = getTrialCaseById(payload.loc, payload.cid);
  const stepIdx = payload.ch.length;
  const currentRound = trialCase.rounds[stepIdx];
  const validChoices = validChoicesForRound(currentRound);

  const rawChoice = actionPayload.choiceId ?? actionPayload.choice;
  if (
    typeof rawChoice !== "string" ||
    !validChoices.includes(rawChoice as TrialChoiceId)
  ) {
    throw new McpProtocolError(
      JSONRPC_INVALID_PARAMS,
      `Invalid choice for step ${stepIdx + 1}: expected one of ${validChoices.join(", ")}.`,
    );
  }
  const choiceId = rawChoice as TrialChoiceId;

  let wager: TrialWager = payload.wg;
  if (currentRound.kind === "boss-wager" && actionPayload.wager !== undefined) {
    if (
      actionPayload.wager !== 1 &&
      actionPayload.wager !== 2 &&
      actionPayload.wager !== 3
    ) {
      throw new McpProtocolError(
        JSONRPC_INVALID_PARAMS,
        "Invalid wager: expected 1, 2, or 3.",
      );
    }
    wager = actionPayload.wager;
  }

  let runningTotal = 0;
  let runningStreak = 0;
  let peakStreak = 0;
  let hits = 0;
  const results: TrialRoundResult[] = [];

  for (let i = 0; i < payload.ch.length; i += 1) {
    const res = evaluateTrialStep(
      trialCase.rounds[i],
      payload.ch[i],
      runningTotal,
      runningStreak,
      payload.wg,
      false,
    );
    runningTotal = res.totalAfter;
    runningStreak = res.streakAfter;
    peakStreak = Math.max(peakStreak, runningStreak);
    if (res.correct) hits += 1;
    results.push(res);
  }

  const stepResult = evaluateTrialStep(
    currentRound,
    choiceId,
    runningTotal,
    runningStreak,
    wager,
    false,
  );
  runningTotal = stepResult.totalAfter;
  runningStreak = stepResult.streakAfter;
  peakStreak = Math.max(peakStreak, runningStreak);
  if (stepResult.correct) hits += 1;
  results.push(stepResult);

  const nextChoices = [...payload.ch, choiceId];
  const finished = nextChoices.length === 5;
  const nextStatus: "playing" | "won" | "lost" = finished
    ? hits >= 3
      ? "won"
      : "lost"
    : "playing";

  const nextToken = signSessionToken(
    {
      v: 1,
      k: "trial",
      cid: payload.cid,
      loc: payload.loc,
      ch: nextChoices,
      wg: wager,
      st: nextStatus,
      iat: nowMs,
    },
    { secret },
  );

  const webUrl = localizedAbsoluteUrl(
    `/processo?c=${trialCase.id}`,
    payload.loc,
  );
  const nextStep = finished
    ? null
    : toPublicTrialStep(trialCase.rounds[nextChoices.length]);
  const verdictProfile = finished
    ? getVerdictProfile(hits, 5, payload.loc)
    : null;
  const shareCard = finished
    ? buildTrialShareText(
        payload.loc,
        trialCase,
        results,
        runningTotal,
        hits,
        0,
        "MCP",
      )
    : undefined;

  const feedback = `${stepResult.correct ? "✓" : "✕"} ${currentRound.verdictLine}`;

  return {
    structuredContent: {
      ok: stepResult.correct,
      status: nextStatus,
      feedback,
      state: {
        stepIndex: nextChoices.length,
        totalSteps: 5,
        score: runningTotal,
        streak: runningStreak,
        peakStreak,
        hits,
        lastStep: {
          roundNumber: stepResult.roundNumber,
          correct: stepResult.correct,
          choiceId: stepResult.choiceId,
          correctId: stepResult.correctId,
          pointsDelta: stepResult.pointsDelta,
          verdictLine: currentRound.verdictLine,
        },
        nextStep,
        verdictProfile,
      },
      sessionToken: nextToken,
      ...(shareCard ? { shareCard } : {}),
      webUrl,
    },
    text: shareCard ?? feedback,
  };
}
