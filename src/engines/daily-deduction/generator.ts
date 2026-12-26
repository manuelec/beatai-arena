import {
  POPCOUNT_16,
  buildCandidateCluesForSpeaker,
  cellRow,
  cellsToBitmask,
  compileClue,
  identitiesToMoleMask,
  neighbors8,
  type CompiledClue,
} from "./clues.ts";
import { verifyDailyPuzzle } from "./solver.ts";
import type {
  ClueKind,
  ClueSpec,
  DailyMode,
  DailyPuzzleDefinition,
  NodeIdentity,
  TruthRule,
} from "./types.ts";

export const CALLSIGN_POOL = [
  "Ada",
  "Leo",
  "Kai",
  "Noa",
  "Max",
  "Zoe",
  "Eli",
  "Mia",
  "Sam",
  "Rio",
  "Eva",
  "Teo",
  "Lux",
  "Ian",
  "Nia",
  "Vera",
  "Nico",
  "Iris",
  "Axel",
  "Luna",
  "Milo",
  "Sara",
  "Omar",
  "Cleo",
] as const;

export const DAILY_EPOCH_ISO = "2026-11-26" as const;
export const SEASON_1_DAILY_ISO = "2027-01-01" as const;

function hashStringFnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function parseIsoUtcDays(dateIso: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return Math.floor(Date.UTC(2026, 10, 26) / 86_400_000);
  }
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Formats a deterministic issue code for `dateIso`:
 * - From `2027-01-01` onward: `#01`, `#02`, ...
 * - Before `2027-01-01` (Pre-Season): `#P01`, `#P02`, ... anchored at `2026-11-26`
 */
export function dailyIssueCodeFor(dateIso: string): string {
  const currentDays = parseIsoUtcDays(dateIso);
  const seasonDays = parseIsoUtcDays(SEASON_1_DAILY_ISO);
  if (currentDays >= seasonDays) {
    const num = currentDays - seasonDays + 1;
    return `#${String(num).padStart(2, "0")}`;
  }
  const epochDays = parseIsoUtcDays(DAILY_EPOCH_ISO);
  const preNum = Math.max(1, currentDays - epochDays + 1);
  return `#P${String(preNum).padStart(2, "0")}`;
}

export function addDaysIso(dateIso: string, deltaDays: number): string {
  const days = parseIsoUtcDays(dateIso) + deltaDays;
  const d = new Date(days * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Suggests the calendar default mode for a given `YYYY-MM-DD`:
 * - Mon–Fri: `"standard"` (3×4 truthful)
 * - Saturday: `"weekend-4x4"` (4×4 truthful)
 * - Sunday: `"bluff"` (3×4 Double Game / Lying Moles)
 */
export function defaultModeForDate(dateIso: string): DailyMode {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 6) return "weekend-4x4";
  if (dow === 0) return "bluff";
  return "standard";
}

function filterCandidates(
  candidates: Int32Array,
  rule: CompiledClue,
  expectedTruth: boolean,
): Int32Array {
  let count = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    if (rule.evaluate(candidates[i]) === expectedTruth) {
      count += 1;
    }
  }
  const out = new Int32Array(count);
  let ptr = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const m = candidates[i];
    if (rule.evaluate(m) === expectedTruth) {
      out[ptr] = m;
      ptr += 1;
    }
  }
  return out;
}

function forcedHiddenMask(
  candidates: Int32Array,
  revealedMask: number,
  fullMask: number,
): number {
  if (candidates.length === 0) return 0;
  let alwaysMole = fullMask;
  let alwaysAgent = fullMask;
  for (let i = 0; i < candidates.length; i += 1) {
    const m = candidates[i];
    alwaysMole &= m;
    alwaysAgent &= ~m & fullMask;
  }
  return (alwaysMole | alwaysAgent) & (~revealedMask & fullMask);
}

