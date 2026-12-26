import {
  buildPracticePuzzleId,
  type PracticeReasoningDefinition,
} from "./types.ts";

export const PRACTICE_REASONING_FR: readonly PracticeReasoningDefinition[] = [
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "fr",
      "intermediate",
      1,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "fr",
    variant: 1,
    title: "Deux imprimantes 3D sur un lot",
    scenario:
      "L'imprimante Nord fabrique un lot de 60 pièces en 2 heures, tandis que l'imprimante Sud fabrique le même lot de 60 pièces en 6 heures. En les faisant tourner ensemble dès le départ, combien de temps faut-il pour produire les 60 pièces ?",
    steps: [
      {
        index: 1,
        text: "L'imprimante Nord produit 60 / 2 = 30 pièces par heure.",
      },
      {
        index: 2,
        text: "L'imprimante Sud produit 60 / 6 = 10 pièces par heure.",
      },
      {
        index: 3,
        text: "Ensemble, leur durée totale est la moyenne de leurs durées individuelles : (2 + 6) / 2 = 4 heures.",
      },
      {
        index: 4,
        text: "Le lot complet de 60 pièces sera donc terminé en 4 heures.",
      },
    ],
    aiConclusion: "Les deux imprimantes terminent le lot en 4 heures.",
    trapChoices: [
      "Elle s'est trompée en calculant la cadence horaire de l'imprimante Sud sur le lot.",
      "Elle a supposé que les deux machines partagent la même buse pendant la production.",
      "Elle a fait la moyenne des durées au lieu d'additionner les deux cadences horaires.",
      "Elle a divisé la somme des deux durées par 2 de façon arithmétiquement incorrecte.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Elle a fait la moyenne des durées au lieu d'additionner les deux cadences horaires.",
    insight:
      "Les cadences s'additionnent : 30 + 10 = 40 pièces/heure, donc 60 / 40 = 1,5 heure (1 h 30), pas 4 heures.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "fr",
      "intermediate",
      2,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "fr",
    variant: 2,
    title: "Les coups de l'horloge du beffroi",
    scenario:
      "Une horloge de beffroi met exactement 10 secondes pour sonner 6 coups espacés régulièrement (du premier au sixième coup). Combien de secondes met-elle pour sonner 12 coups au même rythme ?",
    steps: [
      {
        index: 1,
        text: "L'horloge sonne 6 coups en 10 secondes à cadence constante.",
      },
      {
        index: 2,
        text: "Comme 12 coups représentent exactement le double de 6 coups, la durée totale double aussi : 10 × 2 = 20 secondes.",
      },
      {
        index: 3,
        text: "Chaque groupe de 6 coups prendrait donc 10 secondes sans décalage.",
      },
      {
        index: 4,
        text: "Les 12 coups durent ainsi exactement 20 secondes.",
      },
    ],
    aiConclusion: "L'horloge met 20 secondes pour sonner 12 coups.",
    trapChoices: [
      "Elle a doublé le nombre de coups au lieu de compter les intervalles qui les séparent.",
      "Elle a multiplié 10 secondes par 2 de façon erronée dans le résultat de la sonnerie.",
      "Elle a supposé que le marteau de la cloche accélère nettement après le sixième coup.",
      "Elle a confondu la durée d'un seul coup de cloche avec la durée totale de la volée.",
    ],
    flawedStepIndex: 2,
    correctTrapChoice:
      "Elle a doublé le nombre de coups au lieu de compter les intervalles qui les séparent.",
    insight:
      "Six coups contiennent 5 intervalles de 2 s chacun (10 / 5 = 2 s). Douze coups contiennent 11 intervalles : 11 × 2 = 22 secondes.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "fr",
      "intermediate",
      3,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "fr",
    variant: 3,
    title: "Agrandissement du moule à tarte carré",
    scenario:
      "Un moule à tarte carré de 15 cm de côté contient 450 g de pâte à épaisseur fixe. Un pâtissier utilise un moule carré deux fois plus large (30 cm de côté) avec la même épaisseur. Quelle masse de pâte faut-il ?",
    steps: [
      {
        index: 1,
        text: "Le moule initial mesure 15 cm de côté et nécessite 450 g de pâte.",
      },
      {
        index: 2,
        text: "Le grand moule mesure 30 cm de côté, soit le double de la largeur d'origine.",
      },
      {
        index: 3,
        text: "À épaisseur constante, doubler le côté double la quantité de pâte nécessaire : 450 × 2 = 900 g.",
      },
      {
        index: 4,
        text: "Le pâtissier doit donc préparer 900 g de pâte.",
      },
    ],
    aiConclusion: "Il faut 900 g de pâte.",
    trapChoices: [
      "Elle a modifié l'épaisseur de la pâte en passant du petit moule carré au grand moule.",
      "Elle s'est trompée en calculant le rapport linéaire entre 30 cm et 15 cm de largeur.",
      "Elle a multiplié la masse initiale de 450 g par 2 de manière arithmétiquement fausse.",
      "Elle a doublé la surface avec le côté au lieu d'appliquer le carré du facteur d'échelle.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Elle a doublé la surface avec le côté au lieu d'appliquer le carré du facteur d'échelle.",
    insight:
      "En doublant le côté d'un carré, l'aire est multipliée par 2² = 4 (de 225 cm² à 900 cm²), soit 450 × 4 = 1.800 g de pâte.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "fr", "advanced", 1),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "fr",
    variant: 1,
    title: "Détecteur de fraude sur micro-virements",
    scenario:
      "Sur 10.000 virements, 0,4% (40 opérations) sont frauduleux. Un filtre détecte 95% des fraudes mais bloque à tort 4% des virements légitimes. Si un virement est bloqué, quelle est la probabilité qu'il s'agisse d'une vraie fraude ?",
    steps: [
      {
        index: 1,
        text: "Sur 10.000 virements, 40 sont frauduleux et 9.960 sont légitimes.",
      },
      {
        index: 2,
        text: "Le filtre repère 95% des 40 fraudes, soit 38 vrais positifs.",
      },
      {
        index: 3,
        text: "Parmi les 9.960 virements légitimes, 4% sont bloqués par erreur, soit 398,4 (environ 398) faux positifs.",
      },
      {
        index: 4,
        text: "Puisque le taux d'erreur sur les virements sains n'est que de 4%, tout virement bloqué a 96% de chances d'être frauduleux.",
      },
      {
        index: 5,
        text: "L'équipe risque peut donc rejeter automatiquement chaque alerte avec 96% de certitude.",
      },
    ],
    aiConclusion: "Un virement bloqué a 96% de chances d'être frauduleux.",
    trapChoices: [
      "Elle a calculé 95% des 40 opérations frauduleuses de manière inexacte pour les alertes.",
      "Elle a confondu 100% moins les faux positifs avec la vraie probabilité, sans taux de base.",
      "Elle a appliqué les 4% de faux positifs aux 40 fraudes au lieu des virements légitimes.",
      "Elle a oublié que la somme des virements frauduleux et légitimes atteint exactement 10.000.",
    ],
    flawedStepIndex: 4,
    correctTrapChoice:
      "Elle a confondu 100% moins les faux positifs avec la vraie probabilité, sans taux de base.",
    insight:
      "Sur 38 + 398 = 436 alertes totales, seules 38 / 436 ≈ 8,7% sont de vraies fraudes (négligence du taux de base).",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "fr", "advanced", 2),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "fr",
    variant: 2,
    title: "Optimisation d'un pipeline de chiffrement",
    scenario:
      "Un transfert sécurisé prend 120 secondes : 90 secondes de chiffrement matériel accélérable et 30 secondes de négociation réseau fixe. Une nouvelle carte accélère le chiffrement par 3×. Combien de temps dure le transfert ?",
    steps: [
      {
        index: 1,
        text: "Les 120 secondes initiales comprennent 90 secondes de chiffrement et 30 secondes de négociation fixe.",
      },
      {
        index: 2,
        text: "La nouvelle carte multiplie par 3 la vitesse de la phase de chiffrement.",
      },
      {
        index: 3,
        text: "En accélérant l'opération principale d'un facteur 3×, la durée globale tombe à 120 / 3 = 40 secondes.",
      },
      {
        index: 4,
        text: "Chaque transfert économise donc 80 secondes par rapport à la situation initiale.",
      },
      {
        index: 5,
        text: "Le transfert complet s'effectue désormais en 40 secondes.",
      },
    ],
    aiConclusion: "Le transfert dure désormais 40 secondes.",
    trapChoices: [
      "Elle a confondu la durée fixe de négociation réseau avec la durée du chiffrement matériel.",
      "Elle a soustrait 3 secondes au lieu d'appliquer un facteur multiplicatif de division.",
      "Elle a commis une erreur en soustrayant 40 secondes de 120 secondes pour le gain net.",
      "Elle a divisé les 120 secondes par 3 au lieu d'accélérer seulement les 90 s chiffrables.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Elle a divisé les 120 secondes par 3 au lieu d'accélérer seulement les 90 s chiffrables.",
    insight:
      "Selon la loi d'Amdahl, la part fixe de 30 s ne change pas : 30 + (90 / 3) = 60 secondes, pas 40.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "fr", "advanced", 3),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "fr",
    variant: 3,
    title: "Déshydratation d'une cargaison d'algues",
    scenario:
      "Une cargaison de 200 kg d'algues fraîches contient 99% d'eau et 1% de matière sèche. Après séchage partiel, la teneur en eau passe à 98% tandis que la matière sèche reste intacte. Quelle est la masse finale ?",
    steps: [
      {
        index: 1,
        text: "Au départ, 200 kg d'algues se composent de 198 kg d'eau et de 2 kg de matière sèche.",
      },
      {
        index: 2,
        text: "Comme seule l'eau s'évapore, la cargaison conserve exactement 2 kg de matière sèche.",
      },
      {
        index: 3,
        text: "La part d'eau passant de 99% à 98%, la cargaison perd 1% de sa masse initiale, soit 2 kg d'eau.",
      },
      {
        index: 4,
        text: "En retirant 2 kg des 200 kg initiaux, il reste 198 kg d'algues.",
      },
      {
        index: 5,
        text: "La cargaison pèse donc 198 kg après séchage.",
      },
    ],
    aiConclusion: "La cargaison pèse 198 kg après séchage.",
    trapChoices: [
      "Elle a pris 1 point d'eau pour 1% du poids initial sans recalculer le total sur les 2 kg secs.",
      "Elle a mal évalué la masse initiale de matière sèche présente dans les 200 kg d'algues.",
      "Elle a supposé que la moitié de la matière sèche s'évapore avec l'eau lors du séchage.",
      "Elle a commis une erreur d'arithmétique en retirant 2 kg des 200 kg de la cargaison.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Elle a pris 1 point d'eau pour 1% du poids initial sans recalculer le total sur les 2 kg secs.",
    insight:
      "À 98% d'eau, les 2 kg de matière sèche représentent désormais 2% du poids total : 2 / 0,02 = 100 kg (la moitié de la masse initiale).",
  },
];
