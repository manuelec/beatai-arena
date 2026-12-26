/**
 * Pure types and fixed-point constants for Game 2: Difesa Firewall (`firewall-defense`).
 *
 * All simulation math runs in deterministic integer milli-units (`CELL_MILLI = 1000`,
 * `TICK_MS = 100`) with zero floating-point drift and zero `Math.random()`.
 */

export const TICK_MS = 100;
export const CELL_MILLI = 1000;
export const MAX_SIMULATION_TICKS = 1200;

export type GridCoord = {
  readonly row: number;
  readonly col: number;
};

export type TowerType = "laser" | "slow" | "emp";

export const TOWER_TYPES: readonly TowerType[] = ["laser", "slow", "emp"];

export type PacketType = "standard" | "fast" | "armored" | "swarm";

export const PACKET_TYPES: readonly PacketType[] = [
  "standard",
  "fast",
  "armored",
  "swarm",
];

export type TowerSpec = {
  readonly type: TowerType;
  readonly cost: number;
  /** Euclidean range in milli-cells (`1000` = 1.0 grid cell). */
  readonly rangeMilli: number;
  /** Integer ticks between shots (`10` ticks = 1.0 second). */
  readonly cooldownTicks: number;
  /** Integer HP damage dealt per activation. */
  readonly damage: number;
  /** Integer ticks of 50% speed reduction applied on hit (`0` if none). */
  readonly slowTicks: number;
  /** Integer ticks the visual beam/pulse effect remains visible in frames. */
  readonly visualTicks: number;
  /** Canonical Google Spectrum accent hex for SVG rendering. */
  readonly accentHex: string;
};

export const TOWER_SPECS: Readonly<Record<TowerType, TowerSpec>> = {
  laser: {
    type: "laser",
    cost: 1,
    rangeMilli: 1850,
    cooldownTicks: 4,
    damage: 26,
    slowTicks: 0,
    visualTicks: 2,
    accentHex: "#34A853",
  },
  slow: {
    type: "slow",
    cost: 1,
    rangeMilli: 1600,
    cooldownTicks: 9,
    damage: 3,
    slowTicks: 16,
    visualTicks: 4,
    accentHex: "#4285F4",
  },
  emp: {
    type: "emp",
    cost: 1,
    rangeMilli: 1650,
    cooldownTicks: 11,
    damage: 38,
    slowTicks: 0,
    visualTicks: 5,
    accentHex: "#FBBC04",
  },
};

export type PacketSpec = {
  readonly type: PacketType;
  readonly maxHp: number;
  /** Must be an even positive integer so 50% slow (`speed / 2`) is exact. */
  readonly speedMilliPerTick: number;
};

export const PACKET_SPECS: Readonly<Record<PacketType, PacketSpec>> = {
  standard: {
    type: "standard",
    maxHp: 100,
    speedMilliPerTick: 130,
  },
  fast: {
    type: "fast",
    maxHp: 84,
    speedMilliPerTick: 240,
  },
  armored: {
    type: "armored",
    maxHp: 420,
    speedMilliPerTick: 90,
  },
  swarm: {
    type: "swarm",
    maxHp: 72,
    speedMilliPerTick: 160,
  },
};

export type FirewallTier = "base" | "intermediate" | "advanced";

export type FirewallPath = {
  readonly id: string;
  readonly cells: readonly GridCoord[];
};

export type BuildSlot = {
  readonly id: string;
  readonly row: number;
  readonly col: number;
};

export type WaveSpawnGroup = {
  readonly pathId: string;
  readonly packetType: PacketType;
  readonly count: number;
  readonly intervalTicks: number;
  readonly delayTicks?: number;
  readonly hpOverride?: number;
  readonly speedMilliPerTickOverride?: number;
};

export type FirewallWave = {
  readonly id: string;
  readonly startTick: number;
  readonly groups: readonly WaveSpawnGroup[];
};

export type PlacedTower = {
  readonly slotId: string;
  readonly towerType: TowerType;
};

/**
 * Public puzzle topology sent to the browser (never includes `referencePlacement`).
 */
export type PublicFirewallLevel = {
  readonly id: string;
  readonly tier: FirewallTier;
  readonly width: number;
  readonly height: number;
  readonly core: GridCoord;
  readonly paths: readonly FirewallPath[];
  readonly buildSlots: readonly BuildSlot[];
  readonly budget: number;
  readonly allowedTowers: readonly TowerType[];
  readonly waves: readonly FirewallWave[];
  /** `null` = unlimited simulation runs within the level timer (Base). */
  readonly maxSimulations: number | null;
};

/**
 * Full level definition used on the server, in seed scripts, and by the
 * deterministic anti-hallucination verifier (`validateFirewallDefinition` +
 * `analyzeFirewallBalance`).
 */
export type FirewallLevelDefinition = PublicFirewallLevel & {
  readonly referencePlacement: readonly PlacedTower[];
};

export type FramePacket = {
  readonly id: number;
  readonly packetType: PacketType;
  readonly pathId: string;
  readonly xMilli: number;
  readonly yMilli: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly slowed: boolean;
  readonly headingDeg: 0 | 90 | 180 | 270;
};

export type FrameEffect =
  | {
      readonly kind: "laser";
      readonly id: number;
      readonly slotId: string;
      readonly fromXMilli: number;
      readonly fromYMilli: number;
      readonly toXMilli: number;
      readonly toYMilli: number;
      readonly targetPacketId: number;
      /** `0..1000` integer progress across the effect's visual lifetime. */
      readonly progressPermille: number;
    }
  | {
      readonly kind: "slow" | "emp";
      readonly id: number;
      readonly slotId: string;
      readonly xMilli: number;
      readonly yMilli: number;
      readonly rangeMilli: number;
      readonly progressPermille: number;
    }
  | {
      readonly kind: "pop" | "breach";
      readonly id: number;
      readonly xMilli: number;
      readonly yMilli: number;
      readonly packetType: PacketType;
      readonly progressPermille: number;
    };

export type SimulationFrame = {
  readonly tick: number;
  readonly waveIndex: number;
  readonly leakedCount: number;
  readonly neutralizedCount: number;
  readonly packets: readonly FramePacket[];
  readonly effects: readonly FrameEffect[];
};

export type SimulationResult = {
  readonly coreSurvived: boolean;
  readonly leakedCount: number;
  readonly neutralizedCount: number;
  readonly totalPackets: number;
  readonly totalTicks: number;
  /** Exact cell coordinate right before the Core where the first breach entered, if any. */
  readonly firstBreachPathId: string | null;
  readonly frames: readonly SimulationFrame[];
};

export type SimulateOptions = {
  /** Set `false` during solver sweeps to skip allocating UI replay frames. Default: `true`. */
  readonly recordFrames?: boolean;
  /** Set `true` during solver sweeps to exit on the first Core breach. Default: `false`. */
  readonly earlyExitOnLeak?: boolean;
};
