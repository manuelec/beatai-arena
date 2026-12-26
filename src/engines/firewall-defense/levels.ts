import type {
  FirewallLevelDefinition,
  FirewallTier,
  PublicFirewallLevel,
} from "./types.ts";

export const FIREWALL_AUTHOR_MODEL = "gemini-2.5-flash";
export const FIREWALL_JUDGE_MODEL = "Solver deterministico · claude-sonnet-4-6";

export const FIREWALL_HOW_TO = [
  "Obiettivo: proteggi il Nucleo Umano (CORE 100%) posizionando i moduli difensivi entro il budget prima di lanciare l'ondata IA.",
  "Sinergia: il Firewall Laser colpisce il bersaglio più vicino al Nucleo, il Rallentatore dimezza la velocità nell'area e l'Impulso EMP danneggia interi sciami.",
  "Mossa: tocca un modulo e poi uno slot tattico per piazzarlo; premi Avvia Difesa per verificare il tuo piano.",
] as const;

/**
 * Hand-tuned + solver-verified Base seed level (`6×5`, 2 min, unlimited simulations).
 *
 * Topology: a single serpentine circuit from `(0, 0)` to Core `(2, 5)` with
 * 5 tactical slots, budget 3 (`laser` + `slow`), and 2 escalating waves
 * (`standard` probes followed by `fast` sprinters).
 */
export const BASE_FIREWALL_LEVEL: FirewallLevelDefinition = {
  id: "firewall-base-serpentine-01",
  tier: "base",
  width: 6,
  height: 5,
  core: { row: 2, col: 5 },
  paths: [
    {
      id: "alpha",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 0, col: 2 },
        { row: 1, col: 2 },
        { row: 2, col: 2 },
        { row: 2, col: 1 },
        { row: 3, col: 1 },
        { row: 4, col: 1 },
        { row: 4, col: 2 },
        { row: 4, col: 3 },
        { row: 4, col: 4 },
        { row: 3, col: 4 },
        { row: 2, col: 4 },
        { row: 2, col: 5 },
      ],
    },
  ],
  buildSlots: [
    { id: "b1", row: 1, col: 1 },
    { id: "b2", row: 3, col: 0 },
    { id: "b3", row: 3, col: 2 },
    { id: "b4", row: 2, col: 3 },
    { id: "b5", row: 0, col: 4 },
  ],
  budget: 3,
  allowedTowers: ["laser", "slow"],
  maxSimulations: null,
  waves: [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "standard",
          count: 6,
          intervalTicks: 7,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: 50,
      groups: [
        {
          pathId: "alpha",
          packetType: "fast",
          count: 7,
          intervalTicks: 4,
        },
      ],
    },
  ],
  referencePlacement: [
    { slotId: "b1", towerType: "laser" },
    { slotId: "b3", towerType: "slow" },
    { slotId: "b4", towerType: "laser" },
  ],
};

/**
 * Hand-tuned + solver-verified Intermediate seed level (`7×6`, 10 min, max 3 launches).
 *
 * Topology: dual-branch converging lanes (`alpha` north, `beta` south) merging
 * at `(2, 4)` toward Core `(2, 6)`. Features 7 tactical slots, budget 4
 * (`laser` + `slow` + `emp`), and 3 tactical waves (`armored` tanks, dual
 * synchronized `swarm` clusters, and `fast` sprint probes behind an armored decoy).
 */
export const INTERMEDIATE_FIREWALL_LEVEL: FirewallLevelDefinition = {
  id: "firewall-intermediate-dualcore-01",
  tier: "intermediate",
  width: 7,
  height: 6,
  core: { row: 2, col: 6 },
  paths: [
    {
      id: "alpha",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 0, col: 2 },
        { row: 1, col: 2 },
        { row: 1, col: 3 },
        { row: 1, col: 4 },
        { row: 2, col: 4 },
        { row: 2, col: 5 },
        { row: 2, col: 6 },
      ],
    },
    {
      id: "beta",
      cells: [
        { row: 5, col: 0 },
        { row: 5, col: 1 },
        { row: 4, col: 1 },
        { row: 4, col: 2 },
        { row: 4, col: 3 },
        { row: 4, col: 4 },
        { row: 3, col: 4 },
        { row: 2, col: 4 },
        { row: 2, col: 5 },
        { row: 2, col: 6 },
      ],
    },
  ],
  buildSlots: [
    { id: "s1", row: 1, col: 1 },
    { id: "s2", row: 0, col: 3 },
    { id: "s3", row: 2, col: 2 },
    { id: "s4", row: 2, col: 3 },
    { id: "s5", row: 3, col: 3 },
    { id: "s6", row: 1, col: 5 },
    { id: "s7", row: 3, col: 5 },
  ],
  budget: 4,
  allowedTowers: ["laser", "slow", "emp"],
  maxSimulations: 3,
  waves: [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 1,
          intervalTicks: 16,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 1,
          intervalTicks: 16,
          delayTicks: 8,
        },
        {
          pathId: "alpha",
          packetType: "standard",
          count: 2,
          intervalTicks: 8,
          delayTicks: 14,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: 60,
      groups: [
        {
          pathId: "alpha",
          packetType: "swarm",
          count: 7,
          intervalTicks: 2,
        },
        {
          pathId: "beta",
          packetType: "swarm",
          count: 7,
          intervalTicks: 2,
          delayTicks: 1,
        },
      ],
    },
    {
      id: "wave-3",
      startTick: 104,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 1,
          intervalTicks: 10,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: 4,
          intervalTicks: 4,
          delayTicks: 6,
        },
        {
          pathId: "beta",
          packetType: "fast",
          count: 5,
          intervalTicks: 4,
          delayTicks: 4,
        },
      ],
    },
  ],
  referencePlacement: [
    { slotId: "s1", towerType: "laser" },
    { slotId: "s4", towerType: "emp" },
    { slotId: "s5", towerType: "laser" },
    { slotId: "s7", towerType: "slow" },
  ],
};

