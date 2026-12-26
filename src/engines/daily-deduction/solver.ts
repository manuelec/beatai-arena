import { cellsToBitmask, compileClue, identitiesToMoleMask } from "./clues.ts";
import type {
  BoardAnalysis,
  ClueKind,
  DailyMode,
  DailyPuzzleDefinition,
  DeductionWave,
  HintMove,
  NodeIdentity,
  PublicBoardSnapshot,
  PublicCellSnapshot,
} from "./types.ts";

/**
 * Extracts a strictly public snapshot of the board at the given revealed mask,
 * stripping all unrevealed identities and clues so neither the solver nor any
 * blind AI agent can ever peek at hidden ground truth.
 */
export function toPublicBoardSnapshot(
  puzzle: Pick<
    DailyPuzzleDefinition,
    "cols" | "rows" | "truthRule" | "callsigns" | "identities" | "clues"
  >,
  revealed: readonly boolean[],
): PublicBoardSnapshot {
  const total = puzzle.cols * puzzle.rows;
  const cells: PublicCellSnapshot[] = [];
  for (let i = 0; i < total; i += 1) {
    if (revealed[i]) {
      cells.push({
        index: i,
        revealed: true,
        callsign: puzzle.callsigns[i],
        identity: puzzle.identities[i],
        clue: puzzle.clues[i],
      });
    } else {
      cells.push({
        index: i,
        revealed: false,
        callsign: puzzle.callsigns[i],
      });
    }
  }
  return {
    cols: puzzle.cols,
    rows: puzzle.rows,
    truthRule: puzzle.truthRule,
    cells,
  };
}

/**
 * Enumerates all full-board bitmasks consistent with the already-revealed cells,
 * iterating strictly over `2^(hiddenCells.length)` instead of `2^(totalCells)`.
 */
function buildPinnedSpace(
  total: number,
  pinnedMask: number,
  pinnedMoleBits: number,
): Int32Array {
  const hiddenBits: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if ((pinnedMask & (1 << i)) === 0) {
      hiddenBits.push(1 << i);
    }
  }
  const hiddenLen = hiddenBits.length;
  const count = 1 << hiddenLen;
  const space = new Int32Array(count);
  space[0] = pinnedMoleBits;
  for (let b = 0; b < hiddenLen; b += 1) {
    const bit = hiddenBits[b];
    const span = 1 << b;
    for (let j = 0; j < span; j += 1) {
      space[span + j] = space[j] | bit;
    }
  }
  return space;
}

/**
 * Exact formal bitmask solver operating exclusively on `PublicBoardSnapshot`.
 *
 * Returns:
 * - `consistentCount`: total full-board assignments matching all visible identities & clues
 * - `forcedByCell`: `"agent"`, `"mole"`, or `null` for each cell (null for already-revealed cells or unforced cells)
 * - `deducibleCells`: sorted indices of hidden cells whose identity is 100% mathematically forced
 * - `singleClueForcedCells`: hidden cells forced by at least ONE visible clue taken alone (1-hop)
 */
