import {
  CELL_MILLI,
  PACKET_SPECS,
  TOWER_SPECS,
  type BuildSlot,
  type FirewallPath,
  type GridCoord,
  type PacketType,
  type PublicFirewallLevel,
  type TowerType,
} from "./types.ts";

export function cellCenterMilli(
  row: number,
  col: number,
): { xMilli: number; yMilli: number } {
  return {
    xMilli: col * CELL_MILLI + 500,
    yMilli: row * CELL_MILLI + 500,
  };
}

export function distSqMilli(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/**
 * Returns unique path cells whose centers fall inside the Euclidean range
 * of `towerType` placed on `slot`. Pure integer comparison.
 */
export function coveredPathCells(
  level: Pick<PublicFirewallLevel, "paths">,
  slot: BuildSlot,
  towerType: TowerType,
): GridCoord[] {
  const range = TOWER_SPECS[towerType].rangeMilli;
  const rangeSq = range * range;
  const { xMilli: sx, yMilli: sy } = cellCenterMilli(slot.row, slot.col);
  const seen = new Set<number>();
  const result: GridCoord[] = [];

  for (const path of level.paths) {
    for (const cell of path.cells) {
      const key = cell.row * 1024 + cell.col;
      if (seen.has(key)) continue;
      const { xMilli: cx, yMilli: cy } = cellCenterMilli(cell.row, cell.col);
      if (distSqMilli(sx, sy, cx, cy) <= rangeSq) {
        seen.add(key);
        result.push({ row: cell.row, col: cell.col });
      }
    }
  }
  return result;
}

/**
 * Counts fine-grained 250-milli path sample points covered by a tower on `slot`.
 * Used by `solver.ts` to rank naive greedy high-coverage slots accurately.
 */
export function slotCoverageScore(
  level: Pick<PublicFirewallLevel, "paths">,
  slot: BuildSlot,
  towerType: TowerType,
): number {
  const range = TOWER_SPECS[towerType].rangeMilli;
  const rangeSq = range * range;
  const { xMilli: sx, yMilli: sy } = cellCenterMilli(slot.row, slot.col);
  let score = 0;

  for (const path of level.paths) {
    const segCount = path.cells.length - 1;
    for (let seg = 0; seg < segCount; seg += 1) {
      const c0 = path.cells[seg];
      const c1 = path.cells[seg + 1];
      const dCol = c1.col - c0.col;
      const dRow = c1.row - c0.row;
      const baseX = c0.col * CELL_MILLI + 500;
      const baseY = c0.row * CELL_MILLI + 500;
      for (let step = 0; step <= 750; step += 250) {
        const px = baseX + dCol * step;
        const py = baseY + dRow * step;
        if (distSqMilli(sx, sy, px, py) <= rangeSq) {
          score += 1;
        }
      }
    }
  }
  return score;
}

export type ScheduledSpawn = {
  readonly spawnTick: number;
  readonly waveIndex: number;
  readonly pathIndex: number;
  readonly pathId: string;
  readonly packetType: PacketType;
  readonly maxHp: number;
  readonly speedMilliPerTick: number;
  readonly halfSpeedMilliPerTick: number;
};

export type CompiledPath = {
  readonly id: string;
  readonly totalLengthMilli: number;
  readonly lutOffset: number;
  readonly segBaseX: Int32Array;
  readonly segBaseY: Int32Array;
  readonly segDCol: Int32Array;
  readonly segDRow: Int32Array;
  readonly segHeading: Int32Array;
};

export type CompiledLevel = {
  readonly schedule: readonly ScheduledSpawn[];
  readonly schedTick: Int32Array;
  readonly schedPathIdx: Int32Array;
  readonly schedTotalLen: Int32Array;
  readonly schedLutOffset: Int32Array;
  readonly schedSpeed: Int32Array;
  readonly schedHalfSpeed: Int32Array;
  readonly schedMaxHp: Int32Array;
  readonly paths: readonly CompiledPath[];
  readonly flatRangeMask: Int32Array | null;
  readonly slotIndexById: ReadonlyMap<string, number>;
  readonly slotX: Int32Array;
  readonly slotY: Int32Array;
  readonly allowedSet: ReadonlySet<TowerType>;
  readonly coreXMilli: number;
  readonly coreYMilli: number;
};

const compiledCache = new WeakMap<PublicFirewallLevel, CompiledLevel>();

export const KIND_COOLDOWN = [
  TOWER_SPECS.laser.cooldownTicks,
  TOWER_SPECS.slow.cooldownTicks,
  TOWER_SPECS.emp.cooldownTicks,
] as const;

export const KIND_DAMAGE = [
  TOWER_SPECS.laser.damage,
  TOWER_SPECS.slow.damage,
  TOWER_SPECS.emp.damage,
] as const;

export const KIND_SLOW_TICKS = [
  TOWER_SPECS.laser.slowTicks,
  TOWER_SPECS.slow.slowTicks,
  TOWER_SPECS.emp.slowTicks,
] as const;

export const KIND_RANGE_SQ = [
  TOWER_SPECS.laser.rangeMilli * TOWER_SPECS.laser.rangeMilli,
  TOWER_SPECS.slow.rangeMilli * TOWER_SPECS.slow.rangeMilli,
  TOWER_SPECS.emp.rangeMilli * TOWER_SPECS.emp.rangeMilli,
] as const;

function compilePath(path: FirewallPath, lutOffset: number): CompiledPath {
  const segCount = Math.max(1, path.cells.length - 1);
  const totalLengthMilli = (path.cells.length - 1) * CELL_MILLI;
  const segBaseX = new Int32Array(segCount);
  const segBaseY = new Int32Array(segCount);
  const segDCol = new Int32Array(segCount);
  const segDRow = new Int32Array(segCount);
  const segHeading = new Int32Array(segCount);

  for (let i = 0; i < segCount; i += 1) {
    const c0 = path.cells[i];
    const c1 = path.cells[i + 1] ?? c0;
    const dCol = c1.col - c0.col;
    const dRow = c1.row - c0.row;
    segBaseX[i] = c0.col * CELL_MILLI + 500;
    segBaseY[i] = c0.row * CELL_MILLI + 500;
    segDCol[i] = dCol;
    segDRow[i] = dRow;
    segHeading[i] = dCol > 0 ? 0 : dRow > 0 ? 90 : dCol < 0 ? 180 : 270;
  }

  return {
    id: path.id,
    totalLengthMilli,
    lutOffset,
    segBaseX,
    segBaseY,
    segDCol,
    segDRow,
    segHeading,
  };
}

export function getCompiledLevel(level: PublicFirewallLevel): CompiledLevel {
  const cached = compiledCache.get(level);
  if (cached) return cached;

  const slotIndexById = new Map<string, number>();
  const slotX = new Int32Array(level.buildSlots.length);
  const slotY = new Int32Array(level.buildSlots.length);
  level.buildSlots.forEach((slot, idx) => {
    slotIndexById.set(slot.id, idx);
    slotX[idx] = slot.col * CELL_MILLI + 500;
    slotY[idx] = slot.row * CELL_MILLI + 500;
  });

  const pathIndexById = new Map<string, number>();
  let totalLutLen = 0;
  const compiledPaths = level.paths.map((p, idx) => {
    pathIndexById.set(p.id, idx);
    const cp = compilePath(p, totalLutLen);
    totalLutLen += cp.totalLengthMilli;
    return cp;
  });

  let flatRangeMask: Int32Array | null = null;
  if (slotX.length <= 10 && totalLutLen > 0 && totalLutLen <= 60000) {
    flatRangeMask = new Int32Array(totalLutLen);
    const slotCount = slotX.length;
    const r0 = KIND_RANGE_SQ[0];
    const r1 = KIND_RANGE_SQ[1];
    const r2 = KIND_RANGE_SQ[2];

    for (let pIdx = 0; pIdx < compiledPaths.length; pIdx += 1) {
      const cp = compiledPaths[pIdx];
      const segCount = cp.segBaseX.length;
      for (let seg = 0; seg < segCount; seg += 1) {
        const bx = cp.segBaseX[seg];
        const by = cp.segBaseY[seg];
        const dc = cp.segDCol[seg];
        const dr = cp.segDRow[seg];
        const baseOut = cp.lutOffset + seg * CELL_MILLI;
        for (let off = 0; off < CELL_MILLI; off += 1) {
          const px = bx + dc * off;
          const py = by + dr * off;
          let mask = 0;
          for (let s = 0; s < slotCount; s += 1) {
            const dx = slotX[s] - px;
            const dy = slotY[s] - py;
            const dSq = dx * dx + dy * dy;
            const shift = s * 3;
            if (dSq <= r0) mask |= 1 << shift;
            if (dSq <= r1) mask |= 1 << (shift + 1);
            if (dSq <= r2) mask |= 1 << (shift + 2);
          }
          flatRangeMask[baseOut + off] = mask;
        }
      }
    }
  }

  const raw: {
    spawnTick: number;
    waveIndex: number;
    groupIndex: number;
    itemIndex: number;
    pathIndex: number;
    pathId: string;
    packetType: PacketType;
    maxHp: number;
    speedMilliPerTick: number;
  }[] = [];

  level.waves.forEach((wave, waveIndex) => {
    wave.groups.forEach((group, groupIndex) => {
      const pathIndex = pathIndexById.get(group.pathId);
      if (pathIndex === undefined) return;
      const spec = PACKET_SPECS[group.packetType];
      const maxHp = group.hpOverride ?? spec.maxHp;
      const speedMilliPerTick =
        group.speedMilliPerTickOverride ?? spec.speedMilliPerTick;
      const baseTick = wave.startTick + (group.delayTicks ?? 0);

      for (let i = 0; i < group.count; i += 1) {
        raw.push({
          spawnTick: baseTick + i * group.intervalTicks,
          waveIndex,
          groupIndex,
          itemIndex: i,
          pathIndex,
          pathId: group.pathId,
          packetType: group.packetType,
          maxHp,
          speedMilliPerTick,
        });
      }
    });
  });

  raw.sort((a, b) => {
    if (a.spawnTick !== b.spawnTick) return a.spawnTick - b.spawnTick;
    if (a.waveIndex !== b.waveIndex) return a.waveIndex - b.waveIndex;
    if (a.groupIndex !== b.groupIndex) return a.groupIndex - b.groupIndex;
    return a.itemIndex - b.itemIndex;
  });

  const n = raw.length;
  const schedTick = new Int32Array(n);
  const schedPathIdx = new Int32Array(n);
  const schedTotalLen = new Int32Array(n);
  const schedLutOffset = new Int32Array(n);
  const schedSpeed = new Int32Array(n);
  const schedHalfSpeed = new Int32Array(n);
  const schedMaxHp = new Int32Array(n);

  const schedule: ScheduledSpawn[] = raw.map((item, idx) => {
    const half = Math.trunc(item.speedMilliPerTick / 2);
    const cp = compiledPaths[item.pathIndex];
    schedTick[idx] = item.spawnTick;
    schedPathIdx[idx] = item.pathIndex;
    schedTotalLen[idx] = cp.totalLengthMilli;
    schedLutOffset[idx] = cp.lutOffset;
    schedSpeed[idx] = item.speedMilliPerTick;
    schedHalfSpeed[idx] = half;
    schedMaxHp[idx] = item.maxHp;
    return {
      spawnTick: item.spawnTick,
      waveIndex: item.waveIndex,
      pathIndex: item.pathIndex,
      pathId: item.pathId,
      packetType: item.packetType,
      maxHp: item.maxHp,
      speedMilliPerTick: item.speedMilliPerTick,
      halfSpeedMilliPerTick: half,
    };
  });

  const coreCenter = cellCenterMilli(level.core.row, level.core.col);

  const compiled: CompiledLevel = {
    schedule,
    schedTick,
    schedPathIdx,
    schedTotalLen,
    schedLutOffset,
    schedSpeed,
    schedHalfSpeed,
    schedMaxHp,
    paths: compiledPaths,
    flatRangeMask,
    slotIndexById,
    slotX,
    slotY,
    allowedSet: new Set<TowerType>(level.allowedTowers),
    coreXMilli: coreCenter.xMilli,
    coreYMilli: coreCenter.yMilli,
  };
  compiledCache.set(level, compiled);
  return compiled;
}
