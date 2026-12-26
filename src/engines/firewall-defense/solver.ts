import {
  simulateDefense,
  slotCoverageScore,
  sweepFullBudgetSurvival,
} from "./sim.ts";
import {
  PACKET_TYPES,
  TOWER_SPECS,
  TOWER_TYPES,
  type BuildSlot,
  type FirewallLevelDefinition,
  type FirewallPath,
  type FirewallWave,
  type GridCoord,
  type PacketType,
  type PlacedTower,
  type PublicFirewallLevel,
  type SimulationResult,
  type TowerType,
  type WaveSpawnGroup,
} from "./types.ts";

export type FirewallValidationResult =
  | { readonly ok: true; readonly definition: FirewallLevelDefinition }
  | { readonly ok: false; readonly code: string; readonly reason: string };

export type FirewallBalanceReport = {
  readonly ok: boolean;
  readonly code: string | null;
  readonly reason: string | null;
  readonly referenceSurvived: boolean;
  readonly zeroTowerSurvived: boolean;
  readonly greedySingleTypeSurvivors: readonly TowerType[];
  readonly monocultureSurvivors: readonly TowerType[];
  readonly evaluatedPlacements: number;
  readonly winningPlacements: number;
  readonly winRatio: number;
  readonly maxAllowedWinRatio: number;
};

