import type { PuzzleLevel } from "./types.ts";

/** Baseline countdown per tier (legacy reference; per-game limits use `gameLimitMs`). */
export const LEVEL_LIMIT_MS = {
  base: 2 * 60 * 1000,
  intermediate: 10 * 60 * 1000,
  advanced: 15 * 60 * 1000,
} as const satisfies Record<PuzzleLevel, number>;

/** Boss genre label ("Smaschera l'IA"). */
export const ADVANCED_GENRE = "errore nel ragionamento IA";

export type PlayGame =
  | "firewall-defense"
  | "circuit-path"
  | "ai-reasoning-error"
  | "word-grid"
  | "connections"
  | "sudoku"
  | "sequence";

export const PLAY_GAMES: readonly PlayGame[] = [
  "firewall-defense",
  "circuit-path",
  "ai-reasoning-error",
  "word-grid",
  "connections",
  "sudoku",
  "sequence",
];

export const GAME_ROUTE_SLUG: Readonly<Record<PlayGame, string>> = {
  "firewall-defense": "difesa-firewall",
  "circuit-path": "circuito-continuo",
  "ai-reasoning-error": "errore-ragionamento",
  "word-grid": "intreccio-parole",
  connections: "connessioni",
  sudoku: "sudoku",
  sequence: "sequenze",
};

const MIN = 60 * 1000;

/** Calibrated per-game countdown clocks across all 3 difficulty tiers. */
export const GAME_LIMIT_MS: Readonly<
  Record<PlayGame, Readonly<Record<PuzzleLevel, number>>>
> = {
  "firewall-defense": {
    base: 3 * MIN,
    intermediate: 6 * MIN,
    advanced: 8 * MIN,
  },
  "circuit-path": {
    base: 2 * MIN,
    intermediate: 4 * MIN,
    advanced: 6 * MIN,
  },
  "word-grid": {
    base: 2 * MIN,
    intermediate: 3 * MIN,
    advanced: 5 * MIN,
  },
  connections: {
    base: 3 * MIN,
    intermediate: 5 * MIN,
    advanced: 8 * MIN,
  },
  sudoku: {
    base: 5 * MIN,
    intermediate: 10 * MIN,
    advanced: 15 * MIN,
  },
  sequence: {
    base: 2 * MIN,
    intermediate: 3 * MIN,
    advanced: 5 * MIN,
  },
  "ai-reasoning-error": {
    base: 6 * MIN,
    intermediate: 6 * MIN,
    advanced: 10 * MIN,
  },
};

export function gameLimitMs(game: PlayGame, level: PuzzleLevel): number {
  return GAME_LIMIT_MS[game][level];
}

export function formatMinutesShort(ms: number): string {
  const mins = Math.max(1, Math.round(ms / MIN));
  return `${mins}m`;
}

export function formatMinutesItalian(ms: number): string {
  const mins = Math.max(1, Math.round(ms / MIN));
  return mins === 1 ? "1 minuto" : `${mins} minuti`;
}

/** Training rounds (`base`) never write to the public Humans vs AI scoreboard. */
export function isCompetitiveLevel(level: PuzzleLevel): boolean {
  return level !== "base";
}

export type LevelOption = {
  level: PuzzleLevel;
  slug: "base" | "intermedio" | "avanzato";
  label: "Allenamento" | "Medio" | "Difficile";
  limitMs: number;
  minutesLabel: string;
};

export const LEVEL_OPTIONS: readonly LevelOption[] = [
  {
    level: "base",
    slug: "base",
    label: "Allenamento",
    limitMs: LEVEL_LIMIT_MS.base,
    minutesLabel: "2–5 minuti",
  },
  {
    level: "intermediate",
    slug: "intermedio",
    label: "Medio",
    limitMs: LEVEL_LIMIT_MS.intermediate,
    minutesLabel: "3–10 minuti",
  },
  {
    level: "advanced",
    slug: "avanzato",
    label: "Difficile",
    limitMs: LEVEL_LIMIT_MS.advanced,
    minutesLabel: "5–15 minuti",
  },
];

const SLUG_TO_LEVEL: Record<string, PuzzleLevel> = {
  base: "base",
  intermedio: "intermediate",
  avanzato: "advanced",
};

export type ParsedLevel =
  | { status: "missing" }
  | { status: "invalid" }
  | { status: "chosen"; level: PuzzleLevel };

export function parseLevelParam(
  value: string | string[] | undefined,
): ParsedLevel {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === "") return { status: "missing" };
  const level = SLUG_TO_LEVEL[raw];
  if (!level) return { status: "invalid" };
  return { status: "chosen", level };
}

