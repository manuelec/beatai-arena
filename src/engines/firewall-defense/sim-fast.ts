import {
  KIND_COOLDOWN,
  KIND_DAMAGE,
  KIND_RANGE_SQ,
  KIND_SLOW_TICKS,
  getCompiledLevel,
  type CompiledLevel,
} from "./sim-compiled.ts";
import {
  CELL_MILLI,
  MAX_SIMULATION_TICKS,
  TOWER_SPECS,
  type PlacedTower,
  type PublicFirewallLevel,
  type SimulateOptions,
  type SimulationResult,
  type TowerType,
} from "./types.ts";

// Pre-allocated flat scratch buffers for zero-allocation solver sweeps (`recordFrames === false`).
export const SCRATCH_CAP = 128;
const sPktId = new Int32Array(SCRATCH_CAP);
const sPktPathIdx = new Int32Array(SCRATCH_CAP);
const sPktLutOffset = new Int32Array(SCRATCH_CAP);
const sPktTotalLen = new Int32Array(SCRATCH_CAP);
const sPktSpeed = new Int32Array(SCRATCH_CAP);
const sPktHalfSpeed = new Int32Array(SCRATCH_CAP);
const sPktHp = new Int32Array(SCRATCH_CAP);
const sPktProgress = new Int32Array(SCRATCH_CAP);
const sPktSlow = new Int32Array(SCRATCH_CAP);
const sPktMask = new Int32Array(SCRATCH_CAP);
const sPktX = new Int32Array(SCRATCH_CAP);
const sPktY = new Int32Array(SCRATCH_CAP);

export const TOWER_CAP = 16;
const sTwSlotIdx = new Int32Array(TOWER_CAP);
const sTwKind = new Int32Array(TOWER_CAP); // 0 = laser, 1 = slow, 2 = emp
const sTwBit = new Int32Array(TOWER_CAP);
const sTwX = new Int32Array(TOWER_CAP);
const sTwY = new Int32Array(TOWER_CAP);
const sTwRangeSq = new Int32Array(TOWER_CAP);
const sTwCooldownMax = new Int32Array(TOWER_CAP);
const sTwDamage = new Int32Array(TOWER_CAP);
const sTwSlowTicks = new Int32Array(TOWER_CAP);
const sTwCooldown = new Int32Array(TOWER_CAP);

/**
 * Ultra-fast bitmask-LUT survival check when `sTw*` arrays are already populated
 * in ascending `slotIndex` order (`towerCount` towers, `flatRangeMask !== null`).
 */