function tryConstructBoard(
  rng: () => number,
  cols: 3 | 4,
  rows: 4,
  truthRule: TruthRule,
  mode: DailyMode,
): {
  readonly identities: NodeIdentity[];
  readonly clues: ClueSpec[];
  readonly initialRevealed: [number, number];
  readonly openingFocusCell: number;
} | null {
  const total = cols * rows;
  const fullSpace = 1 << total;
  const fullMask = fullSpace - 1;
  const isBriskStandard = mode === "standard";

  // 1. Balanced Mole / Agent distribution
  const moleCountOptions = cols === 3 ? [4, 5, 6] : [6, 7, 8];
  const targetMoleCount =
    moleCountOptions[Math.floor(rng() * moleCountOptions.length)];

  const identities: NodeIdentity[] = new Array<NodeIdentity>(total).fill(
    "agent",
  );
  for (let i = 0; i < targetMoleCount; i += 1) {
    identities[i] = "mole";
  }
  shuffleInPlace(identities, rng);
  const truthMask = identitiesToMoleMask(identities);

  // 2. Choose starter pair: 1 truthful Agent (rows 0..2 preferred) + 1 Mole (adjacent or nearby)
  const agentIndices: number[] = [];
  const moleIndices: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (identities[i] === "agent") agentIndices.push(i);
    else moleIndices.push(i);
  }
  shuffleInPlace(agentIndices, rng);
  shuffleInPlace(moleIndices, rng);

  // Prefer upper-middle rows for starter Agent so the player's gaze lands naturally
  agentIndices.sort((a, b) => {
    const rA = cellRow(a, cols) <= 2 ? 0 : 1;
    const rB = cellRow(b, cols) <= 2 ? 0 : 1;
    return rA - rB;
  });

  const agentStarter = agentIndices[0];
  const agentNeighbors = new Set(neighbors8(agentStarter, cols, rows));
  const nearbyMole = moleIndices.find((idx) => agentNeighbors.has(idx));
  const moleStarter = nearbyMole ?? moleIndices[0];

  const initialRevealed: [number, number] =
    agentStarter < moleStarter
      ? [agentStarter, moleStarter]
      : [moleStarter, agentStarter];
  // Always use the truthful Agent starter as the opening 5-second focus cell!
  const openingFocusCell = agentStarter;
  const secondaryStarter = moleStarter;

  const initialMask = (1 << agentStarter) | (1 << moleStarter);
  let revealedMask = initialMask;
  const pinnedMoleBits = truthMask & revealedMask;

  // Track the exact bitmask of cells revealed BEFORE cell `i` was unlocked,
  // and AFTER cell `i`'s wave completed, so no non-final cell ever gets a dead clue!
  const revealedBeforeCell = new Int32Array(total).fill(0);
  const revealedAfterWave = new Int32Array(total).fill(0);
  revealedBeforeCell[agentStarter] = initialMask;
  revealedBeforeCell[moleStarter] = initialMask;
  revealedAfterWave[agentStarter] = initialMask;
  revealedAfterWave[moleStarter] = initialMask;

  // Build initial candidate assignment array (1024 for 3x4, 16384 for 4x4)
  const initCount = 1 << (total - 2);
  let candidates: Int32Array = new Int32Array(initCount);
  let ptr = 0;
  for (let m = 0; m < fullSpace; m += 1) {
    if ((m & revealedMask) === pinnedMoleBits) {
      candidates[ptr] = m;
      ptr += 1;
    }
  }
  const baseCandidates = candidates;

  const buildWavePinnedCandidates = (
    currentRevealedMask: number,
  ): Int32Array => {
    const wantBits = truthMask & currentRevealedMask;
    let count = 0;
    for (let i = 0; i < baseCandidates.length; i += 1) {
      if ((baseCandidates[i] & currentRevealedMask) === wantBits) {
        count += 1;
      }
    }
    const out = new Int32Array(count);
    let w = 0;
    for (let i = 0; i < baseCandidates.length; i += 1) {
      const m = baseCandidates[i];
      if ((m & currentRevealedMask) === wantBits) {
        out[w] = m;
        w += 1;
      }
    }
    return out;
  };

  const soloForcedFromSpace = (
    space: Int32Array,
    rule: CompiledClue,
    expectedTruth: boolean,
    currentRevealedMask: number,
  ): number => {
    let alwaysMole = fullMask;
    let alwaysAgent = fullMask;
    let count = 0;
    for (let i = 0; i < space.length; i += 1) {
      const m = space[i];
      if (rule.evaluate(m) !== expectedTruth) continue;
      count += 1;
      alwaysMole &= m;
      alwaysAgent &= ~m & fullMask;
    }
    if (count === 0) return 0;
    return (alwaysMole | alwaysAgent) & (~currentRevealedMask & fullMask);
  };

  // Pre-build candidate clues per speaker
  const poolBySpeaker: CompiledClue[][] = new Array(total);
  for (let s = 0; s < total; s += 1) {
    const shouldBeTrue =
      truthRule === "always-true" ? true : identities[s] === "agent";
    const list = buildCandidateCluesForSpeaker(
      s,
      truthMask,
      cols,
      rows,
      shouldBeTrue,
      mode,
    );
    shuffleInPlace(list, rng);
    poolBySpeaker[s] = list;
  }

  const assignedClues: (ClueSpec | null)[] = new Array(total).fill(null);
  const kindCounts = new Map<ClueKind, number>();
  const bumpKind = (k: ClueKind) => {
    kindCounts.set(k, (kindCounts.get(k) ?? 0) + 1);
  };

  // 3. Assign Step-1 onboarding clue on `openingFocusCell` (always Agent => expectedTruth = true):
  // Strongly prefer `k === 1` so the first move unlocks 1 crisp suspect inside its own scope!
  let bestOpening: CompiledClue | null = null;
  let bestOpeningScore = -1e9;
  for (const cand of poolBySpeaker[openingFocusCell]) {
    if (cand.spec.kind === "global_exact") continue;
    const scopeMask = cellsToBitmask(cand.scopeCells);
    if ((scopeMask & ~initialMask & fullMask) === 0) continue;

    const filtered = filterCandidates(candidates, cand, true);
    const forced = forcedHiddenMask(filtered, revealedMask, fullMask);
    const k = POPCOUNT_16[forced];
    if (isBriskStandard ? k !== 1 : k < 1 || k > 2) continue;
    if ((forced & scopeMask) === 0) continue;

    let score = 0;
    if (cand.spec.tier === 1) score += 45;
    if (k === 1) score += 95;
    if (cand.scopeCells.length <= 4) score += 20;
    if (cand.spec.kind === "direct_identity") score -= 25;
    score += rng() * 6;

    if (score > bestOpeningScore) {
      bestOpeningScore = score;
      bestOpening = cand;
    }
  }

  if (!bestOpening) return null;
  assignedClues[openingFocusCell] = bestOpening.spec;
  bumpKind(bestOpening.spec.kind);
  candidates = filterCandidates(candidates, bestOpening, true);

  // 4. Assign forward-pointing clue on `secondaryStarter`:
  //    - On `standard`: must keep `newForcedCount === 0` at T=0 so Step 1 stays a crisp 1-cell
  //      constructive move without hidden 2-clue contradiction, while pointing beyond Wave 1.
  //    - On `weekend-4x4` / `bluff`: sets up a clean cross-reference wave.
  const secExpected =
    truthRule === "always-true"
      ? true
      : identities[secondaryStarter] === "agent";
  const forcedAfterFirst = forcedHiddenMask(candidates, revealedMask, fullMask);
  const afterFirstWaveMask = initialMask | forcedAfterFirst;

  let bestSecondary: CompiledClue | null = null;
  let bestSecondaryScore = -1e9;
  for (const cand of poolBySpeaker[secondaryStarter]) {
    if (
      cand.spec.kind === "direct_identity" ||
      cand.spec.kind === "global_exact"
    ) {
      continue;
    }
    const scopeMask = cellsToBitmask(cand.scopeCells);
    if ((scopeMask & ~afterFirstWaveMask & fullMask) === 0) continue;

    const filtered = filterCandidates(candidates, cand, secExpected);
    if (filtered.length === 0 || filtered.length === candidates.length) {
      continue;
    }
    const forcedWithBoth = forcedHiddenMask(filtered, revealedMask, fullMask);
    const newForcedCount = POPCOUNT_16[forcedWithBoth & ~forcedAfterFirst];
    if (isBriskStandard ? newForcedCount !== 0 : newForcedCount > 1) continue;

    const reductionRatio = 1 - filtered.length / candidates.length;
    let score = 0;
    if (
      newForcedCount === 0 &&
      reductionRatio >= 0.2 &&
      reductionRatio <= 0.85
    ) {
      score += 45;
    } else if (newForcedCount === 1) {
      score += 20;
    }
    if (cand.spec.tier <= 2) score += 12;
    if (cand.spec.kind !== bestOpening.spec.kind) score += 15;
    score += rng() * 6;

    if (score > bestSecondaryScore) {
      bestSecondaryScore = score;
      bestSecondary = cand;
    }
  }

  if (!bestSecondary) {
    bestSecondary =
      poolBySpeaker[secondaryStarter].find((cand) => {
        if (
          cand.spec.kind === "direct_identity" ||
          cand.spec.kind === "global_exact"
        ) {
          return false;
        }
        const scopeMask = cellsToBitmask(cand.scopeCells);
        if ((scopeMask & ~initialMask & fullMask) === 0) return false;
        if (!isBriskStandard) return true;
        const filtered = filterCandidates(candidates, cand, secExpected);
        if (filtered.length === 0) return false;
        const forcedWithBoth = forcedHiddenMask(
          filtered,
          revealedMask,
          fullMask,
        );
        return (forcedWithBoth & ~forcedAfterFirst) === 0;
      }) ?? null;
  }
  if (!bestSecondary) return null;

  assignedClues[secondaryStarter] = bestSecondary.spec;
  bumpKind(bestSecondary.spec.kind);
  candidates = filterCandidates(candidates, bestSecondary, secExpected);

  // Queue of revealed cells waiting to receive a clue as the cascade unfolds
  const unassignedRevealed: number[] = [];

  // 5. Cascade construction loop
  let safety = 0;
  while (revealedMask !== fullMask && safety < total * 4) {
    safety += 1;
    const forced = forcedHiddenMask(candidates, revealedMask, fullMask);

    if (forced !== 0) {
      if (isBriskStandard) {
        // Every wave in `standard` mode MUST have >= 1 single-clue constructive forced cell!
        const wavePinned = buildWavePinnedCandidates(revealedMask);
        let anySoloForced = false;
        for (let r = 0; r < total; r += 1) {
          if ((revealedMask & (1 << r)) === 0) continue;
          const spec = assignedClues[r];
          if (!spec) continue;
          const comp = compileClue(spec, cols, rows);
          const exp =
            truthRule === "always-true" ? true : identities[r] === "agent";
          if (soloForcedFromSpace(wavePinned, comp, exp, revealedMask) !== 0) {
            anySoloForced = true;
            break;
          }
        }
        if (!anySoloForced) return null;
      }

      const beforeMask = revealedMask;
      const afterMask = revealedMask | forced;
      for (let i = 0; i < total; i += 1) {
        if ((forced & (1 << i)) !== 0) {
          revealedBeforeCell[i] = beforeMask;
          revealedAfterWave[i] = afterMask;
          revealedMask |= 1 << i;
          unassignedRevealed.push(i);
        }
      }
      continue;
    }

    if (unassignedRevealed.length === 0) {
      return null;
    }

    const remainingHidden = POPCOUNT_16[~revealedMask & fullMask];
    const orderedSpeakers = [...unassignedRevealed].reverse();
    const wavePinned = buildWavePinnedCandidates(revealedMask);

    let chosenSpeaker = -1;
    let chosenClue: CompiledClue | null = null;
    let chosenScore = -1e9;

    for (let sIdx = 0; sIdx < orderedSpeakers.length; sIdx += 1) {
      const speaker = orderedSpeakers[sIdx];
      const expectedTruth =
        truthRule === "always-true" ? true : identities[speaker] === "agent";
      const recencyBonus = Math.max(0, 18 - sIdx * 5);

      for (const cand of poolBySpeaker[speaker]) {
        const usedCount = kindCounts.get(cand.spec.kind) ?? 0;
        if (cand.spec.kind === "direct_identity" && usedCount >= 1) continue;
        if (cand.spec.kind === "global_exact") {
          if (isBriskStandard || remainingHidden > 2 || usedCount >= 1) {
            continue;
          }
        }

        const filtered = filterCandidates(candidates, cand, expectedTruth);
        if (filtered.length === 0 || filtered.length === candidates.length) {
          continue;
        }

        const nextForced = forcedHiddenMask(filtered, revealedMask, fullMask);
        const k = POPCOUNT_16[nextForced];

        let score = recencyBonus - usedCount * 14;
        if (cand.spec.tier === 1) score += isBriskStandard ? 16 : 8;
        else if (cand.spec.tier === 2) score += isBriskStandard ? 10 : 6;

        if (k === 1) {
          score += 95;
        } else if (k === 2 && remainingHidden <= 2) {
          score += 35;
        } else if (k === 2) {
          if (isBriskStandard) continue;
          score -= 25;
        } else if (k >= 3) {
          if (isBriskStandard) continue;
          if (remainingHidden <= 3) score += 10;
          else score -= k * 25;
        } else {
          // k === 0 setup clue: allowed only on non-standard modes (`weekend-4x4` / `bluff`)
          if (!isBriskStandard && unassignedRevealed.length >= 2) {
            const ratio = 1 - filtered.length / candidates.length;
            if (ratio >= 0.3 && ratio <= 0.85) {
              score += 30;
            } else {
              score -= 20;
            }
          } else {
            continue;
          }
        }

        if (k >= 1) {
          const soloForced = soloForcedFromSpace(
            wavePinned,
            cand,
            expectedTruth,
            revealedMask,
          );
          if (isBriskStandard) {
            // Mandatory 1-clue constructive deduction on `standard` (zero contradiction stalls!)
            if (soloForced === 0 || (nextForced & ~soloForced) !== 0) {
              continue;
            }
          } else {
            const hasDirectSolo = (nextForced & soloForced) !== 0;
            const reliesOnPriorClues = (nextForced & ~soloForced) !== 0;
            if (!hasDirectSolo && reliesOnPriorClues) {
              score += 32;
            }
          }
        }

        if (cand.spec.kind === "direct_identity") {
          score -= 35;
        }

        score += rng() * 5;

        if (score > chosenScore) {
          chosenScore = score;
          chosenSpeaker = speaker;
          chosenClue = cand;
        }
      }
    }

    if (chosenSpeaker === -1 || !chosenClue) {
      return null;
    }

    const expectedTruth =
      truthRule === "always-true"
        ? true
        : identities[chosenSpeaker] === "agent";
    assignedClues[chosenSpeaker] = chosenClue.spec;
    bumpKind(chosenClue.spec.kind);
    candidates = filterCandidates(candidates, chosenClue, expectedTruth);
    const pos = unassignedRevealed.indexOf(chosenSpeaker);
    if (pos >= 0) unassignedRevealed.splice(pos, 1);
  }

  if (revealedMask !== fullMask || candidates.length !== 1) {
    return null;
  }

  // 6. Assign forward clues to any mid-game unassigned cell, and a crisp summary
  //    confirmation clue (preferring `global_exact`, e.g. "In rete: 5 Talpe") ONLY
  //    on the final winning cell!
  const remainingSlots: number[] = [];
  let lastFinalWaveSlot = -1;
  for (let i = 0; i < total; i += 1) {
    if (assignedClues[i] !== null) continue;
    remainingSlots.push(i);
    if (revealedAfterWave[i] === fullMask) {
      lastFinalWaveSlot = i;
    }
  }

  for (const i of remainingSlots) {
    const pool = poolBySpeaker[i];
    const isFinalWave = revealedAfterWave[i] === fullMask;
    const finalWaveCellsMask = ~revealedBeforeCell[i] & fullMask;
    const finalWaveSize = POPCOUNT_16[finalWaveCellsMask];

    if (isFinalWave && finalWaveSize === 1) {
      // Single 12th/16th cell: opening it immediately wins the game! Prefer `global_exact`.
      const preferred =
        pool.find(
          (c) =>
            c.spec.kind === "global_exact" &&
            (kindCounts.get("global_exact") ?? 0) === 0,
        ) ??
        pool.find(
          (c) =>
            c.spec.kind !== "direct_identity" &&
            (kindCounts.get(c.spec.kind) ?? 0) < 2,
        ) ??
        pool[0];
      if (!preferred) return null;
      assignedClues[i] = preferred.spec;
      bumpKind(preferred.spec.kind);
    } else if (isFinalWave && finalWaveSize >= 2) {
      // 2+ cells unlocked in the final wave: require each to touch another cell in `finalWaveCellsMask`
      // so whichever cell is opened second-to-last still points at the unrevealed winning cell!
      const otherFinalMask = finalWaveCellsMask & ~(1 << i);
      const preferred =
        (i === lastFinalWaveSlot
          ? pool.find(
              (c) =>
                c.spec.kind === "global_exact" &&
                (kindCounts.get("global_exact") ?? 0) === 0,
            )
          : undefined) ??
        pool.find(
          (c) =>
            c.spec.kind !== "direct_identity" &&
            c.spec.kind !== "global_exact" &&
            (cellsToBitmask(c.scopeCells) & otherFinalMask) !== 0 &&
            (kindCounts.get(c.spec.kind) ?? 0) < 2,
        ) ??
        pool.find(
          (c) =>
            c.spec.kind !== "direct_identity" &&
            c.spec.kind !== "global_exact" &&
            (cellsToBitmask(c.scopeCells) & otherFinalMask) !== 0,
        );
      if (!preferred) return null;
      assignedClues[i] = preferred.spec;
      bumpKind(preferred.spec.kind);
    } else {
      // Non-final wave cell: MUST point forward at >= 1 cell hidden AFTER its wave!
      const stillHiddenMask = ~revealedAfterWave[i] & fullMask;
      const preferred =
        pool.find(
          (c) =>
            c.spec.kind !== "direct_identity" &&
            c.spec.kind !== "global_exact" &&
            (cellsToBitmask(c.scopeCells) & stillHiddenMask) !== 0 &&
            (kindCounts.get(c.spec.kind) ?? 0) < 2,
        ) ??
        pool.find(
          (c) =>
            c.spec.kind !== "direct_identity" &&
            (!isBriskStandard || c.spec.kind !== "global_exact") &&
            (cellsToBitmask(c.scopeCells) & stillHiddenMask) !== 0,
        );
      if (!preferred) return null;
      assignedClues[i] = preferred.spec;
      bumpKind(preferred.spec.kind);
    }
  }

  return {
    identities,
    clues: assignedClues as ClueSpec[],
    initialRevealed,
    openingFocusCell,
  };
}

