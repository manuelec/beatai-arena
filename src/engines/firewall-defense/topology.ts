import { slotCoverageScore } from "./sim.ts";
import type {
  BuildSlot,
  FirewallPath,
  FirewallTier,
  GridCoord,
} from "./types.ts";

export function createPrng(seed: number): () => number {
  let state = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(tier: FirewallTier, seed: number): number {
  const key = `fw-v2:${tier}:${seed | 0}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function randInt(
  rng: () => number,
  min: number,
  maxInclusive: number,
): number {
  return min + Math.floor(rng() * (maxInclusive - min + 1));
}

export function pickOne<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

export function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Expands orthogonal axis-aligned waypoints into a contiguous unit-step cell list.
 * Rejects any self-intersection, diagonal jump, out-of-bounds cell, or short path.
 */
export function traceWaypoints(
  waypoints: readonly GridCoord[],
  width: number,
  height: number,
): GridCoord[] | null {
  if (waypoints.length < 2) return null;

  const compact: GridCoord[] = [waypoints[0]];
  for (let i = 1; i < waypoints.length; i += 1) {
    const prev = compact[compact.length - 1];
    const next = waypoints[i];
    if (prev.row === next.row && prev.col === next.col) continue;
    if (prev.row !== next.row && prev.col !== next.col) return null;
    compact.push(next);
  }
  if (compact.length < 2) return null;

  const cells: GridCoord[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < compact.length; i += 1) {
    const target = compact[i];
    if (
      target.row < 0 ||
      target.row >= height ||
      target.col < 0 ||
      target.col >= width
    ) {
      return null;
    }

    if (i === 0) {
      cells.push({ row: target.row, col: target.col });
      seen.add(coordKey(target.row, target.col));
      continue;
    }

    let currR = cells[cells.length - 1].row;
    let currC = cells[cells.length - 1].col;
    const stepR = Math.sign(target.row - currR);
    const stepC = Math.sign(target.col - currC);

    while (currR !== target.row || currC !== target.col) {
      currR += stepR;
      currC += stepC;
      const k = coordKey(currR, currC);
      if (seen.has(k)) return null;
      seen.add(k);
      cells.push({ row: currR, col: currC });
    }
  }

  return cells.length >= 6 ? cells : null;
}

export type TopologyDraft = {
  readonly width: number;
  readonly height: number;
  readonly core: GridCoord;
  readonly paths: FirewallPath[];
};

export function generateBaseTopology(rng: () => number): TopologyDraft | null {
  const dims: readonly (readonly [number, number])[] = [
    [6, 5],
    [7, 5],
    [6, 6],
    [7, 6],
  ];
  const [width, height] = pickOne(dims, rng);
  const coreRow = randInt(rng, 1, height - 2);
  const core: GridCoord = { row: coreRow, col: width - 1 };

  const family = randInt(rng, 0, 2);
  let waypoints: GridCoord[];

  if (family === 0) {
    // Classic S-serpentine with two interior vertical legs
    const topStart = rng() < 0.5;
    const entryRow = topStart
      ? randInt(rng, 0, 1)
      : randInt(rng, height - 2, height - 1);
    const firstTurnRow = topStart
      ? randInt(rng, height - 2, height - 1)
      : randInt(rng, 0, 1);
    const c1 = randInt(rng, 1, 2);
    const c2 = Math.min(width - 2, c1 + randInt(rng, 2, 3));
    if (c2 <= c1) return null;

    waypoints = [
      { row: entryRow, col: 0 },
      { row: entryRow, col: c1 },
      { row: firstTurnRow, col: c1 },
      { row: firstTurnRow, col: c2 },
      { row: coreRow, col: c2 },
      core,
    ];
  } else if (family === 1 && width >= 7) {
    // Triple-bend deep serpentine across 7-wide arena
    const topStart = rng() < 0.5;
    const r0 = topStart ? 0 : height - 1;
    const r1 = topStart ? height - 1 : 0;
    const r2 = topStart
      ? randInt(rng, 0, 1)
      : randInt(rng, height - 2, height - 1);
    waypoints = [
      { row: r0, col: 0 },
      { row: r0, col: 1 },
      { row: r1, col: 1 },
      { row: r1, col: 3 },
      { row: r2, col: 3 },
      { row: r2, col: 5 },
      { row: coreRow, col: 5 },
      core,
    ];
  } else {
    // Hairpin switchback pocket
    const topStart = rng() < 0.5;
    const rOuter1 = topStart ? 0 : height - 1;
    const rMid = Math.floor(height / 2);
    const rOuter2 = topStart ? height - 1 : 0;
    if (Math.abs(rOuter1 - rMid) < 2 || Math.abs(rOuter2 - rMid) < 2) {
      return null;
    }
    const cFar = randInt(rng, 3, width - 2);
    const cBack = randInt(rng, 1, cFar - 2);
    waypoints = [
      { row: rOuter1, col: 0 },
      { row: rOuter1, col: cFar },
      { row: rMid, col: cFar },
      { row: rMid, col: cBack },
      { row: rOuter2, col: cBack },
      { row: rOuter2, col: width - 2 },
      { row: coreRow, col: width - 2 },
      core,
    ];
  }

  const cells = traceWaypoints(waypoints, width, height);
  if (!cells || cells.length < 11 || cells.length > 22) return null;

  return {
    width,
    height,
    core,
    paths: [{ id: "alpha", cells }],
  };
}

export function generateMultiLaneTopology(
  tier: "intermediate" | "advanced",
  rng: () => number,
): TopologyDraft | null {
  const dims: readonly (readonly [number, number])[] =
    tier === "intermediate"
      ? [
          [7, 6],
          [8, 6],
          [7, 7],
        ]
      : [
          [8, 6],
          [8, 7],
          [9, 6],
          [9, 7],
        ];

  const [width, height] = pickOne(dims, rng);
  const coreRow = randInt(rng, 2, height - 3);
  const core: GridCoord = { row: coreRow, col: width - 1 };
  const mergeCol = randInt(rng, 4, width - 3);

  const family = randInt(rng, 0, 2);
  let alphaWaypoints: GridCoord[];
  let betaWaypoints: GridCoord[];

  if (family === 0) {
    // Converging asymmetric north/south pincer
    const entryA = randInt(rng, 0, 1);
    const shelfA = randInt(rng, 0, Math.max(0, coreRow - 1));
    const turnColA = randInt(rng, 1, mergeCol - 1);

    const entryB = randInt(rng, height - 2, height - 1);
    const shelfB = randInt(rng, Math.min(height - 1, coreRow + 1), height - 1);
    const turnColB = randInt(rng, 1, mergeCol - 1);

    alphaWaypoints = [
      { row: entryA, col: 0 },
      { row: entryA, col: turnColA },
      { row: shelfA, col: turnColA },
      { row: shelfA, col: mergeCol },
      { row: coreRow, col: mergeCol },
      core,
    ];
    betaWaypoints = [
      { row: entryB, col: 0 },
      { row: entryB, col: turnColB },
      { row: shelfB, col: turnColB },
      { row: shelfB, col: mergeCol },
      { row: coreRow, col: mergeCol },
      core,
    ];
  } else if (family === 1) {
    // Diamond split-merge bypass: close ingress rows diverging wide then re-merging
    const splitColA = randInt(rng, 1, 2);
    const splitColB = randInt(rng, 1, 2);
    const innerEntryA = Math.max(1, coreRow - 1);
    const innerEntryB = Math.min(height - 2, coreRow + 1);
    const outerRowA = 0;
    const outerRowB = height - 1;

    alphaWaypoints = [
      { row: innerEntryA, col: 0 },
      { row: innerEntryA, col: splitColA },
      { row: outerRowA, col: splitColA },
      { row: outerRowA, col: mergeCol },
      { row: coreRow, col: mergeCol },
      core,
    ];
    betaWaypoints = [
      { row: innerEntryB, col: 0 },
      { row: innerEntryB, col: splitColB },
      { row: outerRowB, col: splitColB },
      { row: outerRowB, col: mergeCol },
      { row: coreRow, col: mergeCol },
      core,
    ];
  } else {
    // S-curve flank + opposing stepped flank
    const northWinds = rng() < 0.5;
    const c1 = 1;
    const c2 = Math.max(2, mergeCol - 1);
    if (northWinds) {
      alphaWaypoints = [
        { row: 0, col: 0 },
        { row: 0, col: c1 },
        { row: Math.max(1, coreRow - 1), col: c1 },
        { row: Math.max(1, coreRow - 1), col: c2 },
        { row: 0, col: c2 },
        { row: 0, col: mergeCol },
        { row: coreRow, col: mergeCol },
        core,
      ];
      const entryB = randInt(rng, height - 2, height - 1);
      const turnB = randInt(rng, 1, mergeCol - 1);
      betaWaypoints = [
        { row: entryB, col: 0 },
        { row: entryB, col: turnB },
        { row: Math.min(height - 1, coreRow + 1), col: turnB },
        { row: Math.min(height - 1, coreRow + 1), col: mergeCol },
        { row: coreRow, col: mergeCol },
        core,
      ];
    } else {
      const entryA = randInt(rng, 0, 1);
      const turnA = randInt(rng, 1, mergeCol - 1);
      alphaWaypoints = [
        { row: entryA, col: 0 },
        { row: entryA, col: turnA },
        { row: Math.max(0, coreRow - 1), col: turnA },
        { row: Math.max(0, coreRow - 1), col: mergeCol },
        { row: coreRow, col: mergeCol },
        core,
      ];
      betaWaypoints = [
        { row: height - 1, col: 0 },
        { row: height - 1, col: c1 },
        { row: Math.min(height - 2, coreRow + 1), col: c1 },
        { row: Math.min(height - 2, coreRow + 1), col: c2 },
        { row: height - 1, col: c2 },
        { row: height - 1, col: mergeCol },
        { row: coreRow, col: mergeCol },
        core,
      ];
    }
  }

  const alphaCells = traceWaypoints(alphaWaypoints, width, height);
  const betaCells = traceWaypoints(betaWaypoints, width, height);
  if (!alphaCells || !betaCells) return null;
  if (
    alphaCells[0].row === betaCells[0].row &&
    alphaCells[0].col === betaCells[0].col
  ) {
    return null;
  }

  const paths: FirewallPath[] = [
    { id: "alpha", cells: alphaCells },
    { id: "beta", cells: betaCells },
  ];

  // Optional 3rd central feeder lane on ~25% of Advanced maps when row `coreRow` is clear before `mergeCol`
  if (tier === "advanced" && rng() < 0.25) {
    const gammaWaypoints: GridCoord[] = [
      { row: coreRow, col: 0 },
      { row: coreRow, col: mergeCol },
      core,
    ];
    const gammaCells = traceWaypoints(gammaWaypoints, width, height);
    if (gammaCells) {
      const occupiedBeforeMerge = new Set<string>();
      for (const p of paths) {
        for (const c of p.cells) {
          if (c.col < mergeCol) occupiedBeforeMerge.add(coordKey(c.row, c.col));
        }
      }
      const clean = gammaCells
        .filter((c) => c.col < mergeCol)
        .every((c) => !occupiedBeforeMerge.has(coordKey(c.row, c.col)));
      if (clean) {
        paths.push({ id: "gamma", cells: gammaCells });
      }
    }
  }

  return { width, height, core, paths };
}

export function selectBuildSlots(
  topology: TopologyDraft,
  tier: FirewallTier,
  slotCount: number,
  rng: () => number,
): BuildSlot[] | null {
  const occupied = new Set<string>();
  for (const p of topology.paths) {
    for (const c of p.cells) {
      occupied.add(coordKey(c.row, c.col));
    }
  }

  type CandidateSlot = {
    row: number;
    col: number;
    totalScore: number;
    multiLane: boolean;
  };

  const candidates: CandidateSlot[] = [];
  for (let r = 0; r < topology.height; r += 1) {
    for (let c = 0; c < topology.width; c += 1) {
      if (occupied.has(coordKey(r, c))) continue;
      const probe: BuildSlot = { id: "tmp", row: r, col: c };
      const laserScore = slotCoverageScore(topology, probe, "laser");
      const slowScore = slotCoverageScore(topology, probe, "slow");
      if (laserScore < 4) continue;

      let lanesHit = 0;
      for (const path of topology.paths) {
        if (slotCoverageScore({ paths: [path] }, probe, "laser") >= 4) {
          lanesHit += 1;
        }
      }

      candidates.push({
        row: r,
        col: c,
        totalScore: laserScore + slowScore + (lanesHit >= 2 ? 6 : 0),
        multiLane: lanesHit >= 2,
      });
    }
  }

  if (candidates.length < slotCount) return null;

  // Jittered ranking so each seed picks distinct tactical pockets
  const ranked = candidates
    .map((item) => ({
      ...item,
      noisyScore: item.totalScore + rng() * 7.5,
    }))
    .sort((a, b) => b.noisyScore - a.noisyScore);

  const chosen: CandidateSlot[] = [];

  // For multi-lane levels, ensure at least 2 multi-lane junction slots exist
  if (topology.paths.length >= 2) {
    const multiPool = ranked.filter((c) => c.multiLane);
    for (const m of multiPool) {
      if (chosen.length >= 2) break;
      const tooClose = chosen.some(
        (prev) => Math.abs(prev.row - m.row) + Math.abs(prev.col - m.col) < 2,
      );
      if (!tooClose) chosen.push(m);
    }
  }

  // Pass 1: well-spaced tactical slots (Manhattan >= 2)
  for (const cand of ranked) {
    if (chosen.length >= slotCount) break;
    if (chosen.some((p) => p.row === cand.row && p.col === cand.col)) continue;
    const tooClose = chosen.some(
      (prev) =>
        Math.abs(prev.row - cand.row) + Math.abs(prev.col - cand.col) < 2,
    );
    if (!tooClose) {
      chosen.push(cand);
    }
  }

  // Pass 2: top up from remaining candidates if spacing was tight
  if (chosen.length < slotCount) {
    for (const cand of ranked) {
      if (chosen.length >= slotCount) break;
      if (!chosen.some((p) => p.row === cand.row && p.col === cand.col)) {
        chosen.push(cand);
      }
    }
  }

  if (chosen.length !== slotCount) return null;

  // Sort spatially (row-major) for clean, intuitive slot labels (b1..b5 / s1..s8)
  chosen.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  const prefix = tier === "base" ? "b" : "s";

  return chosen.map((c, idx) => ({
    id: `${prefix}${idx + 1}`,
    row: c.row,
    col: c.col,
  }));
}
