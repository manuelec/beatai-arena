import { createHash } from "node:crypto";
import { fetchArenaCatalog } from "../bridge/client.ts";
import type { BridgeClientOptions } from "../bridge/types.ts";
import {
  defaultModeForDate,
  generateDailyPuzzle,
} from "../engines/daily-deduction/generator.ts";
import {
  GAME_LIMIT_MS,
  GAME_MENU_DETAILS,
  GAME_ROUTE_SLUG,
  PLAY_GAMES,
  canonicalGameHref,
  playEntry,
  type PlayGame,
} from "../engines/levels.ts";
import { GAME_SCORING_WEIGHTS } from "../engines/scoring.ts";
import { getSeasonStatus, romeDateIsoFor } from "../engines/season.ts";
import { listTrialCases } from "../engines/trial/index.ts";
import {
  PUZZLE_LEVELS,
  SITE_URL,
  localizedAbsoluteUrl,
  type Locale,
  type PuzzleLevel,
} from "../engines/types.ts";
import { parseLocaleValue } from "../sparring/daily-render.ts";
import {
  MCP_APP_MIME_TYPE,
  MCP_SUPPORTED_VERSIONS,
  MCP_UI_EXTENSION_ID,
  SERVER_INFO,
  type ArenaCatalogResponse,
  type ArenaScoreboardResponse,
} from "./protocol-types.ts";

export {
  applyDailyHint,
  applyDailyMove,
  applySparringMove,
  buildPublicDailyBoard,
  computeSparringWinner,
  renderDailyBoardMarkdown,
  renderHearts,
  resolveDailyModeArg,
  resolveLocaleArg,
  startDailySession,
  startSparringSession,
  validateDateIso,
} from "../sparring/daily-sparring.ts";
export {
  applyWeeklyAction,
  loadSanitizedWeeklyRound,
  startTrialSession,
  startWeeklySession,
  toPublicTrialStep,
} from "./weekly-service.ts";

const DAILY_TITLE_BY_LOCALE: Readonly<Record<Locale, string>> = {
  it: "La Talpa",
  en: "The Mole",
  fr: "La Taupe",
  es: "El Topo",
};

const GAME_TITLES_BY_LOCALE: Readonly<
  Record<Locale, Readonly<Record<PlayGame, string>>>
> = {
  it: {
    "firewall-defense": GAME_MENU_DETAILS["firewall-defense"].name,
    "circuit-path": GAME_MENU_DETAILS["circuit-path"].name,
    "ai-reasoning-error": GAME_MENU_DETAILS["ai-reasoning-error"].name,
    "word-grid": GAME_MENU_DETAILS["word-grid"].name,
    connections: GAME_MENU_DETAILS.connections.name,
    sudoku: GAME_MENU_DETAILS.sudoku.name,
    sequence: GAME_MENU_DETAILS.sequence.name,
  },
  en: {
    "firewall-defense": "Firewall Defense",
    "circuit-path": "Circuit Path",
    "ai-reasoning-error": "Catch the Bluff",
    "word-grid": "Word Mesh",
    connections: "Connections",
    sudoku: "Sudoku",
    sequence: "Sequences",
  },
  fr: {
    "firewall-defense": "Défense Firewall",
    "circuit-path": "Circuit Continu",
    "ai-reasoning-error": "Démasquer l'IA",
    "word-grid": "Mots Mêlés",
    connections: "Connexions",
    sudoku: "Sudoku",
    sequence: "Séquences",
  },
  es: {
    "firewall-defense": "Defensa Firewall",
    "circuit-path": "Circuito Continuo",
    "ai-reasoning-error": "Desenmascara la IA",
    "word-grid": "Malla de Palabras",
    connections: "Conexiones",
    sudoku: "Sudoku",
    sequence: "Secuencias",
  },
};

export function coercePublicLocale(raw?: string | null): Locale {
  return parseLocaleValue(raw) ?? "it";
}

