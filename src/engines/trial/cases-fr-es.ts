import type { TrialCase } from "./types.ts";

/**
 * Native FR and ES editions mirroring the exact same case IDs, images,
 * answer keys, and verified open sources for cross-language duels.
 */
export const TRIAL_CASES_FR: readonly TrialCase[] = [
  {
    id: "041",
    code: "CAS #041",
    title: "Archive des Bizarreries",
    tagline: "Ombres taxées, guerre des émeus et pieuvres endormies.",
    coverImage: "/art/trial-venice.jpg",
    locale: "fr",
    rounds: [
      {
        id: "041-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-venice.jpg",
        domain: "VENISE · 1612",
        claim:
          "En 1612, Venise taxait l'ombre des étals du marché après seize heures.",
        answer: "fake",
        trapTag: "Impôt inventé",
        verdictLine:
          "Faux synthétique. Venise taxait les marchandises, jamais l'ombre des étals.",
        basePoints: 200,
      },
      {
        id: "041-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-emu.jpg",
        domain: "AUSTRALIE · 1932",
        claim:
          "En 1932, l'armée australienne a mitraillé des émeus sauvages. Les émeus ont gagné.",
        answer: "real",
        trapTag: "Histoire absurde",
        verdictLine:
          "Vérifié. Près de 10 000 cartouches tirées avant d'abandonner la campagne.",
        sourceTitle: "Wikipedia — Emu War",
        sourceUrl: "https://en.wikipedia.org/wiki/Emu_War",
        basePoints: 200,
      },
      {
        id: "041-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-cospaia.jpg",
        domain: "OMBRIE · 1441",
        claim:
          "Une erreur entre deux ruisseaux nommés « Rio » rendit Cospaia libre 385 ans.",
        answer: "real",
        trapTag: "Bug sur carte",
        verdictLine:
          "Vérifié. Ni armée ni prison jusqu'en 1826 entre Rome et Florence.",
        sourceTitle: "Wikipedia — Republic of Cospaia",
        sourceUrl: "https://en.wikipedia.org/wiki/Republic_of_Cospaia",
        basePoints: 200,
      },
      {
        id: "041-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-fax.jpg",
        domain: "TÉLÉGRAPHE · 1865",
        headline: "Le pantélégraphe de Giovanni Caselli",
        memoCode: "MÉMO 1865 / PARIS–LYON",
        trapTag: "Anachronisme",
        verdictLine:
          "Le pantélégraphe envoyait des croquis monochromes, jamais des tableaux en couleur.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "En 1865, la ligne commerciale d'images Paris–Lyon fut ouverte.",
            isLie: false,
            note: "Vérifié : le premier service commercial de fax au monde.",
            sourceTitle: "Wikipedia — Pantelegraph",
            sourceUrl: "https://en.wikipedia.org/wiki/Pantelegraph",
          },
          {
            id: "L2",
            text: "Il transmettait des toiles à l'huile en couleur par câble atlantique.",
            isLie: true,
            note: "Faux synthétique : uniquement des traits monochromes sur feuilles d'étain.",
          },
          {
            id: "L3",
            text: "L'Écossais Alexander Bain breveta un fax électrique dès 1843.",
            isLie: false,
            note: "Vérifié : vingt ans avant la ligne française de Caselli.",
            sourceTitle: "Wikipedia — Fax",
            sourceUrl: "https://en.wikipedia.org/wiki/Fax",
          },
        ],
      },
      {
        id: "041-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-octopus.jpg",
        domain: "BIOLOGIE MARINE",
        claim:
          "Des pieuvres stoppent leurs trois cœurs tout l'hiver en attendant des courants chauds.",
        answer: "fake",
        trapTag: "Fait tordu",
        verdictLine:
          "Faux synthétique. Leur cœur principal ralentit en nageant, sans arrêt hivernal.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "042",
    code: "CAS #042",
    title: "Temps, Pierre & Poison",
    tagline: "Mammouths et pyramides, dunes accordées et fer parisien.",
    coverImage: "/art/trial-mammoth.jpg",
    locale: "fr",
    rounds: [
      {
        id: "042-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-mammoth.jpg",
        domain: "ARCTIQUE · -2000",
        claim:
          "Les derniers mammouths vivaient encore quand la Grande Pyramide était déjà debout.",
        answer: "real",
        trapTag: "Chronologie folle",
        verdictLine:
          "Vérifié. Sur l'île Wrangel, ils ont survécu jusqu'à environ 2000 av. J.-C.",
        sourceTitle: "Wikipedia — Wrangel Island",
        sourceUrl: "https://en.wikipedia.org/wiki/Wrangel_Island",
        basePoints: 200,
      },
      {
        id: "042-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-namib.jpg",
        domain: "DÉSERT DU NAMIB",
        claim:
          "Les dunes du Namib émettent un la pur à 440 Hz exact sous 10 °C.",
        answer: "fake",
        trapTag: "Chiffre trop rond",
        verdictLine:
          "Faux synthétique. Les dunes chantent bas et irrégulièrement, jamais à 440 Hz.",
        basePoints: 200,
      },
      {
        id: "042-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-lighthouse.jpg",
        domain: "ATLANTIQUE · FRANCE",
        claim:
          "Un phare en mer français abrite un appartement royal et une chapelle.",
        answer: "real",
        trapTag: "Architecture folle",
        verdictLine:
          "Vérifié. Le phare de Cordouan se dresse dans l'estuaire de la Gironde.",
        sourceTitle: "Wikipedia — Cordouan Lighthouse",
        sourceUrl: "https://en.wikipedia.org/wiki/Cordouan_Lighthouse",
        basePoints: 200,
      },
      {
        id: "042-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-eiffel.jpg",
        domain: "PHYSIQUE · PARIS",
        headline: "La Tour Eiffel en plein été",
        memoCode: "DOSSIER THERMIQUE / PARIS",
        trapTag: "Mythe viral",
        verdictLine:
          "Le sommet décrit une boucle latérale de ~15 cm ; la hauteur bouge de quelques mm.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "Le soleil dilate la face exposée et incline légèrement la tour.",
            isLie: false,
            note: "Vérifié : la dilatation thermique du fer est asymétrique.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L2",
            text: "Par temps clair, le sommet trace un cercle d'environ 15 cm.",
            isLie: false,
            note: "Vérifié : cette phrase officielle crée le malentendu viral.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L3",
            text: "En été, la tour grandit exactement de 15 cm à la verticale.",
            isLie: true,
            note: "Mythe viral : la hausse verticale réelle se compte en millimètres.",
          },
        ],
      },
      {
        id: "042-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-antikythera.jpg",
        domain: "ARCHÉOLOGIE · 1962",
        claim:
          "Près de Ravenne en 1962, on exhuma une lentille byzantine pour lire la latitude.",
        answer: "fake",
        trapTag: "Faux jumeau",
        verdictLine:
          "Faux synthétique. Aucune lentille de 1962 : simple sosie d'Anticythère.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "043",
    code: "CAS #043",
    title: "Effets Secondaires",
    tagline: "Méduse immortelle, foudre sans fin et seau volé.",
    coverImage: "/art/trial-catatumbo.jpg",
    locale: "fr",
    rounds: [
      {
        id: "043-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-jellyfish.jpg",
        domain: "BIOLOGIE MARINE",
        claim:
          "La méduse Turritopsis dohrnii peut ramener ses cellules adultes au stade de polype.",
        answer: "real",
        trapTag: "Biologie folle",
        verdictLine:
          "Vérifié. Elle réinitialise son cycle via la transdifférenciation cellulaire.",
        sourceTitle: "Wikipedia — Turritopsis dohrnii",
        sourceUrl: "https://en.wikipedia.org/wiki/Turritopsis_dohrnii",
        basePoints: 200,
      },
      {
        id: "043-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-pisa.jpg",
        domain: "PISE · XIIe SIÈCLE",
        claim:
          "Des bâtisseurs médiévaux coulèrent 16 tonnes de plomb fondu sous la Tour de Pise.",
        answer: "fake",
        trapTag: "Anachronisme",
        verdictLine:
          "Faux synthétique. Les contrepoids en plomb datent du XXe siècle seulement.",
        basePoints: 200,
      },
      {
        id: "043-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-catatumbo.jpg",
        domain: "VENEZUELA · MÉTÉO",
        claim: "Sur le lac Maracaibo, la foudre frappe 140 à 160 nuits par an.",
        answer: "real",
        trapTag: "Record mondial",
        verdictLine:
          "Vérifié. Les éclairs du Catatumbo forment le record planétaire.",
        sourceTitle: "Wikipedia — Catatumbo lightning",
        sourceUrl: "https://en.wikipedia.org/wiki/Catatumbo_lightning",
        basePoints: 200,
      },
      {
        id: "043-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-bucket.jpg",
        domain: "CHRONIQUE · 1325",
        headline: "La Guerre du Seau",
        memoCode: "ACTE 1325 / ÉMILIE",
        trapTag: "Clause fictive",
        verdictLine:
          "Aucune clause de retour après 100 ans n'exista : Modène l'a gardé.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "La trêve obligea Modène à rendre le seau après exactement un siècle.",
            isLie: true,
            note: "Faux synthétique : aucun délai centenaire n'a jamais été signé.",
          },
          {
            id: "L2",
            text: "Bologne et Modène se battirent à Zappolino en novembre 1325.",
            isLie: false,
            note: "Vérifié : épisode du conflit guelfes–gibelins.",
            sourceTitle: "Wikipedia — War of the Bucket",
            sourceUrl: "https://en.wikipedia.org/wiki/War_of_the_Bucket",
          },
          {
            id: "L3",
            text: "Modène gagna et emporta un seau en bois pris à Bologne.",
            isLie: false,
            note: "Vérifié : le seau d'origine est toujours conservé à Modène.",
            sourceTitle: "Wikipedia — War of the Bucket",
            sourceUrl: "https://en.wikipedia.org/wiki/War_of_the_Bucket",
          },
        ],
      },
      {
        id: "043-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-swan.jpg",
        domain: "HÉRALDIQUE · 1389",
        claim:
          "Le blason historique de Bruges montre un cygne bicéphale accordé en 1389.",
        answer: "fake",
        trapTag: "Faux blason",
        verdictLine:
          "Faux synthétique. Bruges est célèbre pour ses cygnes réels, pas un cygne bicéphale.",
        basePoints: 350,
      },
    ],
  },
];

