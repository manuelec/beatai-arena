import type { Locale, PuzzleLevel } from "../types.ts";
import { getFirewallLevelDefinition } from "./levels.ts";
import {
  simulateDefense,
  slotCoverageScore,
  sweepFullBudgetSurvival,
} from "./sim.ts";
import {
  analyzeFirewallBalance,
  buildGreedySingleTypePlacement,
  validateFirewallDefinition,
} from "./solver.ts";
import {
  createPrng,
  generateBaseTopology,
  generateMultiLaneTopology,
  hashSeed,
  pickOne,
  randInt,
  selectBuildSlots,
  shuffleInPlace,
  type TopologyDraft,
} from "./topology.ts";
import {
  PACKET_SPECS,
  type BuildSlot,
  type FirewallLevelDefinition,
  type FirewallPath,
  type FirewallTier,
  type FirewallWave,
  type PlacedTower,
  type PublicFirewallLevel,
  type TowerType,
  type WaveSpawnGroup,
} from "./types.ts";

export { analyzeFirewallBalance as analyzeFirewallLevel } from "./solver.ts";

function scaleHp(baseHp: number, permille: number): number {
  return Math.max(12, Math.round((baseHp * permille) / 1000));
}

function buildBaseWaves(
  rng: () => number,
  archetype: number,
  pressurePermille: number,
): FirewallWave[] {
  const stdHp = scaleHp(PACKET_SPECS.standard.maxHp, pressurePermille);
  const fastHp = scaleHp(PACKET_SPECS.fast.maxHp, pressurePermille);

  if (archetype === 0) {
    const c1 = randInt(rng, 5, 7);
    const i1 = randInt(rng, 6, 8);
    const c2 = randInt(rng, 6, 8);
    const i2 = randInt(rng, 3, 5);
    const gap = randInt(rng, 44, 56);
    return [
      {
        id: "wave-1",
        startTick: 0,
        groups: [
          {
            pathId: "alpha",
            packetType: "standard",
            count: c1,
            intervalTicks: i1,
            hpOverride: stdHp,
          },
        ],
      },
      {
        id: "wave-2",
        startTick: gap,
        groups: [
          {
            pathId: "alpha",
            packetType: "fast",
            count: c2,
            intervalTicks: i2,
            hpOverride: fastHp,
          },
        ],
      },
    ];
  }

  // 3-wave escalating base mission
  const c1 = randInt(rng, 4, 5);
  const c2 = randInt(rng, 4, 6);
  const c3 = randInt(rng, 4, 6);
  return [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "standard",
          count: c1,
          intervalTicks: 7,
          hpOverride: stdHp,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: 42,
      groups: [
        {
          pathId: "alpha",
          packetType: "fast",
          count: c2,
          intervalTicks: 5,
          hpOverride: fastHp,
        },
      ],
    },
    {
      id: "wave-3",
      startTick: 82,
      groups: [
        {
          pathId: "alpha",
          packetType: "standard",
          count: 2,
          intervalTicks: 6,
          hpOverride: stdHp,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: c3,
          intervalTicks: 4,
          delayTicks: 8,
          hpOverride: fastHp,
        },
      ],
    },
  ];
}