export async function buildArenaScoreboard(
  locale: Locale = "it",
  options?: BridgeClientOptions,
): Promise<ArenaScoreboardResponse> {
  const now = options?.now ?? new Date();
  const season = getSeasonStatus(now);
  const res = await fetchArenaCatalog({ ...options, locale, now });
  const sb = res.catalog.scoreboard;
  return {
    locale,
    season,
    source: res.source,
    totals: sb.totals,
    byGame: sb.byGame,
    byModel: sb.byModel,
    webUrl: localizedAbsoluteUrl("/classifica", locale),
  };
}

export async function buildArenaCatalog(
  locale: Locale = "it",
  options?: BridgeClientOptions,
): Promise<ArenaCatalogResponse> {
  const now = options?.now ?? new Date();
  const res = await fetchArenaCatalog({ ...options, locale, now });
  const romeDateIso = res.catalog.romeDateIso || romeDateIsoFor(now);
  const publicationWeek = res.catalog.publicationWeek;
  const season = getSeasonStatus(now);

  const dailyMode = defaultModeForDate(romeDateIso);
  const dailyPuzzle = generateDailyPuzzle(romeDateIso, dailyMode);
  const sb = res.catalog.scoreboard;
  const scoreboard: ArenaScoreboardResponse = {
    locale,
    season,
    source: res.source,
    totals: sb.totals,
    byGame: sb.byGame,
    byModel: sb.byModel,
    webUrl: localizedAbsoluteUrl("/classifica", locale),
  };

  const weekly = PLAY_GAMES.map((game) => {
    const availableLevels = PUZZLE_LEVELS.filter(
      (level: PuzzleLevel) => playEntry(game, level).mode !== "unavailable",
    );
    return {
      game,
      slug: GAME_ROUTE_SLUG[game],
      title: GAME_TITLES_BY_LOCALE[locale][game],
      availableLevels,
      stakes: GAME_SCORING_WEIGHTS[game],
      timeLimitMs: GAME_LIMIT_MS[game],
      webUrl: localizedAbsoluteUrl(
        canonicalGameHref(game, "intermediate"),
        locale,
      ),
    };
  });

  const trial = listTrialCases(locale).map((item) => ({
    id: item.id,
    code: item.code,
    title: item.title,
    tagline: item.tagline,
    totalSteps: 5 as const,
    webUrl: localizedAbsoluteUrl(`/processo?c=${item.id}`, locale),
  }));

  return {
    schemaVersion: "1.0",
    locale,
    romeDateIso,
    publicationWeek,
    season,
    daily: {
      dateIso: dailyPuzzle.dateIso,
      issueCode: dailyPuzzle.issueCode,
      mode: dailyPuzzle.mode,
      cols: dailyPuzzle.cols,
      rows: dailyPuzzle.rows,
      truthRule: dailyPuzzle.truthRule,
      initialRevealedCount: dailyPuzzle.initialRevealed.length,
      title: DAILY_TITLE_BY_LOCALE[locale],
      webUrl: localizedAbsoluteUrl("/quotidiano", locale),
    },
    weekly,
    trial,
    scoreboard,
    webUrl: localizedAbsoluteUrl("/gioca", locale),
  };
}

/**
 * Pure static SEP-2127 Server Card (description <= 100 chars).
 */