/**
 * Hand-tuned + solver-verified Advanced (Difficile) seed level (`8×6`, 2 simulations).
 *
 * Topology: two high-pressure lanes converging at `(2, 4)` before the shared run
 * to Core `(2, 7)`, 8 tactical slots, budget 5, and 4 escalating waves
 * (armored decoys, double swarm, sprinters, final swarm + sprint rush).
 */
export const ADVANCED_FIREWALL_LEVEL: FirewallLevelDefinition = {
  id: "firewall-advanced-convergence-01",
  tier: "advanced",
  width: 8,
  height: 6,
  core: { row: 2, col: 7 },
  paths: [
    {
      id: "alpha",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 0, col: 2 },
        { row: 0, col: 3 },
        { row: 1, col: 3 },
        { row: 1, col: 4 },
        { row: 2, col: 4 },
        { row: 2, col: 5 },
        { row: 2, col: 6 },
        { row: 2, col: 7 },
      ],
    },
    {
      id: "beta",
      cells: [
        { row: 5, col: 0 },
        { row: 5, col: 1 },
        { row: 5, col: 2 },
        { row: 4, col: 2 },
        { row: 4, col: 3 },
        { row: 4, col: 4 },
        { row: 3, col: 4 },
        { row: 2, col: 4 },
        { row: 2, col: 5 },
        { row: 2, col: 6 },
        { row: 2, col: 7 },
      ],
    },
  ],
  buildSlots: [
    { id: "s1", row: 1, col: 1 },
    { id: "s2", row: 1, col: 2 },
    { id: "s3", row: 3, col: 2 },
    { id: "s4", row: 3, col: 3 },
    { id: "s5", row: 4, col: 1 },
    { id: "s6", row: 1, col: 5 },
    { id: "s7", row: 3, col: 5 },
    { id: "s8", row: 4, col: 6 },
  ],
  budget: 5,
  allowedTowers: ["laser", "slow", "emp"],
  maxSimulations: 2,
  waves: [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 2,
          intervalTicks: 12,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 2,
          intervalTicks: 12,
          delayTicks: 6,
        },
        {
          pathId: "alpha",
          packetType: "standard",
          count: 3,
          intervalTicks: 6,
          delayTicks: 14,
        },
        {
          pathId: "beta",
          packetType: "standard",
          count: 2,
          intervalTicks: 6,
          delayTicks: 18,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: 56,
      groups: [
        {
          pathId: "alpha",
          packetType: "swarm",
          count: 10,
          intervalTicks: 2,
        },
        {
          pathId: "beta",
          packetType: "swarm",
          count: 10,
          intervalTicks: 2,
          delayTicks: 1,
        },
      ],
    },
    {
      id: "wave-3",
      startTick: 100,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 2,
          intervalTicks: 8,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 2,
          intervalTicks: 8,
          delayTicks: 4,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: 5,
          intervalTicks: 3,
          delayTicks: 6,
        },
        {
          pathId: "beta",
          packetType: "fast",
          count: 6,
          intervalTicks: 3,
          delayTicks: 6,
        },
      ],
    },
    {
      id: "wave-4",
      startTick: 150,
      groups: [
        {
          pathId: "alpha",
          packetType: "swarm",
          count: 8,
          intervalTicks: 2,
        },
        {
          pathId: "beta",
          packetType: "swarm",
          count: 8,
          intervalTicks: 2,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: 7,
          intervalTicks: 2,
          delayTicks: 14,
        },
        {
          pathId: "beta",
          packetType: "fast",
          count: 7,
          intervalTicks: 2,
          delayTicks: 14,
        },
      ],
    },
  ],
  referencePlacement: [
    { slotId: "s1", towerType: "laser" },
    { slotId: "s2", towerType: "emp" },
    { slotId: "s4", towerType: "slow" },
    { slotId: "s6", towerType: "laser" },
    { slotId: "s7", towerType: "emp" },
  ],
};