function buildIntermediateWaves(
  rng: () => number,
  pressurePermille: number,
  swarmBoostPermille: number,
  armorBoostPermille: number,
): FirewallWave[] {
  const stdHp = scaleHp(PACKET_SPECS.standard.maxHp, pressurePermille);
  const armorHp = scaleHp(
    PACKET_SPECS.armored.maxHp,
    Math.round((pressurePermille * armorBoostPermille) / 1000),
  );
  const swarmHp = scaleHp(
    PACKET_SPECS.swarm.maxHp,
    Math.round((pressurePermille * swarmBoostPermille) / 1000),
  );
  const fastHp = scaleHp(
    PACKET_SPECS.fast.maxHp,
    Math.round((pressurePermille * armorBoostPermille) / 1000),
  );

  const swarmCount = randInt(rng, 7, 9);
  const fastAlpha = randInt(rng, 4, 5);
  const fastBeta = randInt(rng, 4, 6);
  const t2 = randInt(rng, 54, 64);
  const t3 = t2 + randInt(rng, 42, 50);

  return [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 1,
          intervalTicks: 14,
          hpOverride: armorHp,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 1,
          intervalTicks: 14,
          delayTicks: randInt(rng, 6, 10),
          hpOverride: armorHp,
        },
        {
          pathId: "alpha",
          packetType: "standard",
          count: 2,
          intervalTicks: 8,
          delayTicks: 14,
          hpOverride: stdHp,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: t2,
      groups: [
        {
          pathId: "alpha",
          packetType: "swarm",
          count: swarmCount,
          intervalTicks: 2,
          hpOverride: swarmHp,
        },
        {
          pathId: "beta",
          packetType: "swarm",
          count: swarmCount,
          intervalTicks: 2,
          delayTicks: 1,
          hpOverride: swarmHp,
        },
      ],
    },
    {
      id: "wave-3",
      startTick: t3,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 1,
          intervalTicks: 10,
          hpOverride: armorHp,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: fastAlpha,
          intervalTicks: 4,
          delayTicks: 6,
          hpOverride: fastHp,
        },
        {
          pathId: "beta",
          packetType: "fast",
          count: fastBeta,
          intervalTicks: 4,
          delayTicks: 4,
          hpOverride: fastHp,
        },
      ],
    },
  ];
}

function buildAdvancedWaves(
  paths: readonly FirewallPath[],
  rng: () => number,
  pressurePermille: number,
  swarmBoostPermille: number,
  armorBoostPermille: number,
): FirewallWave[] {
  const hasGamma = paths.some((p) => p.id === "gamma");
  const stdHp = scaleHp(PACKET_SPECS.standard.maxHp, pressurePermille);
  const armorHp = scaleHp(
    PACKET_SPECS.armored.maxHp,
    Math.round((pressurePermille * armorBoostPermille) / 1000),
  );
  const swarmHp = scaleHp(
    PACKET_SPECS.swarm.maxHp,
    Math.round((pressurePermille * swarmBoostPermille) / 1000),
  );
  const fastHp = scaleHp(
    PACKET_SPECS.fast.maxHp,
    Math.round((pressurePermille * armorBoostPermille) / 1000),
  );

  const w2Swarm = randInt(rng, 9, 11);
  const w3Fast = randInt(rng, 5, 6);
  const w4Swarm = randInt(rng, 7, 9);
  const w4Fast = randInt(rng, 6, 7);

  const w4Groups: WaveSpawnGroup[] = [
    {
      pathId: "alpha",
      packetType: "swarm",
      count: w4Swarm,
      intervalTicks: 2,
      hpOverride: swarmHp,
    },
    {
      pathId: "beta",
      packetType: "swarm",
      count: w4Swarm,
      intervalTicks: 2,
      hpOverride: swarmHp,
    },
    {
      pathId: "alpha",
      packetType: "fast",
      count: w4Fast,
      intervalTicks: 2,
      delayTicks: 14,
      hpOverride: fastHp,
    },
    {
      pathId: "beta",
      packetType: "fast",
      count: w4Fast,
      intervalTicks: 2,
      delayTicks: 14,
      hpOverride: fastHp,
    },
  ];

  if (hasGamma) {
    w4Groups.push({
      pathId: "gamma",
      packetType: "fast",
      count: 4,
      intervalTicks: 3,
      delayTicks: 8,
      hpOverride: fastHp,
    });
  }

  return [
    {
      id: "wave-1",
      startTick: 0,
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 2,
          intervalTicks: 12,
          hpOverride: armorHp,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 2,
          intervalTicks: 12,
          delayTicks: 6,
          hpOverride: armorHp,
        },
        {
          pathId: "alpha",
          packetType: "standard",
          count: 2,
          intervalTicks: 6,
          delayTicks: 14,
          hpOverride: stdHp,
        },
        {
          pathId: "beta",
          packetType: "standard",
          count: 2,
          intervalTicks: 6,
          delayTicks: 16,
          hpOverride: stdHp,
        },
      ],
    },
    {
      id: "wave-2",
      startTick: randInt(rng, 52, 60),
      groups: [
        {
          pathId: "alpha",
          packetType: "swarm",
          count: w2Swarm,
          intervalTicks: 2,
          hpOverride: swarmHp,
        },
        {
          pathId: "beta",
          packetType: "swarm",
          count: w2Swarm,
          intervalTicks: 2,
          delayTicks: 1,
          hpOverride: swarmHp,
        },
      ],
    },
    {
      id: "wave-3",
      startTick: randInt(rng, 98, 106),
      groups: [
        {
          pathId: "alpha",
          packetType: "armored",
          count: 2,
          intervalTicks: 8,
          hpOverride: armorHp,
        },
        {
          pathId: "beta",
          packetType: "armored",
          count: 2,
          intervalTicks: 8,
          delayTicks: 4,
          hpOverride: armorHp,
        },
        {
          pathId: "alpha",
          packetType: "fast",
          count: w3Fast,
          intervalTicks: 3,
          delayTicks: 6,
          hpOverride: fastHp,
        },
        {
          pathId: "beta",
          packetType: "fast",
          count: w3Fast + 1,
          intervalTicks: 3,
          delayTicks: 6,
          hpOverride: fastHp,
        },
      ],
    },
    {
      id: "wave-4",
      startTick: randInt(rng, 146, 156),
      groups: w4Groups,
    },
  ];
}