export function analyzePublicBoard(
  snapshot: PublicBoardSnapshot,
): BoardAnalysis {
  const total = snapshot.cols * snapshot.rows;
  const fullMask = (1 << total) - 1;

  let pinnedMask = 0;
  let pinnedMoleBits = 0;

  const activeRules: Array<{
    readonly evaluate: (moleMask: number) => boolean;
    readonly expectedTruth: boolean;
  }> = [];

  for (const cell of snapshot.cells) {
    if (cell.revealed) {
      pinnedMask |= 1 << cell.index;
      if (cell.identity === "mole") {
        pinnedMoleBits |= 1 << cell.index;
      }
      const compiled = compileClue(cell.clue, snapshot.cols, snapshot.rows);
      const expectedTruth =
        snapshot.truthRule === "always-true" ? true : cell.identity === "agent";
      activeRules.push({
        evaluate: compiled.evaluate,
        expectedTruth,
      });
    }
  }

  const space = buildPinnedSpace(total, pinnedMask, pinnedMoleBits);

  let consistentCount = 0;
  let alwaysMoleBits = fullMask;
  let alwaysAgentBits = fullMask;

  for (let s = 0; s < space.length; s += 1) {
    const m = space[s];
    let ok = true;
    for (let r = 0; r < activeRules.length; r += 1) {
      const rule = activeRules[r];
      if (rule.evaluate(m) !== rule.expectedTruth) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    consistentCount += 1;
    alwaysMoleBits &= m;
    alwaysAgentBits &= ~m & fullMask;
  }

  const forcedByCell: (NodeIdentity | null)[] = new Array(total).fill(null);
  const deducibleCells: number[] = [];

  if (consistentCount > 0) {
    const hiddenMask = ~pinnedMask & fullMask;
    const forcedMole = alwaysMoleBits & hiddenMask;
    const forcedAgent = alwaysAgentBits & hiddenMask;

    for (let i = 0; i < total; i += 1) {
      const bit = 1 << i;
      if ((forcedMole & bit) !== 0) {
        forcedByCell[i] = "mole";
        deducibleCells.push(i);
      } else if ((forcedAgent & bit) !== 0) {
        forcedByCell[i] = "agent";
        deducibleCells.push(i);
      }
    }
  }

  // Compute 1-hop forced cells (cells deducible from any single clue + known identities alone)
  let singleClueForcedMask = 0;
  if (consistentCount > 0) {
    const hiddenMask = ~pinnedMask & fullMask;
    for (let r = 0; r < activeRules.length; r += 1) {
      const rule = activeRules[r];
      let ruleAlwaysMole = fullMask;
      let ruleAlwaysAgent = fullMask;
      let ruleCount = 0;
      for (let s = 0; s < space.length; s += 1) {
        const m = space[s];
        if (rule.evaluate(m) !== rule.expectedTruth) continue;
        ruleCount += 1;
        ruleAlwaysMole &= m;
        ruleAlwaysAgent &= ~m & fullMask;
      }
      if (ruleCount > 0) {
        singleClueForcedMask |= (ruleAlwaysMole | ruleAlwaysAgent) & hiddenMask;
      }
    }
  }

  const singleClueForcedCells: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if ((singleClueForcedMask & (1 << i)) !== 0) {
      singleClueForcedCells.push(i);
    }
  }

  return {
    consistentCount,
    forcedByCell,
    deducibleCells,
    singleClueForcedCells,
  };
}

/**
 * Computes the recommended Move-1 deducible suspect index from the public board
 * (without leaking whether they are Agent or Mole!), preferring a forced suspect
 * inside `openingFocusCell`'s clue scope so the opening guide points directly at
 * a blue-highlighted card.
 */
export function findOpeningTargetCell(
  puzzle: Pick<
    DailyPuzzleDefinition,
    | "cols"
    | "rows"
    | "truthRule"
    | "callsigns"
    | "identities"
    | "clues"
    | "openingFocusCell"
  >,
  revealed: readonly boolean[],
): number | null {
  const analysis = analyzePublicBoard(toPublicBoardSnapshot(puzzle, revealed));
  if (analysis.deducibleCells.length === 0) {
    return null;
  }
  const openingScope = new Set(
    compileClue(puzzle.clues[puzzle.openingFocusCell], puzzle.cols, puzzle.rows)
      .scopeCells,
  );
  const inOpeningScope = analysis.deducibleCells.find((idx) =>
    openingScope.has(idx),
  );
  return inOpeningScope ?? analysis.deducibleCells[0] ?? null;
}

/**
 * Computes which revealed clues are already 100% mathematically exhausted on `snapshot`:
 * a revealed cell `c` is marked `true` iff across 100% of full-board assignments matching
 * ONLY the currently revealed identities (`pinnedMask` / `pinnedMoleBits`, ignoring all clues),
 * `c.clue` already evaluates to `expectedTruth`.
 *
 * This covers BOTH:
 * 1. All `scopeCells` of `c.clue` are already revealed, AND
 * 2. Enough Agents/Moles inside `scopeCells` are already revealed that `c.clue` holds
 *    tautologically regardless of any remaining hidden cells.
 */