const MAX_ENUMERATED_PLACEMENTS = 6000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isNonEmptyStr(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isTowerType(value: unknown): value is TowerType {
  return (
    typeof value === "string" &&
    (TOWER_TYPES as readonly string[]).includes(value)
  );
}

function isPacketType(value: unknown): value is PacketType {
  return (
    typeof value === "string" &&
    (PACKET_TYPES as readonly string[]).includes(value)
  );
}

function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Deterministically validates topological integrity, path continuity, disjoint
 * build slots, wave definitions, budget rules, and `referencePlacement` bounds.
 */
export function validateFirewallDefinition(
  raw: unknown,
): FirewallValidationResult {
  if (!isRecord(raw)) {
    return {
      ok: false,
      code: "firewall-not-object",
      reason: "Firewall level definition must be an object",
    };
  }

  const id = isNonEmptyStr(raw.id) ? raw.id.trim() : "firewall-draft";
  const tier = raw.tier;
  if (tier !== "base" && tier !== "intermediate" && tier !== "advanced") {
    return {
      ok: false,
      code: "firewall-bad-tier",
      reason: 'Firewall tier must be "base", "intermediate" or "advanced"',
    };
  }

  const width = raw.width;
  const height = raw.height;
  if (
    !isInt(width) ||
    !isInt(height) ||
    width < 4 ||
    width > 10 ||
    height < 4 ||
    height > 10
  ) {
    return {
      ok: false,
      code: "firewall-bad-dimensions",
      reason: "Grid width and height must be integers between 4 and 10",
    };
  }

  const inBounds = (row: number, col: number): boolean =>
    row >= 0 && row < height && col >= 0 && col < width;

  if (!isRecord(raw.core) || !isInt(raw.core.row) || !isInt(raw.core.col)) {
    return {
      ok: false,
      code: "firewall-bad-core",
      reason: "Core coordinate must specify integer row and col",
    };
  }
  const core: GridCoord = { row: raw.core.row, col: raw.core.col };
  if (!inBounds(core.row, core.col)) {
    return {
      ok: false,
      code: "firewall-core-off-grid",
      reason: "Core coordinate lies outside grid bounds",
    };
  }

  if (
    !Array.isArray(raw.paths) ||
    raw.paths.length < 1 ||
    raw.paths.length > 4
  ) {
    return {
      ok: false,
      code: "firewall-bad-paths",
      reason: "Level must define between 1 and 4 attack paths",
    };
  }

  const pathCellKeys = new Set<string>();
  const pathIds = new Set<string>();
  const paths: FirewallPath[] = [];

  for (const rawPath of raw.paths) {
    if (
      !isRecord(rawPath) ||
      !isNonEmptyStr(rawPath.id) ||
      !Array.isArray(rawPath.cells)
    ) {
      return {
        ok: false,
        code: "firewall-malformed-path",
        reason: "Each path requires a non-empty id and a cells array",
      };
    }
    if (pathIds.has(rawPath.id)) {
      return {
        ok: false,
        code: "firewall-duplicate-path-id",
        reason: `Duplicate path id "${rawPath.id}"`,
      };
    }
    pathIds.add(rawPath.id);

    if (rawPath.cells.length < 3) {
      return {
        ok: false,
        code: "firewall-short-path",
        reason: `Path "${rawPath.id}" must contain at least 3 cells from spawn to core`,
      };
    }

    const cells: GridCoord[] = [];
    const seenInPath = new Set<string>();

    for (let i = 0; i < rawPath.cells.length; i += 1) {
      const c = rawPath.cells[i];
      if (!isRecord(c) || !isInt(c.row) || !isInt(c.col)) {
        return {
          ok: false,
          code: "firewall-malformed-path-cell",
          reason: `Path "${rawPath.id}" contains a non-integer cell coordinate`,
        };
      }
      if (!inBounds(c.row, c.col)) {
        return {
          ok: false,
          code: "firewall-path-off-grid",
          reason: `Path "${rawPath.id}" step (${c.row}, ${c.col}) is outside ${width}x${height} grid`,
        };
      }
      const key = cellKey(c.row, c.col);
      if (seenInPath.has(key)) {
        return {
          ok: false,
          code: "firewall-path-self-loop",
          reason: `Path "${rawPath.id}" revisits cell (${c.row}, ${c.col})`,
        };
      }
      seenInPath.add(key);
      pathCellKeys.add(key);

      if (i > 0) {
        const prev = cells[i - 1];
        const manhattan =
          Math.abs(c.row - prev.row) + Math.abs(c.col - prev.col);
        if (manhattan !== 1) {
          return {
            ok: false,
            code: "firewall-path-non-contiguous",
            reason: `Path "${rawPath.id}" has non-orthogonal or disconnected step from (${prev.row}, ${prev.col}) to (${c.row}, ${c.col})`,
          };
        }
      }
      cells.push({ row: c.row, col: c.col });
    }

    const start = cells[0];
    const end = cells[cells.length - 1];
    if (start.row === core.row && start.col === core.col) {
      return {
        ok: false,
        code: "firewall-spawn-on-core",
        reason: `Path "${rawPath.id}" cannot start directly on the Core`,
      };
    }
    if (end.row !== core.row || end.col !== core.col) {
      return {
        ok: false,
        code: "firewall-path-misses-core",
        reason: `Path "${rawPath.id}" ends at (${end.row}, ${end.col}) instead of Core (${core.row}, ${core.col})`,
      };
    }

    paths.push({ id: rawPath.id, cells });
  }

  if (
    !Array.isArray(raw.buildSlots) ||
    raw.buildSlots.length < 1 ||
    raw.buildSlots.length > 12
  ) {
    return {
      ok: false,
      code: "firewall-bad-build-slots",
      reason: "Level must define between 1 and 12 tactical build slots",
    };
  }

  const slotIds = new Set<string>();
  const slotCoordKeys = new Set<string>();
  const buildSlots: BuildSlot[] = [];

  for (const rawSlot of raw.buildSlots) {
    if (
      !isRecord(rawSlot) ||
      !isNonEmptyStr(rawSlot.id) ||
      !isInt(rawSlot.row) ||
      !isInt(rawSlot.col)
    ) {
      return {
        ok: false,
        code: "firewall-malformed-slot",
        reason: "Each buildSlot requires id, integer row, and integer col",
      };
    }
    if (slotIds.has(rawSlot.id)) {
      return {
        ok: false,
        code: "firewall-duplicate-slot-id",
        reason: `Duplicate buildSlot id "${rawSlot.id}"`,
      };
    }
    if (!inBounds(rawSlot.row, rawSlot.col)) {
      return {
        ok: false,
        code: "firewall-slot-off-grid",
        reason: `Build slot "${rawSlot.id}" at (${rawSlot.row}, ${rawSlot.col}) is off-grid`,
      };
    }
    const key = cellKey(rawSlot.row, rawSlot.col);
    if (slotCoordKeys.has(key)) {
      return {
        ok: false,
        code: "firewall-duplicate-slot-cell",
        reason: `Multiple build slots share coordinate (${rawSlot.row}, ${rawSlot.col})`,
      };
    }
    if (pathCellKeys.has(key)) {
      return {
        ok: false,
        code: "firewall-slot-on-path",
        reason: `Build slot "${rawSlot.id}" at (${rawSlot.row}, ${rawSlot.col}) overlaps an active path/core cell`,
      };
    }
    slotIds.add(rawSlot.id);
    slotCoordKeys.add(key);
    buildSlots.push({ id: rawSlot.id, row: rawSlot.row, col: rawSlot.col });
  }

  const budget = raw.budget;
  if (!isInt(budget) || budget < 1 || budget > buildSlots.length) {
    return {
      ok: false,
      code: "firewall-bad-budget",
      reason: "Budget must be an integer >= 1 and <= buildSlots.length",
    };
  }

  if (!Array.isArray(raw.allowedTowers) || raw.allowedTowers.length < 1) {
    return {
      ok: false,
      code: "firewall-bad-allowed-towers",
      reason: "allowedTowers must list at least one valid defense module type",
    };
  }

  const allowedSet = new Set<TowerType>();
  const allowedTowers: TowerType[] = [];
  for (const item of raw.allowedTowers) {
    if (!isTowerType(item)) {
      return {
        ok: false,
        code: "firewall-unknown-tower-type",
        reason: `Unknown defense module type "${String(item)}"`,
      };
    }
    if (!allowedSet.has(item)) {
      allowedSet.add(item);
      allowedTowers.push(item);
    }
  }

  const maxSimulations = raw.maxSimulations ?? null;
  if (
    maxSimulations !== null &&
    (!isInt(maxSimulations) || maxSimulations < 1)
  ) {
    return {
      ok: false,
      code: "firewall-bad-max-simulations",
      reason: "maxSimulations must be null or an integer >= 1",
    };
  }

  if (
    !Array.isArray(raw.waves) ||
    raw.waves.length < 1 ||
    raw.waves.length > 6
  ) {
    return {
      ok: false,
      code: "firewall-bad-waves",
      reason: "Level must define between 1 and 6 attack waves",
    };
  }

  const waveIds = new Set<string>();
  const waves: FirewallWave[] = [];
  let prevStartTick = 0;
  let totalPackets = 0;

  for (const rawWave of raw.waves) {
    if (
      !isRecord(rawWave) ||
      !isNonEmptyStr(rawWave.id) ||
      !isInt(rawWave.startTick) ||
      rawWave.startTick < 0 ||
      !Array.isArray(rawWave.groups) ||
      rawWave.groups.length < 1
    ) {
      return {
        ok: false,
        code: "firewall-malformed-wave",
        reason:
          "Each wave requires id, non-negative integer startTick, and non-empty groups",
      };
    }
    if (waveIds.has(rawWave.id)) {
      return {
        ok: false,
        code: "firewall-duplicate-wave-id",
        reason: `Duplicate wave id "${rawWave.id}"`,
      };
    }
    if (waves.length > 0 && rawWave.startTick < prevStartTick) {
      return {
        ok: false,
        code: "firewall-wave-order",
        reason: "Wave startTick values must be non-decreasing",
      };
    }
    waveIds.add(rawWave.id);
    prevStartTick = rawWave.startTick;

    const groups: WaveSpawnGroup[] = [];
    for (const rawGroup of rawWave.groups) {
      if (
        !isRecord(rawGroup) ||
        !isNonEmptyStr(rawGroup.pathId) ||
        !isPacketType(rawGroup.packetType) ||
        !isInt(rawGroup.count) ||
        rawGroup.count < 1 ||
        rawGroup.count > 30 ||
        !isInt(rawGroup.intervalTicks) ||
        rawGroup.intervalTicks < 1
      ) {
        return {
          ok: false,
          code: "firewall-malformed-wave-group",
          reason: `Wave "${rawWave.id}" contains an invalid spawn group`,
        };
      }
      if (!pathIds.has(rawGroup.pathId)) {
        return {
          ok: false,
          code: "firewall-unknown-wave-path",
          reason: `Wave "${rawWave.id}" references unknown pathId "${rawGroup.pathId}"`,
        };
      }
      const delayTicks = rawGroup.delayTicks ?? 0;
      if (!isInt(delayTicks) || delayTicks < 0) {
        return {
          ok: false,
          code: "firewall-bad-delay",
          reason: "Group delayTicks must be a non-negative integer",
        };
      }
      if (
        rawGroup.hpOverride !== undefined &&
        (!isInt(rawGroup.hpOverride) || rawGroup.hpOverride < 1)
      ) {
        return {
          ok: false,
          code: "firewall-bad-hp-override",
          reason: "hpOverride must be a positive integer",
        };
      }
      if (
        rawGroup.speedMilliPerTickOverride !== undefined &&
        (!isInt(rawGroup.speedMilliPerTickOverride) ||
          rawGroup.speedMilliPerTickOverride < 2 ||
          rawGroup.speedMilliPerTickOverride % 2 !== 0)
      ) {
        return {
          ok: false,
          code: "firewall-bad-speed-override",
          reason: "speedMilliPerTickOverride must be a positive even integer",
        };
      }

      totalPackets += rawGroup.count;
      groups.push({
        pathId: rawGroup.pathId,
        packetType: rawGroup.packetType,
        count: rawGroup.count,
        intervalTicks: rawGroup.intervalTicks,
        ...(delayTicks > 0 ? { delayTicks } : {}),
        ...(rawGroup.hpOverride !== undefined
          ? { hpOverride: rawGroup.hpOverride }
          : {}),
        ...(rawGroup.speedMilliPerTickOverride !== undefined
          ? { speedMilliPerTickOverride: rawGroup.speedMilliPerTickOverride }
          : {}),
      });
    }

    waves.push({
      id: rawWave.id,
      startTick: rawWave.startTick,
      groups,
    });
  }

  if (totalPackets < 1 || totalPackets > 100) {
    return {
      ok: false,
      code: "firewall-packet-count-bounds",
      reason: "Total wave packet count must be between 1 and 100",
    };
  }

  if (
    !Array.isArray(raw.referencePlacement) ||
    raw.referencePlacement.length < 1
  ) {
    return {
      ok: false,
      code: "firewall-missing-reference-placement",
      reason: "referencePlacement must provide at least one placed module",
    };
  }

  const refSeenSlots = new Set<string>();
  const referencePlacement: PlacedTower[] = [];
  let refCost = 0;

  for (const item of raw.referencePlacement) {
    if (
      !isRecord(item) ||
      !isNonEmptyStr(item.slotId) ||
      !isTowerType(item.towerType)
    ) {
      return {
        ok: false,
        code: "firewall-malformed-reference-tower",
        reason:
          "Each referencePlacement item requires valid slotId and towerType",
      };
    }
    if (!slotIds.has(item.slotId)) {
      return {
        ok: false,
        code: "firewall-reference-unknown-slot",
        reason: `referencePlacement references unknown slotId "${item.slotId}"`,
      };
    }
    if (refSeenSlots.has(item.slotId)) {
      return {
        ok: false,
        code: "firewall-reference-duplicate-slot",
        reason: `referencePlacement places multiple modules on slot "${item.slotId}"`,
      };
    }
    if (!allowedSet.has(item.towerType)) {
      return {
        ok: false,
        code: "firewall-reference-disallowed-tower",
        reason: `referencePlacement uses module "${item.towerType}" not listed in allowedTowers`,
      };
    }
    refSeenSlots.add(item.slotId);
    refCost += TOWER_SPECS[item.towerType].cost;
    referencePlacement.push({
      slotId: item.slotId,
      towerType: item.towerType,
    });
  }

  if (refCost > budget) {
    return {
      ok: false,
      code: "firewall-reference-over-budget",
      reason: `referencePlacement spends ${refCost} modules, exceeding budget (${budget})`,
    };
  }

  return {
    ok: true,
    definition: {
      id,
      tier,
      width,
      height,
      core,
      paths,
      buildSlots,
      budget,
      allowedTowers,
      waves,
      maxSimulations,
      referencePlacement,
    },
  };
}

/**
 * Builds the naive greedy single-type placement by selecting the `budget`
 * build slots with highest lane coverage for `towerType`.
 */
export function buildGreedySingleTypePlacement(
  level: PublicFirewallLevel,
  towerType: TowerType,
): PlacedTower[] {
  const count = Math.min(level.budget, level.buildSlots.length);
  const scored = level.buildSlots.map((slot, idx) => ({
    slot,
    idx,
    score: slotCoverageScore(level, slot, towerType),
  }));
  scored.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : a.idx - b.idx,
  );
  return scored.slice(0, count).map((entry) => ({
    slotId: entry.slot.id,
    towerType,
  }));
}

