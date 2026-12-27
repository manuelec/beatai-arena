import type { Locale } from "../engines/types.ts";
import type { TuiGame } from "./types.ts";

export type TuiCopy = {
  readonly commandsLabel: string;
  readonly promptLabel: string;
  readonly wonLabel: string;
  readonly lostLabel: string;
  readonly invalidCommand: string;
  readonly quitMessage: string;
  readonly livesLabel: string;
  readonly commitLabel: string;
  readonly explanationLabel: string;
  readonly gameTitles: Readonly<Record<TuiGame, string>>;
};

export const TUI_COPY: Readonly<Record<Locale, TuiCopy>> = {
  it: {
    commandsLabel: "Comandi",
    promptLabel: "beatai>",
    wonLabel: "VITTORIA",
    lostLabel: "SCONFITTA",
    invalidCommand: "Comando non valido. Usa 'board' o 'quit'.",
    quitMessage: "Sessione terminata.",
    livesLabel: "Vite",
    commitLabel: "Token Sparring (bsc1)",
    explanationLabel: "Spiegazione",
    gameTitles: {
      daily: "La Talpa",
      trial: "Il Processo",
      sequence: "Sequenze",
      connections: "Connessioni",
      reasoning: "Smaschera l'IA",
      circuit: "Circuito Continuo",
      sudoku: "Sudoku 9x9",
      "word-grid": "Intreccio di Parole",
      firewall: "Difesa Firewall",
    },
  },
  en: {
    commandsLabel: "Commands",
    promptLabel: "beatai>",
    wonLabel: "VICTORY",
    lostLabel: "DEFEAT",
    invalidCommand: "Invalid command. Use 'board' or 'quit'.",
    quitMessage: "Session ended.",
    livesLabel: "Lives",
    commitLabel: "Sparring Token (bsc1)",
    explanationLabel: "Explanation",
    gameTitles: {
      daily: "The Mole",
      trial: "The Trial",
      sequence: "Sequences",
      connections: "Connections",
      reasoning: "Catch the Bluff",
      circuit: "Circuit Path",
      sudoku: "Sudoku 9x9",
      "word-grid": "Word Mesh",
      firewall: "Firewall Defense",
    },
  },
  fr: {
    commandsLabel: "Commandes",
    promptLabel: "beatai>",
    wonLabel: "VICTOIRE",
    lostLabel: "DÉFAITE",
    invalidCommand: "Commande invalide. Utilise 'board' ou 'quit'.",
    quitMessage: "Session terminée.",
    livesLabel: "Vies",
    commitLabel: "Jeton Sparring (bsc1)",
    explanationLabel: "Explication",
    gameTitles: {
      daily: "La Taupe",
      trial: "Le Procès",
      sequence: "Séquences",
      connections: "Connexions",
      reasoning: "Démasquer l'IA",
      circuit: "Circuit Continu",
      sudoku: "Sudoku 9x9",
      "word-grid": "Mots Mêlés",
      firewall: "Défense Firewall",
    },
  },
  es: {
    commandsLabel: "Comandos",
    promptLabel: "beatai>",
    wonLabel: "VICTORIA",
    lostLabel: "DERROTA",
    invalidCommand: "Comando no válido. Usa 'board' o 'quit'.",
    quitMessage: "Sesión finalizada.",
    livesLabel: "Vidas",
    commitLabel: "Token Sparring (bsc1)",
    explanationLabel: "Explicación",
    gameTitles: {
      daily: "El Topo",
      trial: "El Juicio",
      sequence: "Secuencias",
      connections: "Conexiones",
      reasoning: "Desenmascara la IA",
      circuit: "Circuito Continuo",
      sudoku: "Sudoku 9x9",
      "word-grid": "Malla de Palabras",
      firewall: "Defensa Firewall",
    },
  },
};