/**
 * Deterministically generates and formally verifies the daily dossier for `(dateIso, mode)`.
 * Zero network calls, `$0` API cost, guaranteed unique step-by-step deducible cascade.
 */
export function generateDailyPuzzle(
  dateIso: string,
  mode: DailyMode = "standard",
): DailyPuzzleDefinition {
  const cols: 3 | 4 = mode === "weekend-4x4" ? 4 : 3;
  const rows = 4 as const;
  const truthRule: TruthRule = mode === "bluff" ? "mole-lies" : "always-true";
  const total = cols * rows;
  const seedKey = `beatai-mole:v3:${mode}:${dateIso}`;
  const baseSeed = hashStringFnv1a(seedKey);

  // Pick deterministic spy callsigns for today's dossier
  const nameRng = createSeededRng(baseSeed ^ 0x9e3779b9);
  const shuffledNames = shuffleInPlace([...CALLSIGN_POOL], nameRng);
  const callsigns = shuffledNames.slice(0, total);

  const minWaves = mode === "weekend-4x4" ? 10 : 8;

  let bestCandidate: {
    readonly board: NonNullable<ReturnType<typeof tryConstructBoard>>;
    readonly waves: NonNullable<
      Extract<ReturnType<typeof verifyDailyPuzzle>, { valid: true }>
    >["waves"];
    readonly synergyStepCount: number;
    readonly quality: number;
  } | null = null;

  for (let attempt = 0; attempt < 96; attempt += 1) {
    const rng = createSeededRng(
      (baseSeed + Math.imul(attempt + 1, 0x85ebca6b)) >>> 0,
    );
    const board = tryConstructBoard(rng, cols, rows, truthRule, mode);
    if (!board) continue;

    const check = verifyDailyPuzzle({
      mode,
      cols,
      rows,
      truthRule,
      callsigns,
      identities: board.identities,
      clues: board.clues,
      initialRevealed: board.initialRevealed,
      openingFocusCell: board.openingFocusCell,
    });

    if (!check.valid) continue;

    const syn = check.synergyStepCount;
    if (mode === "weekend-4x4" && syn < 1) continue;

    const distinctClueKinds = new Set(board.clues.map((c) => c.kind)).size;
    const singleStepWaves = check.waves.filter(
      (w) => w.forcedCells.length === 1,
    ).length;

    let quality =
      (check.waves.length >= minWaves ? 55 : check.waves.length * 5) +
      distinctClueKinds * 4 +
      singleStepWaves * 3;

    if (mode === "standard") {
      // Every wave is 1-clue constructive (`syn === 0`); reward pure 1-by-1 flow + global_exact finale!
      quality += 90;
      if (board.clues.some((c) => c.kind === "global_exact")) {
        quality += 15;
      }
    } else if (mode === "weekend-4x4") {
      if (syn >= 2) quality += 100;
      else if (syn === 1) quality += 65;
    } else {
      if (syn >= 1 && syn <= 3) quality += 100;
      else if (syn === 0) quality += 65;
      else quality += 40;
    }

    if (!bestCandidate || quality > bestCandidate.quality) {
      bestCandidate = {
        board,
        waves: check.waves,
        synergyStepCount: syn,
        quality,
      };
    }

    if ((mode === "standard" || syn >= 1) && quality >= 175) {
      break;
    }
  }

  if (!bestCandidate) {
    throw new Error(`Failed to construct daily dossier for ${seedKey}`);
  }

  return {
    id: `daily-${dateIso}-${mode}`,
    seedKey,
    dateIso,
    issueCode: dailyIssueCodeFor(dateIso),
    mode,
    cols,
    rows,
    truthRule,
    callsigns,
    identities: bestCandidate.board.identities,
    clues: bestCandidate.board.clues,
    initialRevealed: bestCandidate.board.initialRevealed,
    openingFocusCell: bestCandidate.board.openingFocusCell,
    deductionWaves: bestCandidate.waves,
    synergyStepCount: bestCandidate.synergyStepCount,
  };
}
