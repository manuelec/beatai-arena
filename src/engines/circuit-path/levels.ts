import { generateCircuitLevel } from "./generator.ts";
import type {
  CircuitLevel,
  CircuitPuzzleSpec,
  PublicCircuitRound,
} from "./types.ts";

export { generateCircuitLevel } from "./generator.ts";

/** Deterministic weekly seeds (distinct per tier so Base never spoils Intermediate). */
export const BASE_CIRCUIT_SEED = 20261121;
export const INTERMEDIATE_CIRCUIT_SEED = 20261122;
export const ADVANCED_CIRCUIT_SEED = 20261123;

export const CIRCUIT_HOW_TO = [
  "Obiettivo: traccia un unico circuito continuo dal nodo 1 fino all'ultimo nodo seguendo i numeri in ordine crescente.",
  "Regola d'oro: il condotto deve energizzare ogni singola cella libera della griglia esattamente una volta, senza incrociarsi né attraversare i blocchi scuri.",
  "Controlli: trascina con un dito o con il mouse, tocca una cella adiacente oppure usa le frecce. Torna indietro su una cella già illuminata per ritirare subito il tracciato.",
] as const;

/**
 * Strips any solution `path` and returns a clean defensive copy of the public board.
 */
export function toPublicCircuitSpec(
  spec: CircuitPuzzleSpec,
): CircuitPuzzleSpec {
  return {
    width: spec.width,
    height: spec.height,
    walls: spec.walls.map((w) => ({ row: w.row, col: w.col })),
    checkpoints: spec.checkpoints
      .map((cp) => ({ order: cp.order, row: cp.row, col: cp.col }))
      .sort((a, b) => a.order - b.order),
  };
}

/**
 * Server-only builder for the active Circuito Continuo round.
 * Never exposes `path` or `solution` to client bundles.
 */
export function circuitRound(level: CircuitLevel): PublicCircuitRound {
  const seed =
    level === "advanced"
      ? ADVANCED_CIRCUIT_SEED
      : level === "intermediate"
        ? INTERMEDIATE_CIRCUIT_SEED
        : BASE_CIRCUIT_SEED;
  const generated = generateCircuitLevel(seed, level);
  const publicSpec = toPublicCircuitSpec(generated);

  return {
    ...publicSpec,
    seed: generated.seed,
    level,
    authorModel: "gemini-2.5-pro",
    judgeModel: "Solver deterministico · Unicità hamiltoniana",
    insight:
      level === "base"
        ? "Partendo dagli angoli stretti vicino ai blocchi scuri, i corridoi obbligati fissano il verso del condotto tra i nodi senza lasciare nessuna cella isolata."
        : level === "intermediate"
          ? "Le barriere asimmetriche creano falsi corridoi: ragionando su parità e grado degli angoli si eliminano i vicoli ciechi e emerge l'unico cammino hamiltoniano possibile."
          : "Sulla matrice 7×7 i vincoli di parità bipartita e gli snodi di grado 2 potano ogni biforcazione ingannevole, isolando l'unico circuito continuo attraverso tutti i nodi.",
  };
}