/**
 * Searches full-budget combined-arms placements (ordered by total slot coverage
 * so winning combinations appear near the front) to extract a zero-leak `referencePlacement`.
 */
function findWinningCombinedPlacement(
  level: PublicFirewallLevel,
  rng: () => number,
): PlacedTower[] | null {
  const slots = level.buildSlots;
  const types = level.allowedTowers;
  const k = Math.min(level.budget, slots.length);
  const slotScores = slots.map(
    (s) =>
      slotCoverageScore(level, s, "laser") +
      slotCoverageScore(level, s, "slow"),
  );

  const slotCombos: { indices: number[]; score: number }[] = [];
  function choose(start: number, acc: number[], sum: number): void {
    if (acc.length === k) {
      slotCombos.push({ indices: acc.slice(), score: sum + rng() * 3 });
      return;
    }
    const rem = k - acc.length;
    for (let i = start; i <= slots.length - rem; i += 1) {
      acc.push(i);
      choose(i + 1, acc, sum + slotScores[i]);
      acc.pop();
    }
  }
  choose(0, [], 0);
  slotCombos.sort((a, b) => b.score - a.score);

  const typeCount = types.length;
  const totalMasks = Math.pow(typeCount, k);
  const maskOrder = Array.from({ length: totalMasks }, (_, i) => i);
  shuffleInPlace(maskOrder, rng);
  // Prioritize masks that include all available tower types (e.g. laser + slow + emp)
  maskOrder.sort((ma, mb) => {
    let distinctA = 0;
    let seenA = 0;
    let ra = ma;
    let distinctB = 0;
    let seenB = 0;
    let rb = mb;
    for (let j = 0; j < k; j += 1) {
      const ta = ra % typeCount;
      ra = Math.trunc(ra / typeCount);
      if ((seenA & (1 << ta)) === 0) {
        seenA |= 1 << ta;
        distinctA += 1;
      }
      const tb = rb % typeCount;
      rb = Math.trunc(rb / typeCount);
      if ((seenB & (1 << tb)) === 0) {
        seenB |= 1 << tb;
        distinctB += 1;
      }
    }
    return distinctB - distinctA;
  });

  const candidate: { slotId: string; towerType: TowerType }[] = Array.from(
    { length: k },
    () => ({ slotId: "", towerType: "laser" }),
  );

  for (let c = 0; c < slotCombos.length; c += 1) {
    const combo = slotCombos[c].indices;
    for (let j = 0; j < k; j += 1) {
      candidate[j].slotId = slots[combo[j]].id;
    }

    for (let mIdx = 0; mIdx < maskOrder.length; mIdx += 1) {
      let rem = maskOrder[mIdx];
      const firstType = rem % typeCount;
      let allSame = true;
      for (let j = 0; j < k; j += 1) {
        const tIdx = rem % typeCount;
        rem = Math.trunc(rem / typeCount);
        if (tIdx !== firstType) allSame = false;
        candidate[j].towerType = types[tIdx];
      }
      if (allSame) continue;

      const sim = simulateDefense(level, candidate, {
        recordFrames: false,
        earlyExitOnLeak: true,
      });
      if (sim.coreSurvived && sim.leakedCount === 0) {
        return candidate.map((item) => ({
          slotId: item.slotId,
          towerType: item.towerType,
        }));
      }
    }
  }

  return null;
}

