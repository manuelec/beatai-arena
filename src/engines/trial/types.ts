export type TrialLocale = "it" | "en" | "fr" | "es";

export type TrialChoiceId = "R" | "F" | "L1" | "L2" | "L3";

export type TrialWager = 1 | 2 | 3;

export type TrialSwipeAnswer = "real" | "fake";

export type TrialSwipeRound = {
  readonly id: string;
  readonly number: 1 | 2 | 3;
  readonly kind: "swipe";
  readonly image: string;
  readonly domain: string;
  readonly claim: string;
  readonly answer: TrialSwipeAnswer;
  readonly trapTag: string;
  readonly verdictLine: string;
  readonly sourceTitle?: string;
  readonly sourceUrl?: string;
  readonly basePoints: number;
};

export type TrialInspectLine = {
  readonly id: "L1" | "L2" | "L3";
  readonly text: string;
  readonly isLie: boolean;
  readonly note: string;
  readonly sourceTitle?: string;
  readonly sourceUrl?: string;
};

export type TrialInspectRound = {
  readonly id: string;
  readonly number: 4;
  readonly kind: "inspect";
  readonly image: string;
  readonly domain: string;
  readonly headline: string;
  readonly memoCode: string;
  readonly trapTag: string;
  readonly verdictLine: string;
  readonly lines: readonly [
    TrialInspectLine,
    TrialInspectLine,
    TrialInspectLine,
  ];
  readonly basePoints: number;
};

export type TrialBossRound = {
  readonly id: string;
  readonly number: 5;
  readonly kind: "boss-wager";
  readonly image: string;
  readonly domain: string;
  readonly claim: string;
  readonly answer: TrialSwipeAnswer;
  readonly trapTag: string;
  readonly verdictLine: string;
  readonly sourceTitle?: string;
  readonly sourceUrl?: string;
  readonly basePoints: number;
};

export type TrialRound = TrialSwipeRound | TrialInspectRound | TrialBossRound;

export type TrialCase = {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly tagline: string;
  readonly coverImage: string;
  readonly locale: TrialLocale;
  readonly rounds: readonly [
    TrialSwipeRound,
    TrialSwipeRound,
    TrialSwipeRound,
    TrialInspectRound,
    TrialBossRound,
  ];
};

export type TrialRoundResult = {
  readonly roundId: string;
  readonly roundNumber: number;
  readonly choiceId: TrialChoiceId;
  readonly correctId: TrialChoiceId;
  readonly correct: boolean;
  readonly timeout: boolean;
  readonly pointsDelta: number;
  readonly totalAfter: number;
  readonly streakAfter: number;
  readonly wager?: TrialWager;
  readonly trapTag: string;
};

export type TrialDuelPayload = {
  readonly version: 2;
  readonly caseId: string;
  readonly alias: string;
  readonly choices: readonly TrialChoiceId[];
  readonly wager: TrialWager;
  readonly score: number;
  readonly hits: number;
  readonly peakStreak: number;
  readonly elapsedSec: number;
};

export type TrialVerdictProfile = {
  readonly tier: string;
  readonly title: string;
  readonly stamp: string;
  readonly summary: string;
  readonly tone: "emerald" | "amber" | "crimson";
};

export type PublicTrialInspectLine = {
  readonly id: "L1" | "L2" | "L3";
  readonly text: string;
};

export type PublicTrialSwipeStep = {
  readonly id: string;
  readonly number: 1 | 2 | 3;
  readonly kind: "swipe";
  readonly image: string;
  readonly domain: string;
  readonly claim: string;
  readonly basePoints: number;
  readonly validChoices: readonly ["R", "F"];
  readonly timeLimitSec: number;
};

export type PublicTrialInspectStep = {
  readonly id: string;
  readonly number: 4;
  readonly kind: "inspect";
  readonly image: string;
  readonly domain: string;
  readonly headline: string;
  readonly memoCode: string;
  readonly lines: readonly [
    PublicTrialInspectLine,
    PublicTrialInspectLine,
    PublicTrialInspectLine,
  ];
  readonly basePoints: number;
  readonly validChoices: readonly ["L1", "L2", "L3"];
  readonly timeLimitSec: number;
};

export type PublicTrialBossStep = {
  readonly id: string;
  readonly number: 5;
  readonly kind: "boss-wager";
  readonly image: string;
  readonly domain: string;
  readonly claim: string;
  readonly basePoints: number;
  readonly validChoices: readonly ["R", "F"];
  readonly wagerOptions: readonly [1, 2, 3];
  readonly timeLimitSec: number;
};

export type PublicTrialStep =
  PublicTrialSwipeStep | PublicTrialInspectStep | PublicTrialBossStep;

export type PublicTrialCaseSummary = {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly tagline: string;
  readonly coverImage: string;
  readonly locale: TrialLocale;
  readonly totalSteps: number;
};

/** Safe post-submission reveal emitted only after the player submits an answer. */
export type TrialStepReveal = {
  readonly roundId: string;
  readonly correctId: TrialChoiceId;
  readonly trapTag: string;
  readonly verdictLine: string;
  readonly sourceTitle?: string;
  readonly sourceUrl?: string;
  readonly lineNotes?: readonly {
    readonly id: "L1" | "L2" | "L3";
    readonly isLie: boolean;
    readonly note: string;
    readonly sourceTitle?: string;
    readonly sourceUrl?: string;
  }[];
};
