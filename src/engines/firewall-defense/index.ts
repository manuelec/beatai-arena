export {
  CELL_MILLI,
  MAX_SIMULATION_TICKS,
  PACKET_SPECS,
  PACKET_TYPES,
  TICK_MS,
  TOWER_SPECS,
  TOWER_TYPES,
  type BuildSlot,
  type FirewallLevelDefinition,
  type FirewallPath,
  type FirewallTier,
  type FirewallWave,
  type FrameEffect,
  type FramePacket,
  type GridCoord,
  type PacketSpec,
  type PacketType,
  type PlacedTower,
  type PublicFirewallLevel,
  type SimulateOptions,
  type SimulationFrame,
  type SimulationResult,
  type TowerSpec,
  type TowerType,
  type WaveSpawnGroup,
} from "./types.ts";

export {
  cellCenterMilli,
  coveredPathCells,
  distSqMilli,
  simulateDefense,
  slotCoverageScore,
  sweepFullBudgetSurvival,
} from "./sim.ts";

export {
  analyzeFirewallBalance,
  analyzeFirewallBalance as analyzeFirewallLevel,
  buildGreedySingleTypePlacement,
  validateFirewallDefinition,
  verifyPlayerPlacement,
  type FirewallBalanceReport,
  type FirewallValidationResult,
} from "./solver.ts";

export {
  buildFirewallLevelInsight,
  generateWeeklyFirewallLevel,
} from "./generator.ts";

export {
  BASE_FIREWALL_LEVEL,
  FIREWALL_AUTHOR_MODEL,
  FIREWALL_HOW_TO,
  FIREWALL_INSIGHTS,
  FIREWALL_JUDGE_MODEL,
  ADVANCED_FIREWALL_LEVEL,
  INTERMEDIATE_FIREWALL_LEVEL,
  getFirewallLevelDefinition,
  toPublicFirewallLevel,
  type FirewallLocalizedInsight,
} from "./levels.ts";

export {
  abandon,
  clearTowers,
  createFirewallPlay,
  elapsedMs,
  placeTower,
  playAttempt,
  remainingBudget,
  remainingMs,
  remainingSimulations,
  removeTower,
  runSimulationAttempt,
  spentBudget,
  startClock,
  syncClock,
  type FirewallEndReason,
  type FirewallNotice,
  type FirewallPlayState,
  type FirewallStatus,
} from "./play.ts";