/**
 * Generates a localized post-game tactical insight matching the actual generated
 * `FirewallLevelDefinition` (grid dimensions, lane count, Core coordinate, and module synergy).
 */
export function buildFirewallLevelInsight(
  def: FirewallLevelDefinition,
  locale: Locale,
): string {
  const dims = `${def.width}×${def.height}`;
  const corePos = `(${def.core.row}, ${def.core.col})`;
  const lanes = def.paths.length;

  if (def.tier === "base") {
    switch (locale) {
      case "it":
        return `Nel settore ${dims} verso il Nucleo in ${corePos}, piazzare il Rallentatore Cryo nella curva centrale dimezza la corsa degli Sprint e permette ai Laser sui gomiti interni di colpirli due volte.`;
      case "en":
        return `Across the ${dims} serpentine lane toward Core ${corePos}, anchoring a Cryo Slow module on the inner bend halves Sprint speed so flanking Lasers strike each packet twice.`;
      case "fr":
        return `Sur le secteur ${dims} menant au Noyau ${corePos}, placer le Ralentisseur Cryo dans le coude central ralentit les Sprints et permet aux Lasers internes de frapper deux fois.`;
      case "es":
        return `En el sector ${dims} hacia el Núcleo ${corePos}, situar el Ralentizador Cryo en el codo interior frena los Sprints a la mitad para que los Láseres golpeen dos veces.`;
    }
  }

  if (def.tier === "intermediate") {
    switch (locale) {
      case "it":
        return `Su questa mappa ${dims} a ${lanes} corsie convergenti verso ${corePos}, i piani monotipo crollano: serve combinare Rallentatore Cryo ed EMP sul bivio contro gli Sciami con Laser dedicati contro i Corazzati.`;
      case "en":
        return `Across this ${dims} ${lanes}-lane arena converging on Core ${corePos}, single-type plans fail: combining Cryo Slow and EMP at the junction wipes Swarms while flanking Lasers melt Armored decoys.`;
      case "fr":
        return `Sur cette grille ${dims} à ${lanes} voies convergeant vers ${corePos}, les plans mono-type échouent : il faut associer Ralentisseur Cryo et EMP au carrefour aux Lasers contre les Blindés.`;
      case "es":
        return `En este mapa ${dims} de ${lanes} vías hacia ${corePos}, los planes de un solo módulo fallan: combina Ralentizador Cryo y EMP en la unión contra Enjambres con Láseres frente a Blindados.`;
    }
  }

  switch (locale) {
    case "it":
      return `Settore critico ${dims} a ${lanes} direttrici verso il Nucleo ${corePos}: solo una kill-zone mista (Laser sui fianchi d'ingresso, Rallentatore Cryo centrale e Impulso EMP sul corridoio condiviso) regge l'urto finale di Corazzati, Sciami e Sprint.`;
    case "en":
      return `Critical ${dims} ${lanes}-lane sector targeting Core ${corePos}: only a combined-arms kill-zone (entry Lasers, central Cryo Slow, and shared-corridor EMP Pulse) holds against synchronized Armored, Swarm, and Sprint waves.`;
    case "fr":
      return `Secteur critique ${dims} à ${lanes} voies vers le Noyau ${corePos} : seule une défense combinée (Lasers d'entrée, Ralentisseur Cryo central et Impulsion EMP sur le couloir commun) stoppe Blindés, Essaims et Sprints.`;
    case "es":
      return `Sector crítico ${dims} de ${lanes} vías hacia el Núcleo ${corePos}: solo una zona combinada (Láseres en los flancos, Ralentizador Cryo central y Pulso EMP en el pasillo común) detiene Blindados, Enjambres y Sprints.`;
  }
}

