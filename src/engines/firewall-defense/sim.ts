import {
  getCompiledLevel,
  type CompiledLevel,
  type CompiledPath,
} from "./sim-compiled.ts";
import {
  SCRATCH_CAP,
  TOWER_CAP,
  simulateHeadlessFast,
  sweepFullBudgetSurvivalFast,
} from "./sim-fast.ts";
import {
  CELL_MILLI,
  MAX_SIMULATION_TICKS,
  TOWER_SPECS,
  type FrameEffect,
  type FramePacket,
  type PacketType,
  type PlacedTower,
  type PublicFirewallLevel,
  type SimulateOptions,
  type SimulationFrame,
  type SimulationResult,
  type TowerType,
} from "./types.ts";

export {
  cellCenterMilli,
  coveredPathCells,
  distSqMilli,
  slotCoverageScore,
} from "./sim-compiled.ts";

export function sweepFullBudgetSurvival(
  level: PublicFirewallLevel,
  maxPlacements: number,
): {
  evaluatedPlacements: number;
  winningPlacements: number;
  monocultureWinSet: Set<TowerType>;
} {
  return sweepFullBudgetSurvivalFast(level, maxPlacements, simulateDefense);
}

type ActivePacket = {
  readonly id: number;
  readonly packetType: PacketType;
  readonly pathIndex: number;
  readonly pathId: string;
  readonly totalLengthMilli: number;
  readonly maxHp: number;
  readonly speedMilliPerTick: number;
  readonly halfSpeedMilliPerTick: number;
  hp: number;
  progressMilli: number;
  slowRemainingTicks: number;
  xMilli: number;
  yMilli: number;
  headingDeg: 0 | 90 | 180 | 270;
};

type ActiveTower = {
  readonly slotIndex: number;
  readonly slotId: string;
  readonly towerType: TowerType;
  readonly xMilli: number;
  readonly yMilli: number;
  readonly rangeMilli: number;
  readonly rangeSq: number;
  readonly cooldownTicks: number;
  readonly damage: number;
  readonly slowTicks: number;
  readonly visualTicks: number;
  cooldown: number;
};

type LiveEffect =
  | {
      kind: "laser";
      id: number;
      slotId: string;
      fromXMilli: number;
      fromYMilli: number;
      toXMilli: number;
      toYMilli: number;
      targetPacketId: number;
      ageTicks: number;
      durationTicks: number;
    }
  | {
      kind: "slow" | "emp";
      id: number;
      slotId: string;
      xMilli: number;
      yMilli: number;
      rangeMilli: number;
      ageTicks: number;
      durationTicks: number;
    }
  | {
      kind: "pop" | "breach";
      id: number;
      xMilli: number;
      yMilli: number;
      packetType: PacketType;
      ageTicks: number;
      durationTicks: number;
    };

function updatePacketPosition(packet: ActivePacket, path: CompiledPath): void {
  const clamped = Math.max(
    0,
    Math.min(packet.totalLengthMilli - 1, packet.progressMilli),
  );
  const segIndex = Math.trunc(clamped / CELL_MILLI);
  const segOffset = clamped - segIndex * CELL_MILLI;
  packet.xMilli = path.segBaseX[segIndex] + path.segDCol[segIndex] * segOffset;
  packet.yMilli = path.segBaseY[segIndex] + path.segDRow[segIndex] * segOffset;
  packet.headingDeg = path.segHeading[segIndex] as 0 | 90 | 180 | 270;
}

function buildActiveTowers(
  level: PublicFirewallLevel,
  compiled: CompiledLevel,
  placement: readonly PlacedTower[],
): ActiveTower[] {
  let seenMask = 0;
  const towers: ActiveTower[] = [];
  let spent = 0;

  for (let i = 0; i < placement.length; i += 1) {
    const item = placement[i];
    const slotIndex = compiled.slotIndexById.get(item.slotId);
    if (slotIndex === undefined) continue;
    const bit = 1 << slotIndex;
    if ((seenMask & bit) !== 0) continue;
    if (!compiled.allowedSet.has(item.towerType)) continue;
    const spec = TOWER_SPECS[item.towerType];
    if (!spec || spent + spec.cost > level.budget) continue;

    seenMask |= bit;
    spent += spec.cost;
    towers.push({
      slotIndex,
      slotId: level.buildSlots[slotIndex].id,
      towerType: item.towerType,
      xMilli: compiled.slotX[slotIndex],
      yMilli: compiled.slotY[slotIndex],
      rangeMilli: spec.rangeMilli,
      rangeSq: spec.rangeMilli * spec.rangeMilli,
      cooldownTicks: spec.cooldownTicks,
      damage: spec.damage,
      slowTicks: spec.slowTicks,
      visualTicks: spec.visualTicks,
      cooldown: 0,
    });
  }

  if (towers.length > 1) {
    towers.sort((a, b) => a.slotIndex - b.slotIndex);
  }
  return towers;
}

/**
 * Runs a 100% deterministic integer fixed-point simulation of `placement`
 * against `level`. Bit-for-bit identical across Node.js and all browsers.
 */