export function computeExhaustedClues(
  snapshot: PublicBoardSnapshot,
): readonly boolean[] {
  const total = snapshot.cols * snapshot.rows;
  const exhausted = new Array<boolean>(total).fill(false);

  let pinnedMask = 0;
  let pinnedMoleBits = 0;
  for (const cell of snapshot.cells) {
    if (cell.revealed) {
      pinnedMask |= 1 << cell.index;
      if (cell.identity === "mole") {
        pinnedMoleBits |= 1 << cell.index;
      }
    }
  }

  const pinnedSpace = buildPinnedSpace(total, pinnedMask, pinnedMoleBits);
  if (pinnedSpace.length === 0) {
    return exhausted;
  }

  for (const cell of snapshot.cells) {
    if (!cell.revealed) continue;
    const compiled = compileClue(cell.clue, snapshot.cols, snapshot.rows);
    const expectedTruth =
      snapshot.truthRule === "always-true" ? true : cell.identity === "agent";

    let holdsEverywhere = true;
    for (let s = 0; s < pinnedSpace.length; s += 1) {
      if (compiled.evaluate(pinnedSpace[s]) !== expectedTruth) {
        holdsEverywhere = false;
        break;
      }
    }
    exhausted[cell.index] = holdsEverywhere;
  }

  return exhausted;
}

function maskToIndices(mask: number, total: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if ((mask & (1 << i)) !== 0) {
      out.push(i);
    }
  }
  return out;
}

function orderClueCellsForTarget(
  clueEntries: readonly {
    readonly index: number;
    readonly scopeCells: readonly number[];
  }[],
  primaryTarget: number,
): number[] {
  const primaryIdx = clueEntries.findIndex((c) =>
    c.scopeCells.includes(primaryTarget),
  );
  if (primaryIdx <= 0) {
    return clueEntries.map((c) => c.index);
  }
  const ordered = [clueEntries[primaryIdx].index];
  for (let i = 0; i < clueEntries.length; i += 1) {
    if (i !== primaryIdx) {
      ordered.push(clueEntries[i].index);
    }
  }
  return ordered;
}

/**
 * Finds a spoiler-free visual hint (`{ clueCells, targetCells }`) from `snapshot`,
 * never exposing `"agent" | "mole"`:
 * - Pass 1 (1-clue constructive): single non-exhausted clue forcing >= 1 hidden cell.
 * - Pass 2 (2-clue synergy on `weekend-4x4` / `bluff`): minimal pair `(cA, cB)` forcing >= 1 hidden cell.
 * - Pass 3 (3+ clue synergy fallback): minimal triple `(cA, cB, cC)` or all live clues touching `deducibleCells[0]`.
 */