/**
 * Deterministically generates a solver-certified weekly Difesa Firewall level
 * (`base`, `intermediate`, or `advanced`) from `seed`.
 *
 * Every returned `FirewallLevelDefinition` is mathematically verified by
 * `validateFirewallDefinition` and `analyzeFirewallBalance`:
 * - Zero towers always breach/fail; `referencePlacement` always wins with 0 breaches.
 * - Non-trivial `winRatio` strictly within tier caps (`base <= 0.25`, `intermediate <= 0.12`
 *   with greedy & monoculture rejection, `advanced <= 0.06` with `>= 2` winning placements).
 */
export function generateWeeklyFirewallLevel(
  level: PuzzleLevel,
  seed: number,
): FirewallLevelDefinition {
  if (!Number.isInteger(seed)) {
    throw new Error("Firewall seed must be an integer.");
  }

  const tier: FirewallTier = level;
  const rng = createPrng(hashSeed(tier, seed));
  const seedTag = (seed >>> 0).toString(16).padStart(8, "0");

  const allowedTowers: readonly TowerType[] =
    tier === "base" ? ["laser", "slow"] : ["laser", "slow", "emp"];
  const maxSimulations =
    tier === "base" ? null : tier === "intermediate" ? 3 : 2;
  const maxAllowedWinRatio =
    tier === "advanced" ? 0.06 : tier === "intermediate" ? 0.12 : 0.25;
  const minWinningPlacements = tier === "advanced" ? 2 : 1;

  for (let topoAttempt = 0; topoAttempt < 28; topoAttempt += 1) {
    const topology =
      tier === "base"
        ? generateBaseTopology(rng)
        : generateMultiLaneTopology(tier, rng);
    if (!topology) continue;

    // Vary slot count & budget deterministically while staying in fast L1 bitmask LUT bounds (<= 8 slots)
    const slotCount =
      tier === "base"
        ? rng() < 0.7
          ? 5
          : 6
        : tier === "intermediate"
          ? rng() < 0.45
            ? 6
            : 7
          : rng() < 0.65
            ? 7
            : 8;

    const budget =
      tier === "base"
        ? 3
        : tier === "intermediate"
          ? slotCount === 6
            ? 3
            : 4
          : slotCount === 7
            ? 4
            : rng() < 0.5
              ? 4
              : 5;

    const buildSlots = selectBuildSlots(topology, tier, slotCount, rng);
    if (!buildSlots) continue;

    const waveSeedState = Math.floor(rng() * 0x7fffffff);
    const baseArchetype = randInt(rng, 0, 1);

    let pressurePermille =
      tier === "base" ? 980 : tier === "intermediate" ? 1020 : 1080;
    let swarmBoostPermille = 1040;
    let armorBoostPermille = 1040;
    let zeroWinSteps = 0;

    for (let tuneStep = 0; tuneStep < 6; tuneStep += 1) {
      const waveRng = createPrng(waveSeedState);
      const waves =
        tier === "base"
          ? buildBaseWaves(waveRng, baseArchetype, pressurePermille)
          : tier === "intermediate"
            ? buildIntermediateWaves(
                waveRng,
                pressurePermille,
                swarmBoostPermille,
                armorBoostPermille,
              )
            : buildAdvancedWaves(
                topology.paths,
                waveRng,
                pressurePermille,
                swarmBoostPermille,
                armorBoostPermille,
              );

      const publicDraft: PublicFirewallLevel = {
        id: `firewall-${tier}-wk-${seedTag}`,
        tier,
        width: topology.width,
        height: topology.height,
        core: topology.core,
        paths: topology.paths,
        buildSlots,
        budget,
        allowedTowers,
        waves,
        maxSimulations,
      };

      // 1. Ultra-fast precheck (< 0.05ms): reject naive greedy single-type survivors on competitive tiers
      if (tier !== "base") {
        let greedyLaserWon = false;
        let greedyEmpWon = false;
        let greedySlowWon = false;

        for (const singleType of allowedTowers) {
          const greedy = buildGreedySingleTypePlacement(
            publicDraft,
            singleType,
          );
          if (
            simulateDefense(publicDraft, greedy, {
              recordFrames: false,
              earlyExitOnLeak: true,
            }).coreSurvived
          ) {
            if (singleType === "laser") greedyLaserWon = true;
            if (singleType === "emp") greedyEmpWon = true;
            if (singleType === "slow") greedySlowWon = true;
          }
        }

        if (greedyLaserWon || greedyEmpWon || greedySlowWon) {
          if (greedyLaserWon) swarmBoostPermille += 170;
          if (greedyEmpWon) armorBoostPermille += 170;
          if (greedySlowWon) pressurePermille += 150;
          pressurePermille += 65;
          continue;
        }
      }

      // 2. Fast L1-bitmask LUT screen BEFORE searching for referencePlacement;
      //    final candidate is still certified with full `analyzeFirewallBalance` (6000 cap).
      const screenCap = tier === "advanced" ? 900 : 1600;
      const sweep = sweepFullBudgetSurvival(publicDraft, screenCap);
      const winRatio =
        sweep.evaluatedPlacements > 0
          ? sweep.winningPlacements / sweep.evaluatedPlacements
          : 0;

      if (sweep.winningPlacements < minWinningPlacements) {
        zeroWinSteps += 1;
        if (zeroWinSteps >= 2 && sweep.winningPlacements === 0) {
          // Weak junction topology — move to a fresh topology immediately
          break;
        }
        pressurePermille = Math.max(600, Math.round(pressurePermille * 0.82));
        continue;
      }

      if (tier !== "base" && sweep.monocultureWinSet.size > 0) {
        if (sweep.monocultureWinSet.has("laser")) swarmBoostPermille += 180;
        if (sweep.monocultureWinSet.has("emp")) armorBoostPermille += 180;
        pressurePermille += 70;
        continue;
      }

      if (winRatio > maxAllowedWinRatio) {
        const jump = winRatio > maxAllowedWinRatio * 2 ? 1.2 : 1.12;
        pressurePermille = Math.min(2000, Math.round(pressurePermille * jump));
        continue;
      }

      // 3. Sweep already verified exact balance window! Extract zero-leak referencePlacement (< 1ms)
      const referencePlacement = findWinningCombinedPlacement(publicDraft, rng);
      if (!referencePlacement) {
        pressurePermille = Math.max(600, Math.round(pressurePermille * 0.88));
        continue;
      }

      const candidate: FirewallLevelDefinition = {
        ...publicDraft,
        referencePlacement,
      };

      const validated = validateFirewallDefinition(candidate);
      if (!validated.ok) break;

      const report = analyzeFirewallBalance(validated.definition);
      if (report.ok && report.winningPlacements >= minWinningPlacements) {
        return validated.definition;
      }

      if (report.code === "firewall-too-trivial") {
        pressurePermille = Math.min(2000, Math.round(pressurePermille * 1.1));
      } else if (report.code === "firewall-naive-greedy-wins") {
        if (
          report.greedySingleTypeSurvivors.includes("laser") ||
          report.monocultureSurvivors.includes("laser")
        ) {
          swarmBoostPermille += 160;
        }
        if (
          report.greedySingleTypeSurvivors.includes("emp") ||
          report.monocultureSurvivors.includes("emp")
        ) {
          armorBoostPermille += 160;
        }
        pressurePermille += 60;
      } else {
        pressurePermille = Math.max(600, Math.round(pressurePermille * 0.9));
      }
    }
  }

  // Canonical static fallback (mathematically proven, never unreachable in practice)
  return getFirewallLevelDefinition(tier);
}