export function simulateDefense(
  level: PublicFirewallLevel,
  placement: readonly PlacedTower[],
  options?: SimulateOptions,
): SimulationResult {
  const recordFrames = options?.recordFrames !== false;
  const earlyExitOnLeak = options?.earlyExitOnLeak === true;
  const compiled = getCompiledLevel(level);

  if (
    !recordFrames &&
    compiled.schedule.length <= SCRATCH_CAP &&
    level.buildSlots.length <= TOWER_CAP
  ) {
    return simulateHeadlessFast(level, compiled, placement, earlyExitOnLeak);
  }

  const schedule = compiled.schedule;
  const totalPackets = schedule.length;
  const towers = buildActiveTowers(level, compiled, placement);

  const activePackets: ActivePacket[] = [];
  const liveEffects: LiveEffect[] = [];
  const frames: SimulationFrame[] = [];

  let nextSpawnCursor = 0;
  let nextPacketId = 0;
  let nextEffectId = 0;
  let leakedCount = 0;
  let neutralizedCount = 0;
  let firstBreachPathId: string | null = null;
  let currentWaveIndex = 0;
  let trailingTicksLeft = recordFrames ? 4 : 0;

  let tick = 0;
  for (; tick < MAX_SIMULATION_TICKS; tick += 1) {
    while (
      nextSpawnCursor < totalPackets &&
      schedule[nextSpawnCursor].spawnTick <= tick
    ) {
      const entry = schedule[nextSpawnCursor];
      nextSpawnCursor += 1;
      if (entry.waveIndex > currentWaveIndex) {
        currentWaveIndex = entry.waveIndex;
      }
      const path = compiled.paths[entry.pathIndex];
      const pkt: ActivePacket = {
        id: nextPacketId,
        packetType: entry.packetType,
        pathIndex: entry.pathIndex,
        pathId: entry.pathId,
        totalLengthMilli: path.totalLengthMilli,
        maxHp: entry.maxHp,
        speedMilliPerTick: entry.speedMilliPerTick,
        halfSpeedMilliPerTick: entry.halfSpeedMilliPerTick,
        hp: entry.maxHp,
        progressMilli: 0,
        slowRemainingTicks: 0,
        xMilli: path.segBaseX[0],
        yMilli: path.segBaseY[0],
        headingDeg: path.segHeading[0] as 0 | 90 | 180 | 270,
      };
      nextPacketId += 1;
      activePackets.push(pkt);
    }

    const activeCountBeforeTowers = activePackets.length;
    for (let t = 0; t < towers.length; t += 1) {
      const tower = towers[t];
      if (tower.cooldown > 0) {
        tower.cooldown -= 1;
      }
      if (tower.cooldown > 0 || activeCountBeforeTowers === 0) continue;

      const tx = tower.xMilli;
      const ty = tower.yMilli;
      const rSq = tower.rangeSq;

      if (tower.towerType === "laser") {
        let bestPacket: ActivePacket | null = null;
        let bestRemaining = 2147483647;

        for (let p = 0; p < activeCountBeforeTowers; p += 1) {
          const pkt = activePackets[p];
          if (pkt.hp <= 0) continue;
          const dx = tx - pkt.xMilli;
          const dy = ty - pkt.yMilli;
          if (dx * dx + dy * dy > rSq) continue;
          const remaining = pkt.totalLengthMilli - pkt.progressMilli;
          if (
            remaining < bestRemaining ||
            (remaining === bestRemaining &&
              bestPacket !== null &&
              pkt.id < bestPacket.id)
          ) {
            bestRemaining = remaining;
            bestPacket = pkt;
          }
        }

        if (bestPacket !== null) {
          bestPacket.hp -= tower.damage;
          tower.cooldown = tower.cooldownTicks;
          if (recordFrames) {
            liveEffects.push({
              kind: "laser",
              id: nextEffectId,
              slotId: tower.slotId,
              fromXMilli: tx,
              fromYMilli: ty,
              toXMilli: bestPacket.xMilli,
              toYMilli: bestPacket.yMilli,
              targetPacketId: bestPacket.id,
              ageTicks: 0,
              durationTicks: tower.visualTicks,
            });
            nextEffectId += 1;
          }
        }
      } else {
        let hitAny = false;
        const dmg = tower.damage;
        const slowTicks = tower.slowTicks;
        for (let p = 0; p < activeCountBeforeTowers; p += 1) {
          const pkt = activePackets[p];
          if (pkt.hp <= 0) continue;
          const dx = tx - pkt.xMilli;
          const dy = ty - pkt.yMilli;
          if (dx * dx + dy * dy <= rSq) {
            hitAny = true;
            pkt.hp -= dmg;
            if (slowTicks > pkt.slowRemainingTicks) {
              pkt.slowRemainingTicks = slowTicks;
            }
          }
        }

        if (hitAny) {
          tower.cooldown = tower.cooldownTicks;
          if (recordFrames) {
            liveEffects.push({
              kind: tower.towerType,
              id: nextEffectId,
              slotId: tower.slotId,
              xMilli: tx,
              yMilli: ty,
              rangeMilli: tower.rangeMilli,
              ageTicks: 0,
              durationTicks: tower.visualTicks,
            });
            nextEffectId += 1;
          }
        }
      }
    }

    let writeIdx = 0;
    for (let p = 0; p < activePackets.length; p += 1) {
      const pkt = activePackets[p];
      if (pkt.hp <= 0) {
        neutralizedCount += 1;
        if (recordFrames) {
          liveEffects.push({
            kind: "pop",
            id: nextEffectId,
            xMilli: pkt.xMilli,
            yMilli: pkt.yMilli,
            packetType: pkt.packetType,
            ageTicks: 0,
            durationTicks: 4,
          });
          nextEffectId += 1;
        }
        continue;
      }

      const stepMilli =
        pkt.slowRemainingTicks > 0
          ? pkt.halfSpeedMilliPerTick
          : pkt.speedMilliPerTick;
      if (pkt.slowRemainingTicks > 0) {
        pkt.slowRemainingTicks -= 1;
      }

      pkt.progressMilli += stepMilli;
      if (pkt.progressMilli >= pkt.totalLengthMilli) {
        leakedCount += 1;
        if (firstBreachPathId === null) {
          firstBreachPathId = pkt.pathId;
        }
        if (earlyExitOnLeak) {
          return {
            coreSurvived: false,
            leakedCount,
            neutralizedCount,
            totalPackets,
            totalTicks: tick + 1,
            firstBreachPathId,
            frames: [],
          };
        }
        if (recordFrames) {
          liveEffects.push({
            kind: "breach",
            id: nextEffectId,
            xMilli: compiled.coreXMilli,
            yMilli: compiled.coreYMilli,
            packetType: pkt.packetType,
            ageTicks: 0,
            durationTicks: 6,
          });
          nextEffectId += 1;
        }
        continue;
      }

      updatePacketPosition(pkt, compiled.paths[pkt.pathIndex]);
      activePackets[writeIdx] = pkt;
      writeIdx += 1;
    }
    activePackets.length = writeIdx;

    if (recordFrames) {
      const packetById = new Map<number, ActivePacket>();
      for (let p = 0; p < activePackets.length; p += 1) {
        packetById.set(activePackets[p].id, activePackets[p]);
      }

      const frameEffects: FrameEffect[] = [];
      let effWrite = 0;
      for (let e = 0; e < liveEffects.length; e += 1) {
        const eff = liveEffects[e];
        const progressPermille = Math.trunc(
          (eff.ageTicks * 1000) / Math.max(1, eff.durationTicks),
        );
        if (eff.kind === "laser") {
          const tracked = packetById.get(eff.targetPacketId);
          if (tracked) {
            eff.toXMilli = tracked.xMilli;
            eff.toYMilli = tracked.yMilli;
          }
          frameEffects.push({
            kind: "laser",
            id: eff.id,
            slotId: eff.slotId,
            fromXMilli: eff.fromXMilli,
            fromYMilli: eff.fromYMilli,
            toXMilli: eff.toXMilli,
            toYMilli: eff.toYMilli,
            targetPacketId: eff.targetPacketId,
            progressPermille,
          });
        } else if (eff.kind === "slow" || eff.kind === "emp") {
          frameEffects.push({
            kind: eff.kind,
            id: eff.id,
            slotId: eff.slotId,
            xMilli: eff.xMilli,
            yMilli: eff.yMilli,
            rangeMilli: eff.rangeMilli,
            progressPermille,
          });
        } else if (eff.kind === "pop" || eff.kind === "breach") {
          frameEffects.push({
            kind: eff.kind,
            id: eff.id,
            xMilli: eff.xMilli,
            yMilli: eff.yMilli,
            packetType: eff.packetType,
            progressPermille,
          });
        }

        eff.ageTicks += 1;
        if (eff.ageTicks < eff.durationTicks) {
          liveEffects[effWrite] = eff;
          effWrite += 1;
        }
      }
      liveEffects.length = effWrite;

      const framePackets: FramePacket[] = activePackets.map((pkt) => ({
        id: pkt.id,
        packetType: pkt.packetType,
        pathId: pkt.pathId,
        xMilli: pkt.xMilli,
        yMilli: pkt.yMilli,
        hp: pkt.hp,
        maxHp: pkt.maxHp,
        slowed: pkt.slowRemainingTicks > 0,
        headingDeg: pkt.headingDeg,
      }));

      frames.push({
        tick,
        waveIndex: currentWaveIndex,
        leakedCount,
        neutralizedCount,
        packets: framePackets,
        effects: frameEffects,
      });
    }

    if (nextSpawnCursor >= totalPackets && activePackets.length === 0) {
      if (!recordFrames || trailingTicksLeft <= 0) {
        tick += 1;
        break;
      }
      trailingTicksLeft -= 1;
    }
  }

  if (activePackets.length > 0) {
    leakedCount += activePackets.length;
    if (firstBreachPathId === null) {
      firstBreachPathId = activePackets[0].pathId;
    }
  }

  return {
    coreSurvived: leakedCount === 0,
    leakedCount,
    neutralizedCount,
    totalPackets,
    totalTicks: tick,
    firstBreachPathId,
    frames,
  };
}