/**
 * Exhaustively verifies solvability, zero-leak `referencePlacement`, non-trivial
 * `winRatio`, and failure of zero-tower and naive single-type placements.
 */
export function analyzeFirewallBalance(
  rawDef: FirewallLevelDefinition,
): FirewallBalanceReport {
  const validated = validateFirewallDefinition(rawDef);
  const fallbackMaxRatio =
    isRecord(rawDef) && rawDef.tier === "advanced"
      ? 0.06
      : isRecord(rawDef) && rawDef.tier === "intermediate"
        ? 0.12
        : 0.25;

  if (!validated.ok) {
    return {
      ok: false,
      code: validated.code,
      reason: validated.reason,
      referenceSurvived: false,
      zeroTowerSurvived: false,
      greedySingleTypeSurvivors: [],
      monocultureSurvivors: [],
      evaluatedPlacements: 0,
      winningPlacements: 0,
      winRatio: 0,
      maxAllowedWinRatio: fallbackMaxRatio,
    };
  }

  const def = validated.definition;
  const maxAllowedWinRatio =
    def.tier === "advanced" ? 0.06 : def.tier === "intermediate" ? 0.12 : 0.25;

  const refSim = simulateDefense(def, def.referencePlacement, {
    recordFrames: false,
    earlyExitOnLeak: true,
  });
  const referenceSurvived = refSim.coreSurvived && refSim.leakedCount === 0;

  const zeroSim = simulateDefense(def, [], {
    recordFrames: false,
    earlyExitOnLeak: true,
  });
  const zeroTowerSurvived = zeroSim.coreSurvived;

  const greedySingleTypeSurvivors: TowerType[] = [];
  for (const t of def.allowedTowers) {
    const greedyPlacement = buildGreedySingleTypePlacement(def, t);
    const sim = simulateDefense(def, greedyPlacement, {
      recordFrames: false,
      earlyExitOnLeak: true,
    });
    if (sim.coreSurvived) {
      greedySingleTypeSurvivors.push(t);
    }
  }

  const { evaluatedPlacements, winningPlacements, monocultureWinSet } =
    sweepFullBudgetSurvival(def, MAX_ENUMERATED_PLACEMENTS);

  const winRatio =
    evaluatedPlacements > 0 ? winningPlacements / evaluatedPlacements : 0;
  const monocultureSurvivors = def.allowedTowers.filter((t) =>
    monocultureWinSet.has(t),
  );

  if (!referenceSurvived) {
    return {
      ok: false,
      code: "firewall-reference-fails",
      reason:
        "Hallucinated referencePlacement leaked hostile packets into the Core",
      referenceSurvived,
      zeroTowerSurvived,
      greedySingleTypeSurvivors,
      monocultureSurvivors,
      evaluatedPlacements,
      winningPlacements,
      winRatio,
      maxAllowedWinRatio,
    };
  }

  if (zeroTowerSurvived) {
    return {
      ok: false,
      code: "firewall-zero-tower-wins",
      reason: "Core survived with zero defense modules placed",
      referenceSurvived,
      zeroTowerSurvived,
      greedySingleTypeSurvivors,
      monocultureSurvivors,
      evaluatedPlacements,
      winningPlacements,
      winRatio,
      maxAllowedWinRatio,
    };
  }

  if (winningPlacements < 1) {
    return {
      ok: false,
      code: "firewall-impossible-wave",
      reason:
        "Overpowered wave: zero placements within budget can save the Core",
      referenceSurvived,
      zeroTowerSurvived,
      greedySingleTypeSurvivors,
      monocultureSurvivors,
      evaluatedPlacements,
      winningPlacements,
      winRatio,
      maxAllowedWinRatio,
    };
  }

  if (winRatio > maxAllowedWinRatio) {
    return {
      ok: false,
      code: "firewall-too-trivial",
      reason: `Placement winRatio (${winRatio.toFixed(3)}) exceeds ${def.tier} ceiling (${maxAllowedWinRatio})`,
      referenceSurvived,
      zeroTowerSurvived,
      greedySingleTypeSurvivors,
      monocultureSurvivors,
      evaluatedPlacements,
      winningPlacements,
      winRatio,
      maxAllowedWinRatio,
    };
  }

  if (
    def.tier !== "base" &&
    (greedySingleTypeSurvivors.length > 0 || monocultureSurvivors.length > 0)
  ) {
    const culprits =
      greedySingleTypeSurvivors.length > 0
        ? greedySingleTypeSurvivors
        : monocultureSurvivors;
    return {
      ok: false,
      code: "firewall-naive-greedy-wins",
      reason: `${def.tier} level solved by naive single-type placement (${culprits.join(", ")}); combined arms required`,
      referenceSurvived,
      zeroTowerSurvived,
      greedySingleTypeSurvivors,
      monocultureSurvivors,
      evaluatedPlacements,
      winningPlacements,
      winRatio,
      maxAllowedWinRatio,
    };
  }

  return {
    ok: true,
    code: null,
    reason: null,
    referenceSurvived,
    zeroTowerSurvived,
    greedySingleTypeSurvivors,
    monocultureSurvivors,
    evaluatedPlacements,
    winningPlacements,
    winRatio,
    maxAllowedWinRatio,
  };
}