function runPreparedBitmaskSurvival(
  compiled: CompiledLevel,
  towerCount: number,
): boolean {
  const flatMask = compiled.flatRangeMask!;
  const schedTick = compiled.schedTick;
  const schedTotalLen = compiled.schedTotalLen;
  const schedLutOffset = compiled.schedLutOffset;
  const schedSpeed = compiled.schedSpeed;
  const schedHalfSpeed = compiled.schedHalfSpeed;
  const schedMaxHp = compiled.schedMaxHp;
  const totalPackets = schedTick.length;

  let unionTowerMask = 0;
  for (let t = 0; t < towerCount; t += 1) {
    sTwCooldown[t] = 0;
    unionTowerMask |= sTwBit[t];
  }

  let activeCount = 0;
  let nextSpawnCursor = 0;
  let nextPacketId = 0;
  let activeRangeUnion = 0;

  for (let tick = 0; tick < MAX_SIMULATION_TICKS; tick += 1) {
    while (
      nextSpawnCursor < totalPackets &&
      schedTick[nextSpawnCursor] <= tick
    ) {
      const lutOff = schedLutOffset[nextSpawnCursor];
      const m0 = flatMask[lutOff];
      const idx = activeCount;
      sPktId[idx] = nextPacketId;
      nextPacketId += 1;
      sPktLutOffset[idx] = lutOff;
      sPktTotalLen[idx] = schedTotalLen[nextSpawnCursor];
      sPktSpeed[idx] = schedSpeed[nextSpawnCursor];
      sPktHalfSpeed[idx] = schedHalfSpeed[nextSpawnCursor];
      sPktHp[idx] = schedMaxHp[nextSpawnCursor];
      sPktProgress[idx] = 0;
      sPktSlow[idx] = 0;
      sPktMask[idx] = m0;
      activeRangeUnion |= m0;
      activeCount += 1;
      nextSpawnCursor += 1;
    }

    const canAnyTowerHit = (activeRangeUnion & unionTowerMask) !== 0;
    for (let t = 0; t < towerCount; t += 1) {
      const cd = sTwCooldown[t];
      if (cd > 0) {
        if (cd > 1) {
          sTwCooldown[t] = cd - 1;
          continue;
        }
        sTwCooldown[t] = 0;
      }
      if (!canAnyTowerHit || (activeRangeUnion & sTwBit[t]) === 0) continue;

      const twBit = sTwBit[t];
      if (sTwKind[t] === 0) {
        let bestIdx = -1;
        let bestRemaining = 2147483647;
        for (let p = 0; p < activeCount; p += 1) {
          if ((sPktMask[p] & twBit) === 0 || sPktHp[p] <= 0) continue;
          const rem = sPktTotalLen[p] - sPktProgress[p];
          if (
            rem < bestRemaining ||
            (rem === bestRemaining &&
              bestIdx >= 0 &&
              sPktId[p] < sPktId[bestIdx])
          ) {
            bestRemaining = rem;
            bestIdx = p;
          }
        }
        if (bestIdx >= 0) {
          sPktHp[bestIdx] -= sTwDamage[t];
          sTwCooldown[t] = sTwCooldownMax[t];
        }
      } else {
        let hitAny = false;
        const dmg = sTwDamage[t];
        const slowTicks = sTwSlowTicks[t];
        for (let p = 0; p < activeCount; p += 1) {
          if ((sPktMask[p] & twBit) === 0 || sPktHp[p] <= 0) continue;
          hitAny = true;
          sPktHp[p] -= dmg;
          if (slowTicks > sPktSlow[p]) {
            sPktSlow[p] = slowTicks;
          }
        }
        if (hitAny) {
          sTwCooldown[t] = sTwCooldownMax[t];
        }
      }
    }

    let writeIdx = 0;
    let nextRangeUnion = 0;
    for (let p = 0; p < activeCount; p += 1) {
      if (sPktHp[p] <= 0) continue;

      const slow = sPktSlow[p];
      const nextProgress =
        sPktProgress[p] + (slow > 0 ? sPktHalfSpeed[p] : sPktSpeed[p]);
      const totalLen = sPktTotalLen[p];
      if (nextProgress >= totalLen) {
        return false;
      }

      const lutOff = sPktLutOffset[p];
      const nextMask = flatMask[lutOff + nextProgress];
      nextRangeUnion |= nextMask;
      if (writeIdx !== p) {
        sPktId[writeIdx] = sPktId[p];
        sPktLutOffset[writeIdx] = lutOff;
        sPktTotalLen[writeIdx] = totalLen;
        sPktSpeed[writeIdx] = sPktSpeed[p];
        sPktHalfSpeed[writeIdx] = sPktHalfSpeed[p];
        sPktHp[writeIdx] = sPktHp[p];
      }
      sPktProgress[writeIdx] = nextProgress;
      sPktSlow[writeIdx] = slow > 0 ? slow - 1 : 0;
      sPktMask[writeIdx] = nextMask;
      writeIdx += 1;
    }
    activeCount = writeIdx;
    activeRangeUnion = nextRangeUnion;

    if (activeCount === 0) {
      if (nextSpawnCursor >= totalPackets) {
        return true;
      }
      const nextTick = schedTick[nextSpawnCursor];
      if (nextTick > tick + 1 && nextTick < MAX_SIMULATION_TICKS) {
        const jump = nextTick - (tick + 1);
        for (let t = 0; t < towerCount; t += 1) {
          const cd = sTwCooldown[t] - jump;
          sTwCooldown[t] = cd > 0 ? cd : 0;
        }
        tick = nextTick - 1;
      }
    }
  }

  return activeCount === 0;
}

