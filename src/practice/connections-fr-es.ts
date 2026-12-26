import {
  buildPracticePuzzleId,
  type PracticeConnectionsDefinition,
  type PracticeConnectionsGroup,
  type PracticeLevel,
  type PracticeLocale,
  type PracticeVariant,
} from "./types.ts";

function makeBoard(
  locale: PracticeLocale,
  level: PracticeLevel,
  variant: PracticeVariant,
  seed: number,
  groups: readonly [
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
    PracticeConnectionsGroup,
  ],
  insight: string,
): PracticeConnectionsDefinition {
  return {
    puzzleId: buildPracticePuzzleId("connections", locale, level, variant),
    game: "connections",
    level,
    locale,
    variant,
    seed,
    groups,
    insight,
  };
}

export const PRACTICE_CONNECTIONS_FR_ES: readonly PracticeConnectionsDefinition[] =
  [
    // ---- French (FR) ----
    makeBoard(
      "fr",
      "base",
      1,
      43011,
      [
        {
          category: "Phénomènes météorologiques",
          words: ["GRÊLE", "GIVRE", "BROUILLARD", "RAFALE"],
        },
        {
          category: "Ustensiles de cuisine",
          words: ["LOUCHE", "FOUET", "PASSOIRE", "ROULEAU"],
        },
        {
          category: "Solides géométriques",
          words: ["PRISME", "SPHÈRE", "CYLINDRE", "PYRAMIDE"],
        },
        {
          category: "Tissus",
          words: ["LIN", "VELOURS", "SOIE", "FLANELLE"],
        },
      ],
      "Quatre familles nettes : météo, cuisine, géométrie dans l'espace et matières textiles.",
    ),
    makeBoard(
      "fr",
      "base",
      2,
      43012,
      [
        {
          category: "Pierres précieuses",
          words: ["ÉMERAUDE", "SAPHIR", "RUBIS", "OPALE"],
        },
        {
          category: "Formes du relief",
          words: ["CRÊTE", "GORGE", "PLATEAU", "COL"],
        },
        {
          category: "Outils de menuiserie",
          words: ["RABOT", "CISEAU", "MAILLET", "RÂPE"],
        },
        {
          category: "Épices",
          words: ["SAFRAN", "CARDAMOME", "CUMIN", "CURCUMA"],
        },
      ],
      "Gemmes, relief alpin, outils de menuisier et épices de cuisine.",
    ),
    makeBoard(
      "fr",
      "base",
      3,
      43013,
      [
        {
          category: "Éléments d'architecture",
          words: ["CORNICHE", "FRONTON", "LINTEAU", "CHAPITEAU"],
        },
        {
          category: "Faune marine",
          words: ["PIEUVRE", "MURÈNE", "MÉDUSE", "CORAIL"],
        },
        {
          category: "Signes de ponctuation",
          words: ["VIRGULE", "TIRET", "APOSTROPHE", "CROCHET"],
        },
        {
          category: "Fournitures de bureau",
          words: ["AGRAFEUSE", "RÈGLE", "GOMME", "TROMBONE"],
        },
      ],
      "Architecture, espèces marines, ponctuation et fournitures (TROMBONE comme attache-papier).",
    ),
    makeBoard(
      "fr",
      "intermediate",
      1,
      43021,
      [
        {
          category: "Termes d'imprimerie",
          words: ["EMPATTEMENT", "INTERLIGNE", "CORPS", "LIGATURE"],
        },
        {
          category: "Pièces d'une montre",
          words: ["CADRAN", "COURONNE", "BALANCIER", "AIGUILLE"],
        },
        {
          category: "Vocabulaire photo",
          words: ["DIAPHRAGME", "OBTURATEUR", "VISEUR", "CAPTEUR"],
        },
        {
          category: "Espaces de théâtre",
          words: ["COULISSE", "AVANT-SCÈNE", "PARTERRE", "POULAILLER"],
        },
      ],
      "Typographie, horlogerie, photographie et salle de théâtre.",
    ),
    makeBoard(
      "fr",
      "intermediate",
      2,
      43022,
      [
        {
          category: "Parties d'un livre",
          words: ["TRANCHE", "GARDE", "CAHIER", "RABAT"],
        },
        {
          category: "Vocabulaire bancaire",
          words: ["COUPON", "RENDEMENT", "CAUTION", "VIREMENT"],
        },
        {
          category: "Mercerie et couture",
          words: ["DÉ", "CANETTE", "ÉPINGLE", "OURLET"],
        },
        {
          category: "Préparation du café",
          words: ["TORRÉFACTION", "MOUTURE", "INFUSION", "EXTRACTION"],
        },
      ],
      "Reliure, banque, couture (CANETTE de machine à coudre) et torréfaction.",
    ),
    makeBoard(
      "fr",
      "intermediate",
      3,
      43023,
      [
        {
          category: "Termes de géologie",
          words: ["FAILLE", "STRATE", "BASALTE", "CALDEIRA"],
        },
        {
          category: "Concepts d'optique",
          words: ["RÉFRACTION", "DIFFRACTION", "PRISME", "FOYER"],
        },
        {
          category: "Pains et viennoiseries",
          words: ["BRIOCHE", "FOUGASSE", "BAGUETTE", "MICHE"],
        },
        {
          category: "Enceintes sportives",
          words: ["VÉLODROME", "HIPPODROME", "PATINOIRE", "DOJO"],
        },
      ],
      "Géologie, optique (FOYER d'une lentille), boulangerie et équipements sportifs.",
    ),
    makeBoard(
      "fr",
      "advanced",
      1,
      43031,
      [
        {
          category: "Mots après «SOUS-»",
          words: ["SOL", "MARIN", "TITRE", "VERRE"],
        },
        {
          category: "Unités nommées d'après un savant",
          words: ["VOLT", "WATT", "JOULE", "PASCAL"],
        },
        {
          category: "Mots après «PASSE-»",
          words: ["PARTOUT", "TEMPS", "DROIT", "MONTAGNE"],
        },
        {
          category: "Mots cachant une couleur",
          words: ["VERTIGE", "MANOIR", "PROSE", "EMBRUN"],
        },
      ],
      "Deux familles de composés (SOUS- et PASSE-), unités SI éponymes et couleurs dissimulées (VERT, NOIR, ROSE, BRUN).",
    ),
    makeBoard(
      "fr",
      "advanced",
      2,
      43032,
      [
        {
          category: "Anagrammes de «RAME»",
          words: ["RAME", "ARME", "MARE", "AMER"],
        },
        {
          category: "Mots après «PORTE-»",
          words: ["CLÉS", "VOIX", "PLUME", "BONHEUR"],
        },
        {
          category: "Instruments de mesure",
          words: ["BAROMÈTRE", "HYGROMÈTRE", "ALTIMÈTRE", "SEXTANT"],
        },
        {
          category: "Mots après «HORS-»",
          words: ["JEU", "SÉRIE", "PISTE", "CHAMP"],
        },
      ],
      "Quatre anagrammes exactes de RAME, composés avec PORTE- et HORS-, et instruments de précision.",
    ),
    makeBoard(
      "fr",
      "advanced",
      3,
      43033,
      [
        {
          category: "Préfixes du Système international",
          words: ["KILO", "MÉGA", "GIGA", "TÉRA"],
        },
        {
          category: "Métaux usuels",
          words: ["ÉTAIN", "PLOMB", "ZINC", "NICKEL"],
        },
        {
          category: "Mots après «CONTRE-»",
          words: ["JOUR", "SENS", "PIED", "TEMPS"],
        },
        {
          category: "Choses dotées d'une «TÊTE»",
          words: ["CLOU", "ÉPINGLE", "AIL", "PONT"],
        },
      ],
      "Préfixes SI, métaux, composés avec CONTRE- et expressions autour du mot TÊTE.",
    ),

    // ---- Spanish (ES) ----
    makeBoard(
      "es",
      "base",
      1,
      44011,
      [
        {
          category: "Fenómenos meteorológicos",
          words: ["GRANIZO", "NIEBLA", "ESCARCHA", "RÁFAGA"],
        },
        {
          category: "Utensilios de cocina",
          words: ["CAZO", "COLADOR", "BATIDOR", "RODILLO"],
        },
        {
          category: "Cuerpos geométricos",
          words: ["PRISMA", "ESFERA", "CILINDRO", "PIRÁMIDE"],
        },
        {
          category: "Tejidos",
          words: ["LINO", "SEDA", "TERCIOPELO", "FRANELA"],
        },
      ],
      "Cuatro grupos cotidianos: meteorología, cocina, geometría y telas.",
    ),
    makeBoard(
      "es",
      "base",
      2,
      44012,
      [
        {
          category: "Piedras preciosas",
          words: ["ESMERALDA", "ZAFIRO", "RUBÍ", "ÓPALO"],
        },
        {
          category: "Formas del relieve",
          words: ["CRESTA", "DESFILADERO", "MESETA", "COLLADO"],
        },
        {
          category: "Herramientas de carpintería",
          words: ["GARLOPA", "FORMÓN", "MAZO", "ESCOFINA"],
        },
        {
          category: "Especias",
          words: ["AZAFRÁN", "CARDAMOMO", "COMINO", "CÚRCUMA"],
        },
      ],
      "Gemas, relieve de montaña, herramientas de banco y especias.",
    ),
    makeBoard(
      "es",
      "base",
      3,
      44013,
      [
        {
          category: "Elementos arquitectónicos",
          words: ["CORNISA", "FRONTÓN", "DINTEL", "CAPITEL"],
        },
        {
          category: "Fauna marina",
          words: ["PULPO", "MORENA", "MEDUSA", "CORAL"],
        },
        {
          category: "Signos de puntuación",
          words: ["COMA", "GUION", "PARÉNTESIS", "CORCHETE"],
        },
        {
          category: "Artículos de papelería",
          words: ["GRAPADORA", "REGLA", "SACAPUNTAS", "BORRADOR"],
        },
      ],
      "Arquitectura, vida marina, puntuación y material de escritorio.",
    ),
    makeBoard(
      "es",
      "intermediate",
      1,
      44021,
      [
        {
          category: "Términos de imprenta",
          words: ["REMATE", "INTERLINEADO", "CUERPO", "LIGADURA"],
        },
        {
          category: "Partes de un reloj",
          words: ["ESFERA", "CORONA", "VOLANTE", "MANECILLA"],
        },
        {
          category: "Vocabulario fotográfico",
          words: ["DIAFRAGMA", "OBTURADOR", "VISOR", "OBJETIVO"],
        },
        {
          category: "Partes de un teatro",
          words: ["BASTIDOR", "PROSCENIO", "PATIO", "PALCO"],
        },
      ],
      "Tipografía, relojería mecánica, cámara fotográfica y arquitectura teatral.",
    ),
    makeBoard(
      "es",
      "intermediate",
      2,
      44022,
      [
        {
          category: "Partes de un libro",
          words: ["LOMO", "GUARDA", "PORTADILLA", "SOLAPA"],
        },
        {
          category: "Términos financieros",
          words: ["CUPÓN", "AVAL", "DIVIDENDO", "PRIMA"],
        },
        {
          category: "Costura y sastrería",
          words: ["DEDAL", "ALFILER", "CANILLA", "DOBLADILLO"],
        },
        {
          category: "Preparación del café",
          words: ["TUESTE", "MOLIENDA", "CREMA", "EXTRACCIÓN"],
        },
      ],
      "Encuadernación, finanzas, sastrería y extracción de café.",
    ),
    makeBoard(
      "es",
      "intermediate",
      3,
      44023,
      [
        {
          category: "Términos geológicos",
          words: ["FALLA", "ESTRATO", "BASALTO", "CALDERA"],
        },
        {
          category: "Conceptos de óptica",
          words: ["LENTE", "REFRACCIÓN", "DIFRACCIÓN", "FOCO"],
        },
        {
          category: "Panes artesanales",
          words: ["CHAPATA", "HOGAZA", "BOLLO", "FOCACCIA"],
        },
        {
          category: "Recintos deportivos",
          words: ["VELÓDROMO", "HIPÓDROMO", "FRONTÓN", "PISTA"],
        },
      ],
      "Geología, óptica, panadería y recintos deportivos.",
    ),
    makeBoard(
      "es",
      "advanced",
      1,
      44031,
      [
        {
          category: "Palabras tras «SOBRE-»",
          words: ["MESA", "NOMBRE", "SALTO", "PESO"],
        },
        {
          category: "Unidades por apellidos científicos",
          words: ["VOLTIO", "VATIO", "HERCIO", "KELVIN"],
        },
        {
          category: "Tras «PUNTO DE»",
          words: ["VISTA", "FUGA", "APOYO", "PARTIDA"],
        },
        {
          category: "Cosas que tienen «HOJA»",
          words: ["ÁRBOL", "ESPADA", "PAPEL", "PUERTA"],
        },
      ],
      "Compuestos con SOBRE-, unidades del SI, expresiones con PUNTO DE y acepciones de HOJA.",
    ),
    makeBoard(
      "es",
      "advanced",
      2,
      44032,
      [
        {
          category: "Palabras tras «DOBLE»",
          words: ["SENTIDO", "FONDO", "FILO", "JUEGO"],
        },
        {
          category: "Palabras tras «CONTRA-»",
          words: ["LUZ", "TIEMPO", "ORDEN", "PESO"],
        },
        {
          category: "Instrumentos de medición",
          words: ["BARÓMETRO", "HIGRÓMETRO", "ALTÍMETRO", "SEXTANTE"],
        },
        {
          category: "Palabras que contienen «Ñ»",
          words: ["CABAÑA", "PESTAÑA", "HAZAÑA", "CAMPAÑA"],
        },
      ],
      "Locuciones con DOBLE y CONTRA-, instrumentos de medida y términos con Ñ.",
    ),
    makeBoard(
      "es",
      "advanced",
      3,
      44033,
      [
        {
          category: "Prefijos del Sistema Internacional",
          words: ["KILO", "MEGA", "GIGA", "TERA"],
        },
        {
          category: "Metales comunes",
          words: ["ESTAÑO", "PLOMO", "ZINC", "NÍQUEL"],
        },
        {
          category: "Anagramas de «SACO»",
          words: ["SACO", "CASO", "CAOS", "COSA"],
        },
        {
          category: "Cosas con «AGUJA»",
          words: ["RELOJ", "BRÚJULA", "JERINGA", "PINO"],
        },
      ],
      "Prefijos métricos, metales, anagramas exactos de SACO y cosas que llevan aguja.",
    ),
  ];