export const TRIAL_CASES_ES: readonly TrialCase[] = [
  {
    id: "041",
    code: "CASO #041",
    title: "Archivo de Rarezas",
    tagline: "Sombras gravadas, guerra a los emúes y pulpos dormidos.",
    coverImage: "/art/trial-venice.jpg",
    locale: "es",
    rounds: [
      {
        id: "041-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-venice.jpg",
        domain: "VENECIA · 1612",
        claim:
          "En 1612 Venecia gravó la sombra de los puestos del mercado tras las cuatro.",
        answer: "fake",
        trapTag: "Impuesto falso",
        verdictLine:
          "Falso sintético. Venecia gravaba mercancías, nunca la sombra de los puestos.",
        basePoints: 200,
      },
      {
        id: "041-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-emu.jpg",
        domain: "AUSTRALIA · 1932",
        claim:
          "En 1932 el ejército australiano desplegó ametralladoras contra emúes salvajes. Y perdió.",
        answer: "real",
        trapTag: "Historia absurda",
        verdictLine:
          "Verificado. Casi 10 000 balas disparadas antes de abortar la campaña.",
        sourceTitle: "Wikipedia — Emu War",
        sourceUrl: "https://en.wikipedia.org/wiki/Emu_War",
        basePoints: 200,
      },
      {
        id: "041-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-cospaia.jpg",
        domain: "UMBRÍA · 1441",
        claim:
          "Un error entre dos arroyos llamados «Rio» dejó a Cospaia libre 385 años.",
        answer: "real",
        trapTag: "Error cartográfico",
        verdictLine:
          "Verificado. Sin ejército ni cárceles hasta 1826 entre Florencia y Roma.",
        sourceTitle: "Wikipedia — Republic of Cospaia",
        sourceUrl: "https://en.wikipedia.org/wiki/Republic_of_Cospaia",
        basePoints: 200,
      },
      {
        id: "041-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-fax.jpg",
        domain: "TELÉGRAFO · 1865",
        headline: "El pantelégrafo de Giovanni Caselli",
        memoCode: "MEMO 1865 / PARÍS–LYON",
        trapTag: "Anacronismo",
        verdictLine:
          "El pantelégrafo enviaba trazos monocromos, nunca pinturas al óleo en color.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "En 1865 abrió la línea comercial de imágenes París–Lyon.",
            isLie: false,
            note: "Verificado: el primer servicio comercial de fax de la historia.",
            sourceTitle: "Wikipedia — Pantelegraph",
            sourceUrl: "https://en.wikipedia.org/wiki/Pantelegraph",
          },
          {
            id: "L2",
            text: "Transmitía pinturas al óleo a color por cable transatlántico.",
            isLie: true,
            note: "Falso sintético: solo dibujaba trazos monocromos en láminas de estaño.",
          },
          {
            id: "L3",
            text: "El escocés Alexander Bain patentó un fax eléctrico en 1843.",
            isLie: false,
            note: "Verificado: más de veinte años antes de la línea de Caselli.",
            sourceTitle: "Wikipedia — Fax",
            sourceUrl: "https://en.wikipedia.org/wiki/Fax",
          },
        ],
      },
      {
        id: "041-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-octopus.jpg",
        domain: "BIOLOGÍA ABISAL",
        claim:
          "Algunos pulpos paran sus tres corazones todo el invierno esperando corrientes cálidas.",
        answer: "fake",
        trapTag: "Dato retorcido",
        verdictLine:
          "Falso sintético. Su corazón principal frena al nadar, nunca todo el invierno.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "042",
    code: "CASO #042",
    title: "Tiempo, Piedra y Veneno",
    tagline: "Mamuts con pirámides, dunas afinadas y hierro de París.",
    coverImage: "/art/trial-mammoth.jpg",
    locale: "es",
    rounds: [
      {
        id: "042-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-mammoth.jpg",
        domain: "ÁRTICO · 2000 a.C.",
        claim:
          "Los últimos mamuts lanudos vivían cuando la Gran Pirámide ya estaba en pie.",
        answer: "real",
        trapTag: "Línea temporal",
        verdictLine:
          "Verificado. En la isla Wrangel sobrevivieron hasta cerca del 2000 a.C.",
        sourceTitle: "Wikipedia — Wrangel Island",
        sourceUrl: "https://en.wikipedia.org/wiki/Wrangel_Island",
        basePoints: 200,
      },
      {
        id: "042-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-namib.jpg",
        domain: "DESIERTO DEL NAMIB",
        claim:
          "Las dunas del Namib zumban un la perfecto de 440 Hz exactos bajo 10 °C.",
        answer: "fake",
        trapTag: "Cifra demasiado exacta",
        verdictLine:
          "Falso sintético. Las dunas cantan con tonos graves variables, nunca a 440 Hz.",
        basePoints: 200,
      },
      {
        id: "042-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-lighthouse.jpg",
        domain: "ATLÁNTICO · FRANCIA",
        claim:
          "Un faro en el mar francés aloja un apartamento real y una capilla.",
        answer: "real",
        trapTag: "Realidad irreal",
        verdictLine:
          "Verificado. El faro renacentista de Cordouan se alza frente a la Gironda.",
        sourceTitle: "Wikipedia — Cordouan Lighthouse",
        sourceUrl: "https://en.wikipedia.org/wiki/Cordouan_Lighthouse",
        basePoints: 200,
      },
      {
        id: "042-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-eiffel.jpg",
        domain: "FÍSICA · PARÍS",
        headline: "La Torre Eiffel bajo el sol de agosto",
        memoCode: "EXPEDIENTE TÉRMICO / PARÍS",
        trapTag: "Mito viral",
        verdictLine:
          "La punta dibuja un círculo lateral de ~15 cm; la altura cambia solo milímetros.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "El sol dilata la cara expuesta inclinando la torre al lado opuesto.",
            isLie: false,
            note: "Verificado: la expansión térmica del hierro es asimétrica.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L2",
            text: "En días claros la punta traza una curva de unos 15 cm.",
            isLie: false,
            note: "Verificado: esa frase oficial alimentó la confusión viral.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L3",
            text: "En verano la torre crece exactamente 15 cm en vertical.",
            isLie: true,
            note: "Mito viral: el aumento vertical real es apenas de unos milímetros.",
          },
        ],
      },
      {
        id: "042-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-antikythera.jpg",
        domain: "ARQUEOLOGÍA · 1962",
        claim:
          "Cerca de Rávena en 1962 hallaron una lente bizantina para medir la latitud solar.",
        answer: "fake",
        trapTag: "Falso gemelo",
        verdictLine:
          "Falso sintético. No existe tal hallazgo: copia el prestigio de Anticitera.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "043",
    code: "CASO #043",
    title: "Efectos Secundarios",
    tagline: "Medusa inmortal, rayos eternos y cubos robados.",
    coverImage: "/art/trial-catatumbo.jpg",
    locale: "es",
    rounds: [
      {
        id: "043-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-jellyfish.jpg",
        domain: "BIOLOGÍA MARINA",
        claim:
          "La medusa Turritopsis dohrnii puede revertir sus células adultas a pólipo joven.",
        answer: "real",
        trapTag: "Biología extrema",
        verdictLine:
          "Verificado. Reinicia su ciclo vital mediante transdiferenciación celular.",
        sourceTitle: "Wikipedia — Turritopsis dohrnii",
        sourceUrl: "https://en.wikipedia.org/wiki/Turritopsis_dohrnii",
        basePoints: 200,
      },
      {
        id: "043-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-pisa.jpg",
        domain: "PISA · SIGLO XII",
        claim:
          "Maestros medievales vertieron 16 toneladas de plomo fundido bajo la Torre de Pisa.",
        answer: "fake",
        trapTag: "Anacronismo",
        verdictLine:
          "Falso sintético. Los contrapesos de plomo llegaron recién en el siglo XX.",
        basePoints: 200,
      },
      {
        id: "043-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-catatumbo.jpg",
        domain: "VENEZUELA · CLIMA",
        claim:
          "Sobre el lago Maracaibo caen rayos entre 140 y 160 noches al año.",
        answer: "real",
        trapTag: "Récord natural",
        verdictLine:
          "Verificado. El relámpago del Catatumbo lidera todo el planeta.",
        sourceTitle: "Wikipedia — Catatumbo lightning",
        sourceUrl: "https://en.wikipedia.org/wiki/Catatumbo_lightning",
        basePoints: 200,
      },
      {
        id: "043-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-bucket.jpg",
        domain: "CRÓNICA · 1325",
        headline: "La Guerra del Cubo",
        memoCode: "ACTA 1325 / EMILIA",
        trapTag: "Cláusula inventada",
        verdictLine:
          "Nunca existió una devolución a los 100 años: Módena conservó el cubo.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "La tregua obligó a devolver el cubo tras exactamente un siglo.",
            isLie: true,
            note: "Falso sintético: jamás hubo cláusula centenaria en los acuerdos.",
          },
          {
            id: "L2",
            text: "Bolonia y Módena chocaron en Zappolino en noviembre de 1325.",
            isLie: false,
            note: "Verificado: parte de la rivalidad güelfos–gibelinos.",
            sourceTitle: "Wikipedia — War of the Bucket",
            sourceUrl: "https://en.wikipedia.org/wiki/War_of_the_Bucket",
          },
          {
            id: "L3",
            text: "Módena venció y se llevó un cubo de madera de un pozo boloñés.",
            isLie: false,
            note: "Verificado: el trofeo original sigue expuesto en Módena.",
            sourceTitle: "Wikipedia — War of the Bucket",
            sourceUrl: "https://en.wikipedia.org/wiki/War_of_the_Bucket",
          },
        ],
      },
      {
        id: "043-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-swan.jpg",
        domain: "HERÁLDICA · 1389",
        claim:
          "El escudo histórico de Brujas luce un cisne bicéfalo otorgado en 1389.",
        answer: "fake",
        trapTag: "Emblema falso",
        verdictLine:
          "Falso sintético. Brujas es célebre por cisnes reales, no bicéfalos.",
        basePoints: 350,
      },
    ],
  },
];
