import {
  buildPracticePuzzleId,
  type PracticeReasoningDefinition,
} from "./types.ts";

export const PRACTICE_REASONING_EN: readonly PracticeReasoningDefinition[] = [
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "en",
      "intermediate",
      1,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "en",
    variant: 1,
    title: "Dual Batch Render Nodes",
    scenario:
      "Render Node A completes a 240-frame animation alone in 4 hours, while Render Node B completes the same 240-frame job alone in 12 hours. Running both nodes in parallel from the start, how long does the render take?",
    steps: [
      {
        index: 1,
        text: "Node A processes 240 / 4 = 60 frames per hour.",
      },
      {
        index: 2,
        text: "Node B processes 240 / 12 = 20 frames per hour.",
      },
      {
        index: 3,
        text: "Running together, their joint completion time is the midpoint between their individual durations: (4 + 12) / 2 = 8 hours.",
      },
      {
        index: 4,
        text: "Therefore both render nodes finish the 240-frame job in 8 hours.",
      },
    ],
    aiConclusion: "The parallel render finishes in 8 hours.",
    trapChoices: [
      "It miscalculated Node B's hourly frame throughput from the 240-frame total workload.",
      "It averaged the two solo durations instead of adding their hourly processing rates.",
      "It assumed Node A pauses after every rendered frame to synchronize with Node B.",
      "It computed the arithmetic midpoint between 4 hours and 12 hours incorrectly.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "It averaged the two solo durations instead of adding their hourly processing rates.",
    insight:
      "Combined throughput is 60 + 20 = 80 frames/hour, so the render completes in 240 / 80 = 3 hours — faster than Node A alone.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "en",
      "intermediate",
      2,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "en",
    variant: 2,
    title: "Boulevard Streetlamp Count",
    scenario:
      "A straight 200-meter waterfront promenade needs a streetlamp every 25 meters, including one at the start (0 m) and one at the exact end (200 m), at $1,200 per lamp. How many streetlamps and what budget are needed?",
    steps: [
      {
        index: 1,
        text: "The promenade length is 200 meters with a uniform spacing of 25 meters between consecutive lamps.",
      },
      {
        index: 2,
        text: "Dividing the total distance by the spacing gives 200 / 25 = 8 streetlamps along the entire promenade.",
      },
      {
        index: 3,
        text: "At $1,200 per lamp, installing those 8 streetlamps costs 8 × $1,200 = $9,600.",
      },
      {
        index: 4,
        text: "The city therefore needs to procure 8 streetlamps for a total budget of $9,600.",
      },
    ],
    aiConclusion: "Exactly 8 streetlamps are needed, costing $9,600.",
    trapChoices: [
      "It divided the 200-meter length by 25 meters incorrectly when finding the spacing count.",
      "It multiplied 8 streetlamps by the $1,200 unit price incorrectly in the budget line.",
      "It assumed streetlamps must be installed symmetrically along both sides of the walkway.",
      "It equated the count of 25-meter intervals with the count of endpoint-inclusive posts.",
    ],
    flawedStepIndex: 2,
    correctTrapChoice:
      "It equated the count of 25-meter intervals with the count of endpoint-inclusive posts.",
    insight:
      "Eight 25 m intervals require 8 + 1 = 9 posts when both endpoints (0 m and 200 m) carry a lamp, costing $10,800 (classic fencepost error).",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "en",
      "intermediate",
      3,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "en",
    variant: 3,
    title: "Scaling the Ceramic Tile Patio",
    scenario:
      "A square patio measuring 3 meters by 3 meters requires exactly 90 identical square tiles. The owner decides to triple both sides to build a 9 m × 9 m square patio using the same tiles. How many tiles are needed?",
    steps: [
      {
        index: 1,
        text: "The original 3 m × 3 m patio uses 90 tiles to cover its surface.",
      },
      {
        index: 2,
        text: "Expanding to 9 m × 9 m multiplies each linear side length by a factor of 3.",
      },
      {
        index: 3,
        text: "Tripling the side length triples the tile requirement, so the new patio needs 90 × 3 = 270 tiles.",
      },
      {
        index: 4,
        text: "Ordering 270 tiles will therefore cover the entire expanded patio.",
      },
    ],
    aiConclusion: "The expanded patio requires 270 tiles.",
    trapChoices: [
      "It miscalculated the linear scale ratio between the 9-meter side and the 3-meter side.",
      "It forgot to add extra perimeter border tiles outside the 9 m × 9 m patio footprint.",
      "It scaled patio area linearly with side length instead of squaring the scale factor.",
      "It multiplied the original 90 tiles by 3 incorrectly when estimating the new order.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "It scaled patio area linearly with side length instead of squaring the scale factor.",
    insight:
      "Tripling both dimensions increases area by 3² = 9× (from 9 m² to 81 m²), requiring 90 × 9 = 810 tiles.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "en", "advanced", 1),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "en",
    variant: 1,
    title: "Rare Micro-Crack Scanner Alert",
    scenario:
      "In a batch of 10,000 turbine blades, 0.5% (50 blades) have a hairline crack. An ultrasonic scanner catches 96% of cracked blades and triggers a false alarm on 2% of intact blades. If a blade triggers an alarm, what is the chance it is genuinely cracked?",
    steps: [
      {
        index: 1,
        text: "Out of 10,000 blades, 50 are cracked and 9,950 are intact.",
      },
      {
        index: 2,
        text: "The scanner flags 96% of the 50 cracked blades, yielding 48 true alarms.",
      },
      {
        index: 3,
        text: "Among the 9,950 intact blades, the 2% false-alarm rate produces 199 false alarms.",
      },
      {
        index: 4,
        text: "Because only 2% of intact blades trigger a false alarm, any flagged blade has a 98% chance of being genuinely cracked.",
      },
      {
        index: 5,
        text: "Management can therefore scrap every alarmed blade with 98% certainty.",
      },
    ],
    aiConclusion: "A flagged blade has a 98% chance of being cracked.",
    trapChoices: [
      "It used one minus the false-alarm rate as posterior odds, ignoring the 0.5% base rate.",
      "It miscalculated 96% of the 50 cracked turbine blades when counting true alarms.",
      "It applied the 2% false-alarm rate to all 10,000 blades instead of the 9,950 intact ones.",
      "It inverted the scanner's detection sensitivity and false-alarm rates from the start.",
    ],
    flawedStepIndex: 4,
    correctTrapChoice:
      "It used one minus the false-alarm rate as posterior odds, ignoring the 0.5% base rate.",
    insight:
      "Out of 48 + 199 = 247 total alarms, only 48 / 247 ≈ 19.4% are genuinely cracked — far below 98%.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "en", "advanced", 2),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "en",
    variant: 2,
    title: "Database Query Engine Speedup",
    scenario:
      "An analytics request takes 80 seconds end-to-end: 50 seconds inside a parallelizable SQL scan and 30 seconds in sequential network serialization. Upgrading the scan cluster makes the SQL scan 5× faster. How fast is the request now?",
    steps: [
      {
        index: 1,
        text: "The baseline 80-second latency breaks down into 50 seconds of SQL scanning and 30 seconds of serial output.",
      },
      {
        index: 2,
        text: "The cluster upgrade speeds up the SQL scan stage by a factor of 5×.",
      },
      {
        index: 3,
        text: "With a 5× speedup in the dominant stage, total request latency drops to 80 / 5 = 16 seconds.",
      },
      {
        index: 4,
        text: "Each query therefore saves 80 − 16 = 64 seconds compared to the baseline.",
      },
      {
        index: 5,
        text: "End-to-end latency after the upgrade is 16 seconds.",
      },
    ],
    aiConclusion: "End-to-end latency drops to 16 seconds.",
    trapChoices: [
      "It swapped the 50-second SQL scan portion with the 30-second serialization stage.",
      "It subtracted 5 seconds instead of dividing when estimating the query speedup gain.",
      "It divided all 80 seconds by 5 instead of speeding up only the 50-second scan stage.",
      "It omitted memory caching effects across repeated runs of the same analytics query.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "It divided all 80 seconds by 5 instead of speeding up only the 50-second scan stage.",
    insight:
      "By Amdahl's Law, the 30 s serial stage stays unchanged: 30 + (50 / 5) = 40 seconds, not 16.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "en", "advanced", 3),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "en",
    variant: 3,
    title: "Overlapping Incident Response Teams",
    scenario:
      "An engineering org has 30 security responders and 24 infrastructure responders, with 10 engineers certified on both teams. Management also hires 6 external auditors who belong to neither team. How many distinct people are involved?",
    steps: [
      {
        index: 1,
        text: "There are 30 security responders and 24 infrastructure responders listed on the rosters.",
      },
      {
        index: 2,
        text: "In addition, 6 external auditors participate without overlapping either internal roster.",
      },
      {
        index: 3,
        text: "Summing the internal rosters gives 30 + 24 = 54 distinct internal responders.",
      },
      {
        index: 4,
        text: "Adding the 6 external auditors brings the combined headcount to 54 + 6 = 60 people.",
      },
      {
        index: 5,
        text: "The organization therefore has 60 distinct people involved.",
      },
    ],
    aiConclusion: "There are 60 distinct people involved.",
    trapChoices: [
      "It counted the 6 external auditors twice when adding them to the internal headcount.",
      "It miscalculated the sum of 30 security and 24 infrastructure engineers on the list.",
      "It assumed the 10 dual-certified engineers are excluded from both internal rosters.",
      "It added both rosters without subtracting the 10 engineers certified on both teams.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "It added both rosters without subtracting the 10 engineers certified on both teams.",
    insight:
      "By inclusion-exclusion, internal headcount is 30 + 24 − 10 = 44; adding 6 auditors gives 50 distinct people, not 60.",
  },
];