/**
 * Exhaustive full-budget placement sweep used by `analyzeFirewallBalance`.
 * Uses direct integer slot/kind indices and the flat L1-cache bitmask LUT
 * when `buildSlots.length <= 10` (`< 20ms` for 2,835 Intermediate placements).
 */
export function sweepFullBudgetSurvivalFast(
  level: PublicFirewallLevel,
  maxPlacements: number,
  fallbackSimulate: (
    lvl: PublicFirewallLevel,
    placement: readonly PlacedTower[],
    options?: SimulateOptions,
  ) => SimulationResult,
): {
  evaluatedPlacements: number;
  winningPlacements: number;
  monocultureWinSet: Set<TowerType>;
} {
  const compiled = getCompiledLevel(level);
  const slots = level.buildSlots;
  const types = level.allowedTowers;
  const k = Math.min(level.budget, slots.length);
  const allSlotCombos: number[][] = [];

  function pickSlots(start: number, chosen: number[]): void {
    if (chosen.length === k) {
      allSlotCombos.push(chosen.slice());
      return;
    }
    const remainingNeeded = k - chosen.length;
    for (let i = start; i <= slots.length - remainingNeeded; i += 1) {
      chosen.push(i);
      pickSlots(i + 1, chosen);
      chosen.pop();
    }
  }
  pickSlots(0, []);

  const typeCount = types.length;
  const typeKinds = types.map((t) =>
    t === "laser" ? 0 : t === "slow" ? 1 : 2,
  );
  const typeAssignmentsCount = Math.pow(typeCount, k);
  const totalCombinations = allSlotCombos.length * typeAssignmentsCount;
  const stride =
    totalCombinations > maxPlacements
      ? Math.ceil(totalCombinations / maxPlacements)
      : 1;

  const canFast =
    compiled.flatRangeMask !== null &&
    compiled.schedTick.length <= SCRATCH_CAP &&
    k <= TOWER_CAP;

  const fallbackCursor: { slotId: string; towerType: TowerType }[] = canFast
    ? []
    : Array.from({ length: k }, () => ({ slotId: "", towerType: "laser" }));

  let evaluatedPlacements = 0;
  let winningPlacements = 0;
  const monocultureWinSet = new Set<TowerType>();
  let flatIdx = 0;

  for (let c = 0; c < allSlotCombos.length; c += 1) {
    const combo = allSlotCombos[c];
    if (canFast) {
      for (let j = 0; j < k; j += 1) {
        sTwSlotIdx[j] = combo[j];
      }
    } else {
      for (let j = 0; j < k; j += 1) {
        fallbackCursor[j].slotId = slots[combo[j]].id;
      }
    }

    for (let mask = 0; mask < typeAssignmentsCount; mask += 1) {
      if (flatIdx % stride === 0) {
        let rem = mask;
        const firstTypeIdx = rem % typeCount;
        let allSame = k > 0;

        if (canFast) {
          for (let j = 0; j < k; j += 1) {
            const tIdx = rem % typeCount;
            rem = Math.trunc(rem / typeCount);
            if (tIdx !== firstTypeIdx) allSame = false;
            const kind = typeKinds[tIdx];
            sTwKind[j] = kind;
            sTwBit[j] = 1 << (combo[j] * 3 + kind);
            sTwCooldownMax[j] = KIND_COOLDOWN[kind];
            sTwDamage[j] = KIND_DAMAGE[kind];
            sTwSlowTicks[j] = KIND_SLOW_TICKS[kind];
          }
          evaluatedPlacements += 1;
          if (runPreparedBitmaskSurvival(compiled, k)) {
            winningPlacements += 1;
            if (allSame) {
              monocultureWinSet.add(types[firstTypeIdx]);
            }
          }
        } else {
          for (let j = 0; j < k; j += 1) {
            const tIdx = rem % typeCount;
            rem = Math.trunc(rem / typeCount);
            if (tIdx !== firstTypeIdx) allSame = false;
            fallbackCursor[j].towerType = types[tIdx];
          }
          evaluatedPlacements += 1;
          if (
            fallbackSimulate(level, fallbackCursor, {
              recordFrames: false,
              earlyExitOnLeak: true,
            }).coreSurvived
          ) {
            winningPlacements += 1;
            if (allSame) {
              monocultureWinSet.add(types[firstTypeIdx]);
            }
          }
        }
      }
      flatIdx += 1;
    }
  }

  return { evaluatedPlacements, winningPlacements, monocultureWinSet };
}