export function levelOption(level: PuzzleLevel): LevelOption {
  const option = LEVEL_OPTIONS.find((item) => item.level === level);
  if (!option) throw new Error("Unknown level");
  return option;
}

const ITALIAN_MINUTE_WORDS: Readonly<
  Record<number, { cap: string; lower: string; article: string }>
> = {
  1: { cap: "Un", lower: "un", article: "Il" },
  2: { cap: "Due", lower: "due", article: "I" },
  3: { cap: "Tre", lower: "tre", article: "I" },
  4: { cap: "Quattro", lower: "quattro", article: "I" },
  5: { cap: "Cinque", lower: "cinque", article: "I" },
  6: { cap: "Sei", lower: "sei", article: "I" },
  8: { cap: "Otto", lower: "otto", article: "Gli" },
  10: { cap: "Dieci", lower: "dieci", article: "I" },
  15: { cap: "Quindici", lower: "quindici", article: "I" },
  20: { cap: "Venti", lower: "venti", article: "I" },
};

export function clockCaption(limitMs: number): string {
  if (!Number.isFinite(limitMs) || limitMs <= 0) return "Tempo";
  const mins = Math.round(limitMs / MIN);
  if (mins * MIN !== limitMs) return "Tempo";
  if (mins === 1) return "Un minuto";
  const word = ITALIAN_MINUTE_WORDS[mins];
  return word ? `${word.cap} minuti` : `${mins} minuti`;
}

export function timeUpMessage(limitMs: number): string {
  if (!Number.isFinite(limitMs) || limitMs <= 0) return "Il tempo è finito.";
  const mins = Math.round(limitMs / MIN);
  if (mins * MIN !== limitMs) return "Il tempo è finito.";
  if (mins === 1) return "Il minuto è finito.";
  const word = ITALIAN_MINUTE_WORDS[mins];
  if (word) return `${word.article} ${word.lower} minuti sono finiti.`;
  return `I ${mins} minuti sono finiti.`;
}

export function unavailableMessage(
  genre: string | null,
  gameName: string,
): string {
  if (genre) return `Il genere è «${genre}» e non è ancora giocabile.`;
  return `${gameName} non è disponibile a questo livello.`;
}

export type PlayEntry =
  | {
      game: PlayGame;
      mode: "facilitated";
      showRules: true;
      limitMs: number;
    }
  | {
      game: PlayGame;
      mode: "generated";
      showRules: false;
      limitMs: number;
    }
  | {
      game: PlayGame;
      mode: "unavailable";
      showRules: false;
      limitMs: number;
      genre: string | null;
    };

export function playEntry(game: PlayGame, level: PuzzleLevel): PlayEntry {
  const limitMs = gameLimitMs(game, level);
  if (game === "ai-reasoning-error") {
    if (level === "intermediate" || level === "advanced") {
      return { game, mode: "generated", showRules: false, limitMs };
    }
    return {
      game,
      mode: "unavailable",
      showRules: false,
      limitMs,
      genre: null,
    };
  }
  if (level === "base") {
    return { game, mode: "facilitated", showRules: true, limitMs };
  }
  return { game, mode: "generated", showRules: false, limitMs };
}

export type DifficultyTierOption = {
  level: PuzzleLevel;
  slug: "base" | "intermedio" | "avanzato";
  href: string;
  minutesShort: string;
};

/** Canonical route href for a game + level (omits `?livello=intermedio` on the default tier). */
export function canonicalGameHref(game: PlayGame, level: PuzzleLevel): string {
  const route = GAME_ROUTE_SLUG[game];
  if (level === "intermediate") {
    return `/gioca/${route}`;
  }
  return `/gioca/${route}?livello=${levelOption(level).slug}`;
}

/** Playable difficulty tiers for a game, used by Home/Arena pills and the in-game switcher. */
export function difficultyOptionsFor(game: PlayGame): DifficultyTierOption[] {
  return LEVEL_OPTIONS.filter(
    (option) => playEntry(game, option.level).mode !== "unavailable",
  ).map((option) => ({
    level: option.level,
    slug: option.slug,
    href: canonicalGameHref(game, option.level),
    minutesShort: formatMinutesShort(gameLimitMs(game, option.level)),
  }));
}

export type MenuGame =
  | {
      game: PlayGame;
      name: string;
      playable: true;
      href: string;
      detail: string;
      badge?: string;
      limitMs: number;
    }
  | { game: PlayGame; name: string; playable: false; detail: string };