export function findHintMove(snapshot: PublicBoardSnapshot): HintMove | null {
  const total = snapshot.cols * snapshot.rows;
  const fullMask = (1 << total) - 1;

  let pinnedMask = 0;
  let pinnedMoleBits = 0;
  for (const cell of snapshot.cells) {
    if (cell.revealed) {
      pinnedMask |= 1 << cell.index;
      if (cell.identity === "mole") {
        pinnedMoleBits |= 1 << cell.index;
      }
    }
  }

  const hiddenMask = ~pinnedMask & fullMask;
  if (hiddenMask === 0) {
    return null;
  }

  const exhausted = computeExhaustedClues(snapshot);
  const pinnedSpace = buildPinnedSpace(total, pinnedMask, pinnedMoleBits);

  type LiveClueEntry = {
    readonly index: number;
    readonly scopeCells: readonly number[];
    readonly evaluate: (moleMask: number) => boolean;
    readonly expectedTruth: boolean;
    readonly satisfiedMasks: Int32Array;
  };

  const liveClues: LiveClueEntry[] = [];

  // Pass 1: single-clue constructive deduction
  for (const cell of snapshot.cells) {
    if (!cell.revealed || exhausted[cell.index]) continue;
    const compiled = compileClue(cell.clue, snapshot.cols, snapshot.rows);
    const expectedTruth =
      snapshot.truthRule === "always-true" ? true : cell.identity === "agent";

    let ruleAlwaysMole = fullMask;
    let ruleAlwaysAgent = fullMask;
    const matched: number[] = [];
    for (let s = 0; s < pinnedSpace.length; s += 1) {
      const m = pinnedSpace[s];
      if (compiled.evaluate(m) !== expectedTruth) continue;
      matched.push(m);
      ruleAlwaysMole &= m;
      ruleAlwaysAgent &= ~m & fullMask;
    }

    if (matched.length > 0) {
      const forcedMask = (ruleAlwaysMole | ruleAlwaysAgent) & hiddenMask;
      if (forcedMask !== 0) {
        return {
          clueCells: [cell.index],
          targetCells: maskToIndices(forcedMask, total),
        };
      }
      liveClues.push({
        index: cell.index,
        scopeCells: compiled.scopeCells,
        evaluate: compiled.evaluate,
        expectedTruth,
        satisfiedMasks: Int32Array.from(matched),
      });
    }
  }

  // Pass 2: 2-clue synergy (weekend 4x4 & bluff)
  for (let i = 0; i < liveClues.length; i += 1) {
    const cA = liveClues[i];
    for (let j = i + 1; j < liveClues.length; j += 1) {
      const cB = liveClues[j];
      let pairAlwaysMole = fullMask;
      let pairAlwaysAgent = fullMask;
      let pairCount = 0;

      for (let s = 0; s < cA.satisfiedMasks.length; s += 1) {
        const m = cA.satisfiedMasks[s];
        if (cB.evaluate(m) !== cB.expectedTruth) continue;
        pairCount += 1;
        pairAlwaysMole &= m;
        pairAlwaysAgent &= ~m & fullMask;
      }

      if (pairCount > 0) {
        const forcedMask = (pairAlwaysMole | pairAlwaysAgent) & hiddenMask;
        if (forcedMask !== 0) {
          const targetCells = maskToIndices(forcedMask, total);
          return {
            clueCells: orderClueCellsForTarget([cA, cB], targetCells[0]),
            targetCells,
          };
        }
      }
    }
  }

  // Pass 3: 3+ clue synergy fallback
  for (let i = 0; i < liveClues.length; i += 1) {
    const cA = liveClues[i];
    for (let j = i + 1; j < liveClues.length; j += 1) {
      const cB = liveClues[j];
      const pairMasks: number[] = [];
      for (let s = 0; s < cA.satisfiedMasks.length; s += 1) {
        const m = cA.satisfiedMasks[s];
        if (cB.evaluate(m) === cB.expectedTruth) {
          pairMasks.push(m);
        }
      }
      if (pairMasks.length === 0) continue;

      for (let k = j + 1; k < liveClues.length; k += 1) {
        const cC = liveClues[k];
        let tripleAlwaysMole = fullMask;
        let tripleAlwaysAgent = fullMask;
        let tripleCount = 0;
        for (let s = 0; s < pairMasks.length; s += 1) {
          const m = pairMasks[s];
          if (cC.evaluate(m) !== cC.expectedTruth) continue;
          tripleCount += 1;
          tripleAlwaysMole &= m;
          tripleAlwaysAgent &= ~m & fullMask;
        }
        if (tripleCount > 0) {
          const forcedMask =
            (tripleAlwaysMole | tripleAlwaysAgent) & hiddenMask;
          if (forcedMask !== 0) {
            const targetCells = maskToIndices(forcedMask, total);
            return {
              clueCells: orderClueCellsForTarget([cA, cB, cC], targetCells[0]),
              targetCells,
            };
          }
        }
      }
    }
  }

  const analysis = analyzePublicBoard(snapshot);
  if (analysis.deducibleCells.length === 0) {
    return null;
  }

  for (const target of analysis.deducibleCells) {
    const directTouching = liveClues.filter((c) =>
      c.scopeCells.includes(target),
    );
    if (directTouching.length >= 2) {
      return {
        clueCells: directTouching.map((c) => c.index),
        targetCells: [target],
      };
    }
    if (directTouching.length === 1) {
      const primary = directTouching[0];
      const primaryHiddenBits = cellsToBitmask(primary.scopeCells) & hiddenMask;
      const connected = liveClues.filter(
        (c) =>
          c.index !== primary.index &&
          (cellsToBitmask(c.scopeCells) & primaryHiddenBits) !== 0,
      );
      const fallbackEntries =
        connected.length > 0
          ? [primary, ...connected]
          : [primary, ...liveClues.filter((c) => c.index !== primary.index)];
      return {
        clueCells: fallbackEntries.map((c) => c.index),
        targetCells: [target],
      };
    }
  }

  return null;
}