export function simulateHeadlessFast(
  level: PublicFirewallLevel,
  compiled: CompiledLevel,
  placement: readonly PlacedTower[],
  earlyExitOnLeak: boolean,
): SimulationResult {
  const flatMask = compiled.flatRangeMask;
  const useBitmask = flatMask !== null;
  const schedTick = compiled.schedTick;
  const schedPathIdx = compiled.schedPathIdx;
  const schedTotalLen = compiled.schedTotalLen;
  const schedLutOffset = compiled.schedLutOffset;
  const schedSpeed = compiled.schedSpeed;
  const schedHalfSpeed = compiled.schedHalfSpeed;
  const schedMaxHp = compiled.schedMaxHp;
  const totalPackets = schedTick.length;

  let seenMask = 0;
  let spent = 0;
  let towerCount = 0;

  for (let i = 0; i < placement.length && towerCount < TOWER_CAP; i += 1) {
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

    const kind =
      item.towerType === "laser" ? 0 : item.towerType === "slow" ? 1 : 2;

    let pos = towerCount;
    while (pos > 0 && sTwSlotIdx[pos - 1] > slotIndex) {
      sTwSlotIdx[pos] = sTwSlotIdx[pos - 1];
      sTwKind[pos] = sTwKind[pos - 1];
      sTwBit[pos] = sTwBit[pos - 1];
      sTwX[pos] = sTwX[pos - 1];
      sTwY[pos] = sTwY[pos - 1];
      sTwRangeSq[pos] = sTwRangeSq[pos - 1];
      sTwCooldownMax[pos] = sTwCooldownMax[pos - 1];
      sTwDamage[pos] = sTwDamage[pos - 1];
      sTwSlowTicks[pos] = sTwSlowTicks[pos - 1];
      sTwCooldown[pos] = 0;
      pos -= 1;
    }

    sTwSlotIdx[pos] = slotIndex;
    sTwKind[pos] = kind;
    sTwBit[pos] = 1 << (slotIndex * 3 + kind);
    sTwX[pos] = compiled.slotX[slotIndex];
    sTwY[pos] = compiled.slotY[slotIndex];
    sTwRangeSq[pos] = spec.rangeMilli * spec.rangeMilli;
    sTwCooldownMax[pos] = spec.cooldownTicks;
    sTwDamage[pos] = spec.damage;
    sTwSlowTicks[pos] = spec.slowTicks;
    sTwCooldown[pos] = 0;
    towerCount += 1;
  }

  let activeCount = 0;
  let nextSpawnCursor = 0;
  let nextPacketId = 0;
  let leakedCount = 0;
  let neutralizedCount = 0;
  let firstBreachPathIdx = -1;

  let tick = 0;
  for (; tick < MAX_SIMULATION_TICKS; tick += 1) {
    while (
      nextSpawnCursor < totalPackets &&
      schedTick[nextSpawnCursor] <= tick
    ) {
      const pathIdx = schedPathIdx[nextSpawnCursor];
      const lutOff = schedLutOffset[nextSpawnCursor];
      const idx = activeCount;
      sPktId[idx] = nextPacketId;
      nextPacketId += 1;
      sPktPathIdx[idx] = pathIdx;
      sPktLutOffset[idx] = lutOff;
      sPktTotalLen[idx] = schedTotalLen[nextSpawnCursor];
      sPktSpeed[idx] = schedSpeed[nextSpawnCursor];
      sPktHalfSpeed[idx] = schedHalfSpeed[nextSpawnCursor];
      sPktHp[idx] = schedMaxHp[nextSpawnCursor];
      sPktProgress[idx] = 0;
      sPktSlow[idx] = 0;
      if (useBitmask) {
        sPktMask[idx] = flatMask[lutOff];
      } else {
        const path = compiled.paths[pathIdx];
        sPktX[idx] = path.segBaseX[0];
        sPktY[idx] = path.segBaseY[0];
      }
      activeCount += 1;
      nextSpawnCursor += 1;
    }

    for (let t = 0; t < towerCount; t += 1) {
      if (sTwCooldown[t] > 0) {
        sTwCooldown[t] -= 1;
      }
      if (sTwCooldown[t] > 0 || activeCount === 0) continue;

      if (useBitmask) {
        const twBit = sTwBit[t];
        if (sTwKind[t] === 0) {
          let bestIdx = -1;
          let bestRemaining = 2147483647;
          for (let p = 0; p < activeCount; p += 1) {
            if (sPktHp[p] <= 0 || (sPktMask[p] & twBit) === 0) continue;
            const rem = sPktTotalLen[p] - sPktProgress[p];
            if (
              rem < bestRemaining ||
              (rem === bestRemaining &&
                bestIdx >= 0 &&
                sPktId[p] < sPktId[bestIdx])
            ) {
              bestRemaining = rem;
              bestIdx = p;
            }
          }
          if (bestIdx >= 0) {
            sPktHp[bestIdx] -= sTwDamage[t];
            sTwCooldown[t] = sTwCooldownMax[t];
          }
        } else {
          let hitAny = false;
          const dmg = sTwDamage[t];
          const slowTicks = sTwSlowTicks[t];
          for (let p = 0; p < activeCount; p += 1) {
            if (sPktHp[p] <= 0 || (sPktMask[p] & twBit) === 0) continue;
            hitAny = true;
            sPktHp[p] -= dmg;
            if (slowTicks > sPktSlow[p]) {
              sPktSlow[p] = slowTicks;
            }
          }
          if (hitAny) {
            sTwCooldown[t] = sTwCooldownMax[t];
          }
        }
      } else {
        const tx = sTwX[t];
        const ty = sTwY[t];
        const rSq = sTwRangeSq[t];

        if (sTwKind[t] === 0) {
          let bestIdx = -1;
          let bestRemaining = 2147483647;
          for (let p = 0; p < activeCount; p += 1) {
            if (sPktHp[p] <= 0) continue;
            const dx = tx - sPktX[p];
            const dy = ty - sPktY[p];
            if (dx * dx + dy * dy > rSq) continue;
            const rem = sPktTotalLen[p] - sPktProgress[p];
            if (
              rem < bestRemaining ||
              (rem === bestRemaining &&
                bestIdx >= 0 &&
                sPktId[p] < sPktId[bestIdx])
            ) {
              bestRemaining = rem;
              bestIdx = p;
            }
          }
          if (bestIdx >= 0) {
            sPktHp[bestIdx] -= sTwDamage[t];
            sTwCooldown[t] = sTwCooldownMax[t];
          }
        } else {
          let hitAny = false;
          const dmg = sTwDamage[t];
          const slowTicks = sTwSlowTicks[t];
          for (let p = 0; p < activeCount; p += 1) {
            if (sPktHp[p] <= 0) continue;
            const dx = tx - sPktX[p];
            const dy = ty - sPktY[p];
            if (dx * dx + dy * dy <= rSq) {
              hitAny = true;
              sPktHp[p] -= dmg;
              if (slowTicks > sPktSlow[p]) {
                sPktSlow[p] = slowTicks;
              }
            }
          }
          if (hitAny) {
            sTwCooldown[t] = sTwCooldownMax[t];
          }
        }
      }
    }

    let writeIdx = 0;
    for (let p = 0; p < activeCount; p += 1) {
      if (sPktHp[p] <= 0) {
        neutralizedCount += 1;
        continue;
      }

      const slow = sPktSlow[p];
      const stepMilli = slow > 0 ? sPktHalfSpeed[p] : sPktSpeed[p];
      const nextSlow = slow > 0 ? slow - 1 : 0;
      const nextProgress = sPktProgress[p] + stepMilli;
      const totalLen = sPktTotalLen[p];

      if (nextProgress >= totalLen) {
        leakedCount += 1;
        if (firstBreachPathIdx < 0) {
          firstBreachPathIdx = sPktPathIdx[p];
        }
        if (earlyExitOnLeak) {
          return {
            coreSurvived: false,
            leakedCount,
            neutralizedCount,
            totalPackets,
            totalTicks: tick + 1,
            firstBreachPathId: compiled.paths[firstBreachPathIdx].id,
            frames: [],
          };
        }
        continue;
      }

      const pathIdx = sPktPathIdx[p];
      const lutOff = sPktLutOffset[p];

      if (writeIdx !== p) {
        sPktId[writeIdx] = sPktId[p];
        sPktPathIdx[writeIdx] = pathIdx;
        sPktLutOffset[writeIdx] = lutOff;
        sPktTotalLen[writeIdx] = totalLen;
        sPktSpeed[writeIdx] = sPktSpeed[p];
        sPktHalfSpeed[writeIdx] = sPktHalfSpeed[p];
        sPktHp[writeIdx] = sPktHp[p];
      }
      sPktProgress[writeIdx] = nextProgress;
      sPktSlow[writeIdx] = nextSlow;
      if (useBitmask) {
        sPktMask[writeIdx] = flatMask[lutOff + nextProgress];
      } else {
        const path = compiled.paths[pathIdx];
        const segIndex = Math.trunc(nextProgress / CELL_MILLI);
        const segOffset = nextProgress - segIndex * CELL_MILLI;
        sPktX[writeIdx] =
          path.segBaseX[segIndex] + path.segDCol[segIndex] * segOffset;
        sPktY[writeIdx] =
          path.segBaseY[segIndex] + path.segDRow[segIndex] * segOffset;
      }
      writeIdx += 1;
    }
    activeCount = writeIdx;

    if (activeCount === 0) {
      if (nextSpawnCursor >= totalPackets) {
        tick += 1;
        break;
      }
      const nextTick = schedTick[nextSpawnCursor];
      if (nextTick > tick + 1 && nextTick < MAX_SIMULATION_TICKS) {
        const jump = nextTick - (tick + 1);
        for (let t = 0; t < towerCount; t += 1) {
          const cd = sTwCooldown[t] - jump;
          sTwCooldown[t] = cd > 0 ? cd : 0;
        }
        tick = nextTick - 1;
      }
    }
  }

  if (activeCount > 0) {
    leakedCount += activeCount;
    if (firstBreachPathIdx < 0) {
      firstBreachPathIdx = sPktPathIdx[0];
    }
  }

  return {
    coreSurvived: leakedCount === 0,
    leakedCount,
    neutralizedCount,
    totalPackets,
    totalTicks: tick,
    firstBreachPathId:
      firstBreachPathIdx >= 0 ? compiled.paths[firstBreachPathIdx].id : null,
    frames: [],
  };
}