export type LevelMenu = {
  kind: "games";
  level: PuzzleLevel;
  games: readonly MenuGame[];
};

export const GAME_MENU_DETAILS: Readonly<
  Record<
    PlayGame,
    {
      name: string;
      badge: string;
      detail: Record<PuzzleLevel, string>;
    }
  >
> = {
  "firewall-defense": {
    name: "Difesa Firewall",
    badge: "Next-Gen",
    detail: {
      base: "Griglia 6×5: piazza 3 moduli (Laser + Rallentatore) e respingi le ondate IA in 3 minuti.",
      intermediate:
        "Doppio ingresso 7×6: 4 moduli (Laser, Rallentatore, EMP) e massimo 3 avvii in 6 minuti.",
      advanced:
        "Mappa 8×6 convergente ad alta pressione: 5 moduli, 4 ondate miste e solo 2 avvii in 8 minuti.",
    },
  },
  "circuit-path": {
    name: "Circuito Continuo",
    badge: "Next-Gen",
    detail: {
      base: "Scheda 5×5: collega i nodi 1→K con un solo gesto fluido illuminando ogni cella libera in 2 minuti.",
      intermediate:
        "Scheda 6×6 con barriere asimmetriche e bivi esca dell'IA: chiudi il cammino unico in 4 minuti.",
      advanced:
        "Scheda 7×7 asimmetrica ad alta complessità: un solo percorso hamiltoniano valido in 6 minuti.",
    },
  },
  "ai-reasoning-error": {
    name: "Smaschera l'IA",
    badge: "Boss",
    detail: {
      base: "Sfida Boss disponibile nei livelli competitivi Medio (6 min) e Difficile (10 min).",
      intermediate:
        "Caso in 4 passaggi: isola la fallacia logica nascosta e smonta la falsa pista del modello in 6 minuti.",
      advanced:
        "Dimostrazione in 5 passaggi: intercetta il bluff matematico e smaschera la falsa pista in 10 minuti.",
    },
  },
  "word-grid": {
    name: "Intreccio di parole",
    badge: "Parole & Logica",
    detail: {
      base: "Griglia 4×4: trascina su lettere adiacenti e trova 8 parole di almeno 3 lettere in 2 minuti.",
      intermediate:
        "Griglia 4×4 da 3 minuti: scova 12 parole valide di almeno 4 lettere senza aiuti.",
      advanced:
        "Griglia 4×4 ad alta densità: trova 18 parole di almeno 4 lettere entro 5 minuti.",
    },
  },
  connections: {
    name: "Connessioni",
    badge: "Parole & Logica",
    detail: {
      base: "Dividi 16 parole in 4 categorie segrete da 4 parole in 3 minuti, con al massimo 4 errori.",
      intermediate:
        "Smonta polisensi e falsi amici dell'IA ricomponendo i 4 gruppi in 5 minuti.",
      advanced:
        "4 categorie criptiche con trappole trasversali e solo 3 errori di margine in 8 minuti.",
    },
  },
  sudoku: {
    name: "Sudoku",
    badge: "Classico",
    detail: {
      base: "Griglia 9×9 di allenamento da 41 indizi a soluzione unica: risolvibile per esclusione in 5 minuti.",
      intermediate:
        "Griglia 9×9 competitiva da 33 indizi: deduzione su singoli nascosti e intersezioni in 10 minuti.",
      advanced:
        "Griglia 9×9 esperto da 27 indizi: coppie e deduzione profonda certificata in 15 minuti.",
    },
  },
  sequence: {
    name: "Sequenze",
    badge: "Classico",
    detail: {
      base: "Decifra la progressione a differenze regolari e trova il termine mancante in 2 minuti.",
      intermediate:
        "Spezza una legge composta a due livelli e blocca l'incognita entro 3 minuti.",
      advanced:
        "Progressione non lineare del terzo ordine: isola l'invariante matematico in 5 minuti.",
    },
  },
};

export function gamesFor(level: PuzzleLevel): LevelMenu {
  const games: MenuGame[] = [];

  for (const game of PLAY_GAMES) {
    const entry = playEntry(game, level);
    if (entry.mode === "unavailable") continue;
    const meta = GAME_MENU_DETAILS[game];
    games.push({
      game,
      name: meta.name,
      playable: true,
      href: canonicalGameHref(game, level),
      detail: meta.detail[level],
      badge: meta.badge,
      limitMs: entry.limitMs,
    });
  }

  return {
    kind: "games",
    level,
    games,
  };
}