const STANDARD_EXCLUDED_KINDS: ReadonlySet<ClueKind> = new Set<ClueKind>([
  "row_connected",
  "col_connected",
  "shared_neighbors_exact",
  "rows_compare",
  "cols_compare",
]);

export type PuzzleVerificationResult =
  | {
      readonly valid: true;
      readonly waves: readonly DeductionWave[];
      readonly synergyStepCount: number;
    }
  | {
      readonly valid: false;
      readonly reason: string;
    };

/**
 * Clean-room formal verifier for `DailyPuzzleDefinition`.
 * Confirms:
 * 1. Starter pair has 1 Agent + 1 Mole.
 * 2. Every cell's clue satisfies `truthRule` against `puzzle.identities`.
 * 3. Starting from ONLY `initialRevealed`, iterative pure deduction resolves all `cols * rows` cells
 *    with 0 guesses and reaches `consistentCount === 1`.
 * 4. Forward-clue invariant (anti-"Omar dead clue"): for EVERY cell `i` except the final cell(s)
 *    unlocked when `revealedMask === fullMask`, `clues[i]`'s `scopeCells` contains >= 1 cell
 *    NOT in `revealedBeforeCell[i]` (and not `i` itself).
 * 5. Constructive invariant on `mode === "standard"`: EVERY deduction wave is 1-clue constructive
 *    (`singleClueForcedCells.length >= 1`, `synergyStepCount === 0`) with zero excluded clue kinds.
 */
