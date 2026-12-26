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

export const PRACTICE_CONNECTIONS_IT_EN: readonly PracticeConnectionsDefinition[] =
  [
    // ---- Italian (IT) ----
    makeBoard(
      "it",
      "base",
      1,
      41011,
      [
        {
          category: "Fenomeni meteorologici",
          words: ["GRANDINE", "NEBBIA", "BRINA", "BUFERA"],
        },
        {
          category: "Utensili da cucina",
          words: ["MESTOLO", "COLINO", "FRUSTA", "MATTARELLO"],
        },
        {
          category: "Figure geometriche",
          words: ["ROMBO", "TRAPEZIO", "CILINDRO", "PRISMA"],
        },
        {
          category: "Tessuti",
          words: ["LINO", "SETA", "VELLUTO", "FLANELLA"],
        },
      ],
      "Quattro insiemi concreti: meteo, cucina, geometria e tessuti.",
    ),
    makeBoard(
      "it",
      "base",
      2,
      41012,
      [
        {
          category: "Pietre preziose",
          words: ["SMERALDO", "ZAFFIRO", "RUBINO", "OPALE"],
        },
        {
          category: "Forme del rilievo",
          words: ["VALICO", "GOLA", "CRINALE", "ALTOPIANO"],
        },
        {
          category: "Attrezzi da falegname",
          words: ["PIALLA", "SCALPELLO", "MORSA", "RASPA"],
        },
        {
          category: "Spezie",
          words: ["ZAFFERANO", "CARDAMOMO", "CUMINO", "CURCUMA"],
        },
      ],
      "Gemme, morfologia montana, utensili da banco e spezie aromatiche.",
    ),
    makeBoard(
      "it",
      "base",
      3,
      41013,
      [
        {
          category: "Elementi architettonici",
          words: ["CORNICIONE", "LESENA", "CAPITELLO", "TIMPANO"],
        },
        {
          category: "Creature marine",
          words: ["POLPO", "MURENA", "MEDUSA", "CORALLO"],
        },
        {
          category: "Segni di punteggiatura",
          words: ["VIRGOLA", "TRATTINO", "PARENTESI", "APOSTROFO"],
        },
        {
          category: "Articoli di cartoleria",
          words: ["GRAFFETTA", "RIGHELLO", "TEMPERINO", "EVIDENZIATORE"],
        },
      ],
      "Architettura classica, fauna marina, punteggiatura e scrivania.",
    ),
    makeBoard(
      "it",
      "intermediate",
      1,
      41021,
      [
        {
          category: "Termini tipografici",
          words: ["GRAZIE", "CORPO", "INTERLINEA", "OCCHIELLO"],
        },
        {
          category: "Parti di un orologio",
          words: ["QUADRANTE", "CORONA", "BILANCIERE", "LANCETTA"],
        },
        {
          category: "Vocabolario fotografico",
          words: ["DIAFRAMMA", "OTTURATORE", "MIRINO", "OBIETTIVO"],
        },
        {
          category: "Spazi del teatro",
          words: ["QUINTA", "RIBALTA", "PLATEA", "LOGGIONE"],
        },
      ],
      "Tipografia, orologeria, fotografia e palcoscenico condividono parole polisemiche come CORONA e CORPO.",
    ),
    makeBoard(
      "it",
      "intermediate",
      2,
      41022,
      [
        {
          category: "Elementi dell'espresso",
          words: ["TOSTATURA", "MACINATURA", "CREMA", "ESTRAZIONE"],
        },
        {
          category: "Termini bancari",
          words: ["FIDO", "CEDOLA", "SPREAD", "BONIFICO"],
        },
        {
          category: "Parti di un libro",
          words: ["DORSO", "RISGUARDO", "FRONTESPIZIO", "ALETTA"],
        },
        {
          category: "Strumenti di sartoria",
          words: ["DITALE", "SPILLO", "ROCCHETTO", "GESSINO"],
        },
      ],
      "Caffè, finanza, legatoria e sartoria distinguono ogni quartina senza ambiguità.",
    ),
    makeBoard(
      "it",
      "intermediate",
      3,
      41023,
      [
        {
          category: "Termini geologici",
          words: ["FAGLIA", "STRATO", "BASALTO", "CALDERA"],
        },
        {
          category: "Concetti di ottica",
          words: ["LENTE", "SPECCHIO", "RIFRAZIONE", "FUOCO"],
        },
        {
          category: "Pani regionali italiani",
          words: ["CIABATTA", "MICCA", "ROSETTA", "SCHIACCIATA"],
        },
        {
          category: "Impianti sportivi",
          words: ["VELODROMO", "IPPODROMO", "SFERISTERIO", "PALAZZETTO"],
        },
      ],
      "Geologia, ottica (FUOCO come punto focale), panetteria regionale e impianti sportivi.",
    ),
    makeBoard(
      "it",
      "advanced",
      1,
      41031,
      [
        {
          category: "Parole dopo «CAPO»",
          words: ["LAVORO", "LISTA", "VERSO", "TAVOLA"],
        },
        {
          category: "Unità di misura da cognomi",
          words: ["VOLT", "WATT", "HERTZ", "KELVIN"],
        },
        {
          category: "Cose con un «OCCHIO»",
          words: ["CICLONE", "AGO", "PATATA", "BUE"],
        },
        {
          category: "Parole dopo «SOTTO»",
          words: ["SCALA", "BOSCO", "TITOLO", "VUOTO"],
        },
      ],
      "Due composti lessicali (CAPO- e SOTTO-), unità fisiche eponime e modi di dire con OCCHIO.",
    ),
    makeBoard(
      "it",
      "advanced",
      2,
      41032,
      [
        {
          category: "Anagrammi di «VELA»",
          words: ["VELA", "LEVA", "VALE", "LAVE"],
        },
        {
          category: "Parole dopo «FUORI»",
          words: ["CAMPO", "GIOCO", "PORTA", "STRADA"],
        },
        {
          category: "Metalli comuni",
          words: ["STAGNO", "PIOMBO", "ZINCO", "NICHEL"],
        },
        {
          category: "Dopo «TESTA DI»",
          words: ["PONTE", "SERIE", "CHIODO", "AGLIO"],
        },
      ],
      "Quattro anagrammi esatti di VELA, composti con FUORI, metalli e locuzioni con TESTA DI.",
    ),
    makeBoard(
      "it",
      "advanced",
      3,
      41033,
      [
        {
          category: "Parole dopo «CONTRO»",
          words: ["LUCE", "SENSO", "CANTO", "FIGURA"],
        },
        {
          category: "Prefissi del Sistema Internazionale",
          words: ["CHILO", "MEGA", "GIGA", "TERA"],
        },
        {
          category: "Strumenti meteorologici",
          words: ["BAROMETRO", "IGROMETRO", "PLUVIOMETRO", "ANEMOMETRO"],
        },
        {
          category: "Parole con doppie vocali uguali",
          words: ["COOPERATIVA", "ZOOTECNIA", "LINEE", "VEEMENZA"],
        },
      ],
      "Composti con CONTRO, prefissi metrici SI, strumenti di misura e doppie vocali gemelle.",
    ),

    // ---- English (EN) ----
    makeBoard(
      "en",
      "base",
      1,
      42011,
      [
        {
          category: "Weather Phenomena",
          words: ["HAIL", "SLEET", "FROST", "SQUALL"],
        },
        {
          category: "Kitchen Utensils",
          words: ["LADLE", "WHISK", "SIEVE", "TONGS"],
        },
        {
          category: "Geometric Solids",
          words: ["PRISM", "SPHERE", "PYRAMID", "CYLINDER"],
        },
        {
          category: "Woven Fabrics",
          words: ["LINEN", "VELVET", "DENIM", "FLANNEL"],
        },
      ],
      "Four everyday groups: weather, kitchen tools, 3D geometry, and textiles.",
    ),
    makeBoard(
      "en",
      "base",
      2,
      42012,
      [
        {
          category: "Precious Gemstones",
          words: ["EMERALD", "SAPPHIRE", "RUBY", "OPAL"],
        },
        {
          category: "Mountain Landforms",
          words: ["RIDGE", "GORGE", "PLATEAU", "SADDLE"],
        },
        {
          category: "Woodworking Tools",
          words: ["CHISEL", "PLANE", "MALLET", "CLAMP"],
        },
        {
          category: "Pantry Spices",
          words: ["SAFFRON", "CARDAMOM", "CUMIN", "TURMERIC"],
        },
      ],
      "Gemstones, terrain features, carpentry tools (PLANE as wood plane), and spices.",
    ),
    makeBoard(
      "en",
      "base",
      3,
      42013,
      [
        {
          category: "Architectural Details",
          words: ["CORNICE", "PEDIMENT", "LINTEL", "PILASTER"],
        },
        {
          category: "Ocean Creatures",
          words: ["OCTOPUS", "MORAY", "NAUTILUS", "BARNACLE"],
        },
        {
          category: "Punctuation Marks",
          words: ["COMMA", "HYPHEN", "COLON", "BRACKET"],
        },
        {
          category: "Desk Stationery",
          words: ["STAPLER", "RULER", "ERASER", "BINDER"],
        },
      ],
      "Architecture, marine life, punctuation, and desk supplies.",
    ),
    makeBoard(
      "en",
      "intermediate",
      1,
      42021,
      [
        {
          category: "Typography Terms",
          words: ["SERIF", "KERNING", "LEADING", "LIGATURE"],
        },
        {
          category: "Watchmaking Parts",
          words: ["BEZEL", "CROWN", "MAINSPRING", "ESCAPEMENT"],
        },
        {
          category: "Camera Mechanics",
          words: ["APERTURE", "SHUTTER", "VIEWFINDER", "SENSOR"],
        },
        {
          category: "Stagecraft Terms",
          words: ["PROSCENIUM", "WINGS", "BACKDROP", "FOOTLIGHT"],
        },
      ],
      "Type design, horology, camera optics, and theater architecture.",
    ),
    makeBoard(
      "en",
      "intermediate",
      2,
      42022,
      [
        {
          category: "Bookbinding Parts",
          words: ["SPINE", "ENDPAPER", "FOLIO", "GUTTER"],
        },
        {
          category: "Banking & Bonds",
          words: ["COUPON", "YIELD", "ESCROW", "COLLATERAL"],
        },
        {
          category: "Tailoring Terms",
          words: ["THIMBLE", "BOBBIN", "GUSSET", "SELVAGE"],
        },
        {
          category: "Coffee Brewing",
          words: ["ROAST", "GRIND", "BLOOM", "CREMA"],
        },
      ],
      "Bookbinding (GUTTER as inner margin), finance, tailoring, and espresso brewing.",
    ),
    makeBoard(
      "en",
      "intermediate",
      3,
      42023,
      [
        {
          category: "Geological Formations",
          words: ["FAULT", "STRATUM", "BASALT", "CALDERA"],
        },
        {
          category: "Optics Phenomena",
          words: ["REFRACTION", "DIFFRACTION", "POLARIZATION", "DISPERSION"],
        },
        {
          category: "Artisan Breads",
          words: ["BRIOCHE", "CIABATTA", "FOCACCIA", "SOURDOUGH"],
        },
        {
          category: "Sports Venues",
          words: ["VELODROME", "PAVILION", "RINK", "DOJO"],
        },
      ],
      "Earth science, wave optics, baking, and specialized athletic arenas.",
    ),
    makeBoard(
      "en",
      "advanced",
      1,
      42031,
      [
        {
          category: "Words Before «LIGHT»",
          words: ["FLASH", "FLOOD", "LIME", "SPOT"],
        },
        {
          category: "SI Units Named After Scientists",
          words: ["WATT", "JOULE", "OHM", "PASCAL"],
        },
        {
          category: "Things With a «HEAD»",
          words: ["NAIL", "LETTUCE", "SHOWER", "DRUM"],
        },
        {
          category: "Words After «FIRE»",
          words: ["FLY", "PROOF", "SIDE", "WORKS"],
        },
      ],
      "Two compound word families (___LIGHT and FIRE___), SI eponym units, and objects with a head.",
    ),
    makeBoard(
      "en",
      "advanced",
      2,
      42032,
      [
        {
          category: "Words Before «STONE»",
          words: ["CORNER", "MILE", "KEY", "LIME"],
        },
        {
          category: "Words With a Silent «K»",
          words: ["KNACK", "KNEEL", "KNUCKLE", "KNOT"],
        },
        {
          category: "Words After «COLD»",
          words: ["BREW", "FRONT", "SHOULDER", "SNAP"],
        },
        {
          category: "Measuring Instruments",
          words: ["BAROMETER", "CALIPER", "SEXTANT", "AMMETER"],
        },
      ],
      "Compound phrases with STONE and COLD, silent-K vocabulary, and precision gauges.",
    ),
    makeBoard(
      "en",
      "advanced",
      3,
      42033,
      [
        {
          category: "Words Before «HOUSE»",
          words: ["LIGHT", "GREEN", "WARE", "POWER"],
        },
        {
          category: "Metric Prefixes",
          words: ["KILO", "MEGA", "GIGA", "TERA"],
        },
        {
          category: "Homophones of Numbers",
          words: ["WON", "TOO", "FORE", "ATE"],
        },
        {
          category: "Base Metals",
          words: ["TIN", "LEAD", "ZINC", "NICKEL"],
        },
      ],
      "___HOUSE compounds, metric SI prefixes, number homophones (1, 2, 4, 8), and base metals.",
    ),
  ];