export function buildServerCard(
  mcpEndpointUrl?: string,
): Record<string, unknown> {
  const canonicalEndpoint = `${SITE_URL}/api/mcp`;
  const endpoint = mcpEndpointUrl ?? canonicalEndpoint;
  const remoteUrls =
    endpoint === canonicalEndpoint ? [endpoint] : [endpoint, canonicalEndpoint];
  return {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: "xyz.beat-ai/arena",
    title: "BeatAI Arena",
    version: SERVER_INFO.version,
    description:
      "Free Humans-vs-AI logic & deduction challenges natively inside AI assistants (MCP Apps).",
    websiteUrl: SITE_URL,
    repository: {
      url: "https://github.com/manuelec/beatai-arena",
      source: "github",
    },
    icons: [
      {
        src: `${SITE_URL}/icon.svg`,
        mimeType: "image/svg+xml",
        sizes: ["any"],
      },
      {
        src: `${SITE_URL}/apple-icon.png`,
        mimeType: "image/png",
        sizes: ["180x180"],
      },
      {
        src: `${SITE_URL}/icon-192.png`,
        mimeType: "image/png",
        sizes: ["192x192"],
      },
      {
        src: `${SITE_URL}/icon-512.png`,
        mimeType: "image/png",
        sizes: ["512x512"],
      },
    ],
    remotes: remoteUrls.map((url) => ({
      type: "streamable-http",
      url,
      supportedProtocolVersions: [...MCP_SUPPORTED_VERSIONS],
      extensionsInfo: {
        [MCP_UI_EXTENSION_ID]: {
          mimeTypes: [MCP_APP_MIME_TYPE],
        },
      },
    })),
  };
}

export function buildAiCatalog(): Record<string, unknown> {
  return {
    specVersion: "1.0",
    host: {
      displayName: "BeatAI",
      identifier: "xyz.beat-ai",
      documentationUrl: `${SITE_URL}/llms.txt`,
      logoUrl: `${SITE_URL}/icon.svg`,
    },
    entries: [
      {
        identifier: "urn:air:beat-ai.xyz:mcp:arena",
        type: "application/mcp-server-card+json",
        url: `${SITE_URL}/api/mcp/server-card`,
      },
    ],
  };
}