export function verifyDailyPuzzle(
  puzzle: Pick<
    DailyPuzzleDefinition,
    | "cols"
    | "rows"
    | "truthRule"
    | "callsigns"
    | "identities"
    | "clues"
    | "initialRevealed"
    | "openingFocusCell"
  > & { readonly mode?: DailyMode },
): PuzzleVerificationResult {
  const total = puzzle.cols * puzzle.rows;
  const fullMask = (1 << total) - 1;
  const mode: DailyMode =
    puzzle.mode ??
    (puzzle.cols === 4
      ? "weekend-4x4"
      : puzzle.truthRule === "mole-lies"
        ? "bluff"
        : "standard");

  if (
    puzzle.identities.length !== total ||
    puzzle.clues.length !== total ||
    puzzle.callsigns.length !== total
  ) {
    return { valid: false, reason: "Mismatched array lengths" };
  }

  const [s0, s1] = puzzle.initialRevealed;
  if (s0 === s1 || s0 < 0 || s0 >= total || s1 < 0 || s1 >= total) {
    return { valid: false, reason: "Invalid initialRevealed indices" };
  }
  if (puzzle.identities[s0] === puzzle.identities[s1]) {
    return {
      valid: false,
      reason: "Starter pair must include 1 Agent and 1 Mole",
    };
  }
  if (puzzle.openingFocusCell !== s0 && puzzle.openingFocusCell !== s1) {
    return {
      valid: false,
      reason: "openingFocusCell must be one of initialRevealed",
    };
  }

  const truthMask = identitiesToMoleMask(puzzle.identities);
  const compiledClues = new Array<ReturnType<typeof compileClue>>(total);
  for (let i = 0; i < total; i += 1) {
    const spec = puzzle.clues[i];
    if (mode === "standard" && STANDARD_EXCLUDED_KINDS.has(spec.kind)) {
      return {
        valid: false,
        reason: `Clue kind ${spec.kind} at cell ${i} is excluded in standard mode`,
      };
    }
    const compiled = compileClue(spec, puzzle.cols, puzzle.rows);
    compiledClues[i] = compiled;
    const expectedTruth =
      puzzle.truthRule === "always-true"
        ? true
        : puzzle.identities[i] === "agent";
    if (compiled.evaluate(truthMask) !== expectedTruth) {
      return {
        valid: false,
        reason: `Clue at cell ${i} violates truthRule (${puzzle.truthRule})`,
      };
    }
  }

  // Forward-clue check on both starter cells: must point outside initialRevealed
  const initialMask = (1 << s0) | (1 << s1);
  for (const starterIdx of [s0, s1]) {
    const scopeMask = cellsToBitmask(compiledClues[starterIdx].scopeCells);
    if ((scopeMask & ~initialMask & fullMask) === 0) {
      return {
        valid: false,
        reason: `Starter clue at cell ${starterIdx} has no unrevealed target cells`,
      };
    }
    if (
      mode === "standard" &&
      puzzle.clues[starterIdx].kind === "global_exact"
    ) {
      return {
        valid: false,
        reason: `Starter clue at cell ${starterIdx} cannot use global_exact in standard mode`,
      };
    }
  }

  const revealed = new Array<boolean>(total).fill(false);
  revealed[s0] = true;
  revealed[s1] = true;
  let revealedMask = initialMask;
  let revealedCount = 2;

  const waves: DeductionWave[] = [];
  let synergyStepCount = 0;
  let step = 0;

  while (revealedCount < total) {
    const snapshot = toPublicBoardSnapshot(puzzle, revealed);
    const analysis = analyzePublicBoard(snapshot);

    if (analysis.consistentCount === 0) {
      return {
        valid: false,
        reason: `Contradiction (0 consistent grids) at step ${step + 1}`,
      };
    }
    if (analysis.deducibleCells.length === 0) {
      return {
        valid: false,
        reason: `Stuck at ${revealedCount}/${total} revealed (${analysis.consistentCount} candidates left)`,
      };
    }

    step += 1;
    if (step === 1) {
      const openingScope = compiledClues[puzzle.openingFocusCell].scopeCells;
      const touchesForced = analysis.deducibleCells.some((c) =>
        openingScope.includes(c),
      );
      if (!touchesForced) {
        return {
          valid: false,
          reason:
            "Step 1 forced cell is not inside openingFocusCell scope (violates 5-second rule)",
        };
      }
    }

    if (mode === "standard" && analysis.singleClueForcedCells.length === 0) {
      return {
        valid: false,
        reason: `Step ${step} on standard mode requires multi-clue synergy (0 single-clue forced cells)`,
      };
    }

    const singleSet = new Set(analysis.singleClueForcedCells);
    const requiresSynergy = analysis.deducibleCells.every(
      (c) => !singleSet.has(c),
    );
    if (requiresSynergy) {
      synergyStepCount += 1;
    }

    waves.push({
      step,
      forcedCells: analysis.deducibleCells,
      requiresSynergy,
      remainingCandidatesBefore: analysis.consistentCount,
    });

    const nextCell =
      analysis.singleClueForcedCells[0] ?? analysis.deducibleCells[0];
    if (analysis.forcedByCell[nextCell] !== puzzle.identities[nextCell]) {
      return {
        valid: false,
        reason: `Forced identity mismatch at cell ${nextCell}`,
      };
    }

    const revealedBeforeCellMask = revealedMask;
    const nextRevealedMask = revealedBeforeCellMask | (1 << nextCell);

    // Anti-"Omar dead clue" invariant: every unlocked cell before the final winning cell
    // MUST reference >= 1 cell not in `revealedBeforeCell[nextCell]` and not `nextCell` itself!
    if (nextRevealedMask !== fullMask) {
      const scopeMask = cellsToBitmask(compiledClues[nextCell].scopeCells);
      if ((scopeMask & ~nextRevealedMask & fullMask) === 0) {
        return {
          valid: false,
          reason: `Dead clue at cell ${nextCell} (step ${step}): all scopeCells were already revealed`,
        };
      }
      if (
        mode === "standard" &&
        puzzle.clues[nextCell].kind === "global_exact"
      ) {
        return {
          valid: false,
          reason: `global_exact used before final wave at cell ${nextCell} in standard mode`,
        };
      }
    }

    revealed[nextCell] = true;
    revealedMask = nextRevealedMask;
    revealedCount += 1;
  }

  const finalAnalysis = analyzePublicBoard(
    toPublicBoardSnapshot(puzzle, revealed),
  );
  if (finalAnalysis.consistentCount !== 1) {
    return {
      valid: false,
      reason: `Final board has ${finalAnalysis.consistentCount} consistent solutions instead of 1`,
    };
  }

  return {
    valid: true,
    waves,
    synergyStepCount,
  };
}