/**
 * Verifies a player's submitted placement against `level` (enforce budget,
 * valid slots, allowed module types, and 0 Core leaks).
 */
export function verifyPlayerPlacement(
  level: PublicFirewallLevel,
  placement: readonly PlacedTower[],
): { valid: boolean; result: SimulationResult | null; reason?: string } {
  if (!Array.isArray(placement)) {
    return { valid: false, result: null, reason: "invalid-placement" };
  }
  const items: readonly PlacedTower[] = placement;
  const slotSet = new Set(level.buildSlots.map((s) => s.id));
  const allowedSet = new Set(level.allowedTowers);
  const usedSlots = new Set<string>();
  let cost = 0;

  for (const item of items) {
    if (!slotSet.has(item.slotId) || usedSlots.has(item.slotId)) {
      return { valid: false, result: null, reason: "invalid-slot" };
    }
    if (!allowedSet.has(item.towerType)) {
      return { valid: false, result: null, reason: "disallowed-tower" };
    }
    usedSlots.add(item.slotId);
    cost += TOWER_SPECS[item.towerType].cost;
  }

  if (cost > level.budget) {
    return { valid: false, result: null, reason: "over-budget" };
  }

  const sim = simulateDefense(level, placement, { recordFrames: false });
  return {
    valid: sim.coreSurvived && sim.leakedCount === 0,
    result: sim,
  };
}