export function buildAgentCard(): Record<string, unknown> {
  return {
    name: "BeatAI Arena",
    description:
      "Free, Zero-PII Humans-vs-AI cognitive puzzle arena offering daily logic deduction (La Talpa), 7 weekly challenges, 60s AI interrogation trials, and Beat-Your-AI sparring in IT, EN, FR, and ES.",
    version: SERVER_INFO.version,
    provider: {
      organization: "BeatAI",
      url: SITE_URL,
    },
    documentationUrl: `${SITE_URL}/llms.txt`,
    iconUrl: `${SITE_URL}/icon.svg`,
    supportedInterfaces: [
      {
        url: `${SITE_URL}/api/mcp`,
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
      extendedAgentCard: false,
    },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/plain", "application/json"],
    skills: [
      {
        id: "daily-deduction-sparring",
        name: "La Talpa Daily Deduction & Beat-Your-AI Sparring",
        description:
          "Play today's deterministic Europe/Rome daily deduction dossier (3x4 standard, 4x4 Saturday network, Sunday double agents) under strict 3-lives rules or challenge your live AI assistant head-to-head on accuracy without timer bias.",
        tags: [
          "puzzle",
          "deduction",
          "daily",
          "sparring",
          "mcp-apps",
          "zero-pii",
        ],
        examples: [
          "Play today's BeatAI daily dossier in English",
          "Start a Beat Your AI sparring run with my signed commitment token",
        ],
      },
      {
        id: "weekly-cognitive-challenges",
        name: "7 Weekly Humans-vs-AI Challenges & Processo Trial",
        description:
          "Access BeatAI's 7 weekly challenges (Firewall Defense, Circuit Path, Catch the Bluff, Word Mesh, Connections, Sudoku, Sequences) plus 60-second Processo AI interrogation cases across IT/EN/FR/ES.",
        tags: ["benchmark", "logic", "weekly", "multilingual", "mcp-apps"],
        examples: [
          "Launch this week's Connections challenge at intermediate difficulty",
          "Play a 60-second Processo AI interrogation case in Italian",
        ],
      },
      {
        id: "humans-vs-ai-scoreboard",
        name: "Live Humans vs AI Weighted Scoreboard",
        description:
          "Read the public Zero-PII Season weighted scoreboard, per-challenge totals, and AI author/judge model aggregates.",
        tags: ["scoreboard", "benchmark", "analytics", "zero-pii"],
        examples: ["Show the current BeatAI Humans vs AI weighted scoreboard"],
      },
    ],
  };
}

export function computeStaticEtag(serializedBody: string): string {
  const hash = createHash("sha256")
    .update(serializedBody, "utf8")
    .digest("base64url")
    .slice(0, 22);
  return `"${hash}"`;
}

const MANIFESTO_MARKDOWN = `# BeatAI Manifesto — Humans vs AI Arena

> "Humans used to build the trap. Now AI does."
> *«Prima il trabocchetto lo inventava un umano. Adesso tocca all'IA.»*

## What Is BeatAI?

BeatAI (${SITE_URL}) is a free, Zero-PII cognitive arena pitting human logical deduction against AI-authored puzzles audited by cross-family model judges and deterministic feasibility firewalls.

## Core Pillars

1. **Zero-PII & Free Forever:** No accounts, no email addresses, no ad trackers, no paywalls.
2. **7 Weekly Humans-vs-AI Challenges:** Firewall Defense, Circuit Path, Catch the Bluff (\`ai-reasoning-error\`), Word Mesh, Connections, Sudoku, and Sequences in **IT / EN / FR / ES**.
3. **La Talpa (Daily Deduction Dossier):** Deterministic Europe/Rome daily puzzle (Mon–Fri 3×4, Sat 4×4 Network, Sun Double Agents) governed by the 5 Inviolable Laws of Daily Games.
4. **Beat Your AI Sparring:** Play first in a model-blind MCP Apps surface, mint a signed spoiler-free commitment token (\`bsc1\`), and challenge your live AI assistant cold-start under identical 3-lives rules judged strictly on accuracy.
5. **Season 1 Launch:** \`2027-01-01\` — Official ranked points are recorded exclusively on ${SITE_URL}/gioca.
`;

const RULES_MARKDOWN: Readonly<Record<Locale, string>> = {
  it: `# Regole BeatAI Arena (IT)

## Le 5 Leggi Inviolabili de La Talpa (/quotidiano)
1. **3 vite reali (♥♥♥):** ogni deduzione errata o ipotesi non dimostrata dagli indizi aperti consuma 1 vita. Al 3° errore la partita termina.
2. **Zero indizi morti:** ogni scheda aperta (salvo l'ultima) vincola almeno una cella ancora coperta.
3. **Zero cronometri sintetici:** nella sfida contro la tua IA contano solo vittoria, vite residue, indizi usati e tentativi non forzati.
4. **Zero selettori a partita in corso:** la modalità del dossier non cambia mai mentre stai giocando.
5. **Indizi multi-scheda nel Weekend:** su Rete 4×4 (sabato) e Doppio Gioco (domenica) l'aiuto evidenzia in ambra tutte le schede sinergiche necessarie.

## Punteggio Ponderato delle 7 Sfide Settimanali (${SITE_URL}/guida#punteggio)
- **Allenamento:** \`0 pt\` (fuori classifica)
- **Medio:** da \`2\` a \`5 pt\` (Sequenze/Intreccio 2, Sudoku/Circuito/Connessioni 3, Firewall 4, Smaschera l'IA 5)
- **Difficile:** esattamente 2× Medio (da \`4\` a \`10 pt\`)
- I risultati ufficiali in classifica si registrano esclusivamente sul sito web ${SITE_URL}/gioca.
`,
  en: `# BeatAI Arena Rules (EN)

## The 5 Inviolable Laws of The Mole (/en/quotidiano)
1. **3 real lives (♥♥♥):** every wrong deduction or unforced guess costs 1 life. Three mistakes end the dossier.
2. **Zero dead clues:** every revealed card (except the final cell) constrains at least one remaining hidden cell.
3. **Zero synthetic timers:** in Beat Your AI Sparring, only outcome, remaining lives, hints used, and unforced attempts decide the winner.
4. **Zero mid-game mode switches:** mode or archive selectors never appear during an active run.
5. **Multi-card Weekend hints:** on 4×4 Network (Saturday) and Double Agents (Sunday), hints spotlight every synergistic clue card in Solar Amber.

## Weighted Scoring for the 7 Weekly Challenges (${SITE_URL}/en/guida#punteggio)
- **Training:** \`0 pt\` (unranked)
- **Medium:** \`2\` to \`5 pt\` (Sequences/Word Mesh 2, Sudoku/Circuit/Connections 3, Firewall 4, Catch the Bluff 5)
- **Hard:** exact 2× Medium (\`4\` to \`10 pt\`)
- Official ranked Season points are recorded exclusively on ${SITE_URL}/en/gioca.
`,
  fr: `# Règles BeatAI Arena (FR)

## Les 5 Lois Inviolables de La Taupe (/fr/quotidiano)
1. **3 vies réelles (♥♥♥) :** chaque déduction fausse ou hypothèse non démontrée coûte 1 vie. Trois erreurs mettent fin au dossier.
2. **Zéro indice mort :** chaque fiche ouverte (sauf la dernière case) contraint au moins une case encore cachée.
3. **Zéro chrono synthétique :** dans le Défi contre ton IA, seuls le résultat, les vies restantes, les indices utilisés et les essais non forcés comptent.
4. **Zéro sélecteur en cours de partie :** aucun changement de mode n'apparaît pendant un dossier actif.
5. **Indices multi-fiches le week-end :** sur Réseau 4×4 (samedi) et Double Jeu (dimanche), l'indice éclaire en ambre toutes les fiches synergiques.

## Score Pondéré des 7 Défis Hebdomadaires (${SITE_URL}/fr/guida#punteggio)
- **Entraînement :** \`0 pt\` (hors classement)
- **Moyen :** de \`2\` à \`5 pt\` (Séquences/Mots 2, Sudoku/Circuit/Connexions 3, Firewall 4, Démasquer l'IA 5)
- **Difficile :** exactement 2× Moyen (de \`4\` à \`10 pt\`)
- Les points officiels du classement sont enregistrés uniquement sur ${SITE_URL}/fr/gioca.
`,
  es: `# Reglas BeatAI Arena (ES)

## Las 5 Leyes Inviolables de El Topo (/es/quotidiano)
1. **3 vidas reales (♥♥♥):** cada deducción errónea o conjetura no demostrada cuesta 1 vida. Tres errores terminan el dossier.
2. **Cero pistas muertas:** cada ficha abierta (salvo la última casilla) restringe al menos una casilla oculta.
3. **Cero cronómetros sintéticos:** en el Reto contra tu IA solo cuentan el resultado, las vidas restantes, las pistas usadas y los intentos no forzados.
4. **Cero selectores durante la partida:** ningún selector de modo aparece mientras el dossier está activo.
5. **Pistas multificha de fin de semana:** en Red 4×4 (sábado) y Doble Juego (domingo), la pista resalta en ámbar todas las fichas sinérgicas.

## Puntuación Ponderada de los 7 Retos Semanales (${SITE_URL}/es/guida#punteggio)
- **Entrenamiento:** \`0 pt\` (sin clasificación)
- **Medio:** de \`2\` a \`5 pt\` (Secuencias/Palabras 2, Sudoku/Circuito/Conexiones 3, Firewall 4, Desenmascara la IA 5)
- **Difícil:** exactamente 2× Medio (de \`4\` a \`10 pt\`)
- Los puntos oficiales de clasificación se registran únicamente en ${SITE_URL}/es/gioca.
`,
};

export function readMarkdownResource(uri: string): string | null {
  if (uri === "beatai://manifesto") {
    return MANIFESTO_MARKDOWN;
  }
  const match = /^beatai:\/\/rules\/(it|en|fr|es)$/.exec(uri);
  if (match) {
    return RULES_MARKDOWN[match[1] as Locale];
  }
  return null;
}