export function getFirewallLevelDefinition(
  tier: FirewallTier,
): FirewallLevelDefinition {
  if (tier === "advanced") return ADVANCED_FIREWALL_LEVEL;
  return tier === "intermediate"
    ? INTERMEDIATE_FIREWALL_LEVEL
    : BASE_FIREWALL_LEVEL;
}

/**
 * Strips `referencePlacement` to produce a clean client-safe payload.
 */
export function toPublicFirewallLevel(
  def: FirewallLevelDefinition,
): PublicFirewallLevel {
  return {
    id: def.id,
    tier: def.tier,
    width: def.width,
    height: def.height,
    core: { row: def.core.row, col: def.core.col },
    paths: def.paths.map((p) => ({
      id: p.id,
      cells: p.cells.map((c) => ({ row: c.row, col: c.col })),
    })),
    buildSlots: def.buildSlots.map((s) => ({
      id: s.id,
      row: s.row,
      col: s.col,
    })),
    budget: def.budget,
    allowedTowers: [...def.allowedTowers],
    waves: def.waves.map((w) => ({
      id: w.id,
      startTick: w.startTick,
      groups: w.groups.map((g) => ({ ...g })),
    })),
    maxSimulations: def.maxSimulations,
  };
}

export type FirewallLocalizedInsight = {
  readonly it: string;
  readonly en: string;
  readonly fr: string;
  readonly es: string;
};

export const FIREWALL_INSIGHTS: Readonly<
  Record<FirewallTier, FirewallLocalizedInsight>
> = {
  base: {
    it: "La chiave stava nelle tasche interne del serpentino: piazzare il Rallentatore nel gomito centrale dimezza la corsa dei pacchetti Sprint della seconda ondata, permettendo a due Firewall Laser sui lati interni di colpirli sia in ingresso sia in uscita.",
    en: "The key lay in the inner pockets of the serpentine lane: placing the Cryo Slow module at the central bend halves the speed of Wave 2 Sprint probes, letting two Firewall Lasers in the interior pockets hit packets twice.",
    fr: "La clé résidait dans les poches internes du serpentin : placer le Ralentisseur au coude central divise par deux la vitesse des sondes Sprint de la vague 2, permettant à deux Lasers de frapper à l'aller comme au retour.",
    es: "La clave estaba en los bolsillos internos del serpentín: colocar el Ralentizador en el codo central reduce a la mitad la velocidad de las sondas Sprint de la oleada 2, permitiendo que dos Láseres impacten dos veces.",
  },
  intermediate: {
    it: "La trappola dell'IA combinava uno Sciame sincronizzato su due corsie con un Corazzato esca davanti agli Sprint finali: solo una kill-zone congiunta al bivio (Rallentatore + Impulso EMP + doppio Laser) congela i due flussi, spazza via lo sciame ad area e abbatte il tank senza far passare i corridori.",
    en: "The AI trap paired a dual-lane synchronized Swarm with an Armored decoy shielding the final Sprint probes: only a combined-arms kill-zone at the merge (Slow + EMP Pulse + dual Lasers) chills both lanes, wipes the cluster with AoE, and melts the tank.",
    fr: "Le piège de l'IA combinait un Essaim synchronisé sur deux voies avec un Blindé leurre devant le Sprint final : seule une zone d'arrêt combinée à la jonction (Ralentisseur + Impulsion EMP + double Laser) neutralise l'essaim et le blindé.",
    es: "La trampa de la IA combinaba un Enjambre sincronizado de doble vía con un Blindado señuelo delante del Sprint final: solo una zona de impacto combinada en la convergencia (Ralentizador + Pulso EMP + doble Láser) frena y barre toda la oleada.",
  },
  advanced: {
    it: "Il bivio convergente in (2, 4) è la trappola: due corsie sincronizzate riversano Corazzati, Sciami e Sprint nello stesso corridoio finale. Solo una kill-zone mista (Laser sui fianchi d'ingresso, Rallentatore centrale e Impulso EMP vicino al Nucleo) regge: i piani monotipo o tutti vicino al Nucleo lasciano sempre passare almeno un pacchetto.",
    en: "The convergence junction at (2, 4) is the trap: two synchronized lanes pour Armored, Swarm and Sprint packets into the same final corridor. Only a mixed kill-zone (Lasers on the entry flanks, a central Slow module and an EMP Pulse near the Core) holds: single-type or Core-hugging plans always let at least one packet through.",
    fr: "La jonction convergente en (2, 4) est le piège : deux voies synchronisées déversent Blindés, Essaims et Sprints dans le même couloir final. Seule une zone d'arrêt mixte (Lasers sur les flancs d'entrée, Ralentisseur central et Impulsion EMP près du Noyau) tient : les plans mono-type ou collés au Noyau laissent toujours passer un paquet.",
    es: "La convergencia en (2, 4) es la trampa: dos vías sincronizadas vierten Blindados, Enjambres y Sprints en el mismo pasillo final. Solo una zona de impacto mixta (Láseres en los flancos de entrada, Ralentizador central y Pulso EMP cerca del Núcleo) resiste: los planes de un solo tipo o pegados al Núcleo siempre dejan pasar algún paquete.",
  },
};
