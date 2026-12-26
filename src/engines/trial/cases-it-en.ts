import type { TrialCase } from "./types.ts";

/**
 * Curated IT and EN cases for Midnight Interrogatorio.
 * Every true claim links to its verified open source; synthetic falsehoods
 * are restricted to evergreen trivia and revealed with explicit labels.
 */
export const TRIAL_CASES_IT: readonly TrialCase[] = [
  {
    id: "041",
    code: "CASO #041",
    title: "Archivio delle Stranezze",
    tagline: "Ombre tassate, guerra agli emù e polpi ibernati.",
    coverImage: "/art/trial-venice.jpg",
    locale: "it",
    rounds: [
      {
        id: "041-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-venice.jpg",
        domain: "VENEZIA · 1612",
        claim:
          "Nel 1612 Venezia tassò l'ombra dei banchi del mercato dopo le quattro.",
        answer: "fake",
        trapTag: "Tassa inventata",
        verdictLine:
          "Falso sintetico. Venezia tassava merci e botteghe, mai le ombre dei banchi.",
        basePoints: 200,
      },
      {
        id: "041-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-emu.jpg",
        domain: "AUSTRALIA · 1932",
        claim:
          "Nel 1932 l'esercito australiano schierò soldati e mitragliatrici contro gli emù. E perse.",
        answer: "real",
        trapTag: "Storia assurda",
        verdictLine:
          "Tutto vero. Operazione fallita in un mese con quasi diecimila proiettili sparati.",
        sourceTitle: "Wikipedia — Emu War",
        sourceUrl: "https://en.wikipedia.org/wiki/Emu_War",
        basePoints: 200,
      },
      {
        id: "041-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-cospaia.jpg",
        domain: "UMBRIA · 1441",
        claim:
          "Per un errore su due torrenti chiamati «Rio», Cospaia restò indipendente 385 anni.",
        answer: "real",
        trapTag: "Errore geografico",
        verdictLine:
          "Tutto vero. Niente esercito né prigioni fino al 1826, tra Stato Pontificio e Firenze.",
        sourceTitle: "Wikipedia — Repubblica di Cospaia",
        sourceUrl: "https://it.wikipedia.org/wiki/Repubblica_di_Cospaia",
        basePoints: 200,
      },
      {
        id: "041-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-fax.jpg",
        domain: "TELEGRAFO · 1865",
        headline: "Il pantelegrafo di Giovanni Caselli",
        memoCode: "MEMO 1865 / PARIGI–LIONE",
        trapTag: "Anacronismo tecnico",
        verdictLine:
          "Il pantelegrafo inviava ritratti e firme in inchiostro, mai dipinti a colori.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "Nel 1865 aprì la linea commerciale d'immagini Parigi–Lione.",
            isLie: false,
            note: "Confermato: il primo servizio telegrafico commerciale di fax della storia.",
            sourceTitle: "Wikipedia — Pantelegraph",
            sourceUrl: "https://en.wikipedia.org/wiki/Pantelegraph",
          },
          {
            id: "L2",
            text: "Trasmetteva dipinti a olio a colori attraverso cavi transatlantici.",
            isLie: true,
            note: "Falso sintetico: tracciava solo schizzi monocromatici su fogli di stagno.",
          },
          {
            id: "L3",
            text: "Lo scozzese Alexander Bain brevettò il primo fax già nel 1843.",
            isLie: false,
            note: "Confermato: oltre vent'anni prima della linea francese di Caselli.",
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
        domain: "BIOLOGIA ABISSALE",
        claim:
          "Alcuni polpi fermano tutti e tre i cuori per l'intero inverno attendendo correnti calde.",
        answer: "fake",
        trapTag: "Falso su fatto vero",
        verdictLine:
          "Falso sintetico. Il cuore principale rallenta mentre nuotano, mai un letargo invernale di tutti e tre.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "042",
    code: "CASO #042",
    title: "Tempo, Pietra e Veleno",
    tagline: "Mammut con le piramidi, dune accordate e Torre Eiffel.",
    coverImage: "/art/trial-mammoth.jpg",
    locale: "it",
    rounds: [
      {
        id: "042-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-mammoth.jpg",
        domain: "ARTICO · 2000 a.C.",
        claim:
          "Gli ultimi mammut lanosi erano vivi quando la Grande Piramide era già in piedi.",
        answer: "real",
        trapTag: "Cortocircuito storico",
        verdictLine:
          "Tutto vero. Su Wrangel resistettero fino a circa 4.000 anni fa.",
        sourceTitle: "Wikipedia — Wrangel Island",
        sourceUrl: "https://en.wikipedia.org/wiki/Wrangel_Island",
        basePoints: 200,
      },
      {
        id: "042-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-namib.jpg",
        domain: "DESERTO DEL NAMIB",
        claim:
          "Le dune del Namib emettono un La perfetto a 440 Hz esatti sotto i 10 °C.",
        answer: "fake",
        trapTag: "Precisione sospetta",
        verdictLine:
          "Falso sintetico. Le dune cantano con rombi bassi e irregolari, mai a 440 Hz precisi.",
        basePoints: 200,
      },
      {
        id: "042-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-lighthouse.jpg",
        domain: "ATLANTICO · FRANCIA",
        claim:
          "Al largo della Francia esiste un faro in mare con appartamento reale e cappella.",
        answer: "real",
        trapTag: "Realtà da romanzo",
        verdictLine:
          "Tutto vero. È il faro rinascimentale di Cordouan, nell'estuario della Gironda.",
        sourceTitle: "Wikipedia — Cordouan Lighthouse",
        sourceUrl: "https://en.wikipedia.org/wiki/Cordouan_Lighthouse",
        basePoints: 200,
      },
      {
        id: "042-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-eiffel.jpg",
        domain: "FISICA · PARIGI",
        headline: "La Torre Eiffel sotto il sole d'agosto",
        memoCode: "DOSSIER TERMICO / PARIGI",
        trapTag: "Mito virale",
        verdictLine:
          "La punta descrive una curva laterale di ~15 cm; l'altezza cresce solo di pochi millimetri.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "Il sole dilata la faccia esposta inclinando la torre dal lato opposto.",
            isLie: false,
            note: "Confermato: il ferro riscaldato si espande in modo asimmetrico.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L2",
            text: "In una giornata limpida la punta traccia un cerchio di circa 15 cm.",
            isLie: false,
            note: "Confermato: è proprio questa frase ufficiale a essere fraintesa online.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L3",
            text: "D'estate la torre diventa esattamente 15 cm più alta in verticale.",
            isLie: true,
            note: "Falso virale: l'aumento verticale reale si misura in pochi millimetri.",
          },
        ],
      },
      {
        id: "042-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-antikythera.jpg",
        domain: "ARCHEOLOGIA · 1962",
        claim:
          "A Ravenna emerse nel 1962 una lente bizantina in bronzo per calcolare la latitudine solare.",
        answer: "fake",
        trapTag: "Falso gemello",
        verdictLine:
          "Falso sintetico. È una copia inventata sulla scia del vero meccanismo di Anticitera.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "043",
    code: "CASO #043",
    title: "Effetti Collaterali",
    tagline: "Meduse immortali, fulmini infiniti e secchi rubati.",
    coverImage: "/art/trial-catatumbo.jpg",
    locale: "it",
    rounds: [
      {
        id: "043-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-jellyfish.jpg",
        domain: "BIOLOGIA MARINA",
        claim:
          "La medusa Turritopsis dohrnii può invertire il ciclo vitale tornando allo stadio giovanile.",
        answer: "real",
        trapTag: "Natura assurda",
        verdictLine:
          "Tutto vero. Riporta le cellule adulte allo stadio di polipo tramite transdifferenziazione.",
        sourceTitle: "Wikipedia — Turritopsis dohrnii",
        sourceUrl: "https://it.wikipedia.org/wiki/Turritopsis_dohrnii",
        basePoints: 200,
      },
      {
        id: "043-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-pisa.jpg",
        domain: "PISA · XII SECOLO",
        claim:
          "Due capimastri medievali colarono 16 tonnellate di piombo fuso sotto la Torre di Pisa.",
        answer: "fake",
        trapTag: "Anacronismo",
        verdictLine:
          "Falso sintetico. I contrappesi in piombo arrivarono solo nel consolidamento del Novecento.",
        basePoints: 200,
      },
      {
        id: "043-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-catatumbo.jpg",
        domain: "VENEZUELA · METEO",
        claim:
          "Sul lago Maracaibo cadono fulmini per 140–160 notti all'anno fino a nove ore di fila.",
        answer: "real",
        trapTag: "Record naturale",
        verdictLine:
          "Tutto vero. I fulmini del Catatumbo sono il record mondiale assoluto.",
        sourceTitle: "Wikipedia — Fulmini del Catatumbo",
        sourceUrl: "https://it.wikipedia.org/wiki/Fulmini_del_Catatumbo",
        basePoints: 200,
      },
      {
        id: "043-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-bucket.jpg",
        domain: "CRONACA · 1325",
        headline: "La Guerra della Secchia Rapita",
        memoCode: "ATTO 1325 / EMILIA",
        trapTag: "Clausola romanzata",
        verdictLine:
          "Modena non firmò mai la restituzione dopo cento anni: il secchio è ancora lì.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "La tregua obbligò Modena a rendere il secchio dopo esattamente un secolo.",
            isLie: true,
            note: "Falso sintetico: nessuna clausola secolare è mai esistita nei trattati.",
          },
          {
            id: "L2",
            text: "Bologna e Modena si scontrarono a Zappolino nel novembre 1325.",
            isLie: false,
            note: "Confermato: dentro il conflitto tra guelfi e ghibellini.",
            sourceTitle: "Wikipedia — Guerra della secchia rapita",
            sourceUrl:
              "https://it.wikipedia.org/wiki/Guerra_della_secchia_rapita",
          },
          {
            id: "L3",
            text: "I modenesi vinsero e portarono via un secchio da un pozzo bolognese.",
            isLie: false,
            note: "Confermato: l'originale è conservato nel Palazzo Comunale di Modena.",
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
        domain: "ARALDICA · 1389",
        claim:
          "Lo stemma civico storico di Bruges raffigura un cigno a due teste del 1389.",
        answer: "fake",
        trapTag: "Falso emblema",
        verdictLine:
          "Falso sintetico. Bruges è legata ai cigni reali sui canali, non a un cigno bicefalo.",
        basePoints: 350,
      },
    ],
  },
];

export const TRIAL_CASES_EN: readonly TrialCase[] = [
  {
    id: "041",
    code: "CASE #041",
    title: "The Oddity Archive",
    tagline: "Shadow taxes, emu warfare, and hibernating octopuses.",
    coverImage: "/art/trial-venice.jpg",
    locale: "en",
    rounds: [
      {
        id: "041-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-venice.jpg",
        domain: "VENICE · 1612",
        claim:
          "In 1612 Venice taxed shadows cast by market stalls after four o'clock.",
        answer: "fake",
        trapTag: "Fake tax law",
        verdictLine:
          "Synthetic fake. Venice taxed goods and docks, never afternoon stall shadows.",
        basePoints: 200,
      },
      {
        id: "041-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-emu.jpg",
        domain: "AUSTRALIA · 1932",
        claim:
          "Australia deployed soldiers with machine guns against wild emus in 1932. The emus won.",
        answer: "real",
        trapTag: "Absurd history",
        verdictLine:
          "Verified true. Nearly 10,000 rounds fired, minimal impact, campaign abandoned.",
        sourceTitle: "Wikipedia — Emu War",
        sourceUrl: "https://en.wikipedia.org/wiki/Emu_War",
        basePoints: 200,
      },
      {
        id: "041-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-cospaia.jpg",
        domain: "UMBRIA · 1441",
        claim:
          "A border blunder over two streams named 'Rio' left Cospaia independent for 385 years.",
        answer: "real",
        trapTag: "Map glitch",
        verdictLine:
          "Verified true. No army or prisons until 1826 between Florence and Rome.",
        sourceTitle: "Wikipedia — Republic of Cospaia",
        sourceUrl: "https://en.wikipedia.org/wiki/Republic_of_Cospaia",
        basePoints: 200,
      },
      {
        id: "041-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-fax.jpg",
        domain: "TELEGRAPH · 1865",
        headline: "Giovanni Caselli's Pantelegraph",
        memoCode: "MEMO 1865 / PARIS–LYON",
        trapTag: "Tech anachronism",
        verdictLine:
          "The pantelegraph sent ink sketches and signatures, never full-color oil paintings.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "In 1865 it ran commercial image transmissions between Paris and Lyon.",
            isLie: false,
            note: "Verified: the first commercial fax telegraph line in history.",
            sourceTitle: "Wikipedia — Pantelegraph",
            sourceUrl: "https://en.wikipedia.org/wiki/Pantelegraph",
          },
          {
            id: "L2",
            text: "It beamed full-color oil paintings across the Atlantic telegraph cable.",
            isLie: true,
            note: "Synthetic fake: it traced monochrome ink lines on tin sheets.",
          },
          {
            id: "L3",
            text: "Scottish inventor Alexander Bain patented an early electric fax in 1843.",
            isLie: false,
            note: "Verified: over two decades before Caselli's French service.",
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
        domain: "DEEP-SEA BIOLOGY",
        claim:
          "Some octopuses pause all three hearts for an entire winter waiting for warm currents.",
        answer: "fake",
        trapTag: "Twisted fact",
        verdictLine:
          "Synthetic fake. Their main heart slows while swimming, never a winter shutdown.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "042",
    code: "CASE #042",
    title: "Time, Stone & Poison",
    tagline: "Mammoths by the pyramids, tuned dunes, and Paris iron.",
    coverImage: "/art/trial-mammoth.jpg",
    locale: "en",
    rounds: [
      {
        id: "042-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-mammoth.jpg",
        domain: "ARCTIC · 2000 BC",
        claim:
          "The last woolly mammoths still lived when the Great Pyramid of Giza already stood.",
        answer: "real",
        trapTag: "Broken timeline",
        verdictLine:
          "Verified true. Isolated mammoths survived on Wrangel Island until c. 2000 BC.",
        sourceTitle: "Wikipedia — Wrangel Island",
        sourceUrl: "https://en.wikipedia.org/wiki/Wrangel_Island",
        basePoints: 200,
      },
      {
        id: "042-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-namib.jpg",
        domain: "NAMIB DESERT",
        claim:
          "Namib sand dunes hum a calibrated 440 Hz tone whenever air drops below 10 °C.",
        answer: "fake",
        trapTag: "Neat fake number",
        verdictLine:
          "Synthetic fake. Singing dunes drone low and irregularly, never at concert-A 440 Hz.",
        basePoints: 200,
      },
      {
        id: "042-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-lighthouse.jpg",
        domain: "ATLANTIC · FRANCE",
        claim:
          "Seven km off France sits a sea lighthouse housing a royal apartment and chapel.",
        answer: "real",
        trapTag: "Improbable architecture",
        verdictLine:
          "Verified true. The Renaissance Cordouan Lighthouse stands in the Gironde estuary.",
        sourceTitle: "Wikipedia — Cordouan Lighthouse",
        sourceUrl: "https://en.wikipedia.org/wiki/Cordouan_Lighthouse",
        basePoints: 200,
      },
      {
        id: "042-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-eiffel.jpg",
        domain: "PHYSICS · PARIS",
        headline: "The Eiffel Tower in summer heat",
        memoCode: "THERMAL FILE / PARIS",
        trapTag: "Viral myth",
        verdictLine:
          "The peak traces a ~15 cm circular lateral tilt; vertical growth is only millimeters.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "Sunlight expands the warm face, tilting the tower away from the sun.",
            isLie: false,
            note: "Verified: uneven solar heating bends the iron structure slightly.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L2",
            text: "On a clear day the top traces a roughly circular path 15 cm across.",
            isLie: false,
            note: "Verified: this exact official figure fuels the viral misreading.",
            sourceTitle: "Snopes — Eiffel Tower",
            sourceUrl:
              "https://www.snopes.com/fact-check/eiffel-tower-grows-summer-shrinks-winter/",
          },
          {
            id: "L3",
            text: "Every summer the tower stands exactly 15 cm taller straight up.",
            isLie: true,
            note: "Viral myth: actual vertical height shifts by only a few millimeters.",
          },
        ],
      },
      {
        id: "042-r5",
        number: 5,
        kind: "boss-wager",
        image: "/art/trial-antikythera.jpg",
        domain: "ARCHAEOLOGY · 1962",
        claim:
          "Near Ravenna in 1962 archaeologists dug up a Byzantine bronze solar-latitude lens.",
        answer: "fake",
        trapTag: "Twin decoy",
        verdictLine:
          "Synthetic fake. No 1962 Ravenna lens exists — it echoes the Antikythera mechanism.",
        basePoints: 350,
      },
    ],
  },
  {
    id: "043",
    code: "CASE #043",
    title: "Side Effects",
    tagline: "Immortal jellyfish, endless storms, and stolen buckets.",
    coverImage: "/art/trial-catatumbo.jpg",
    locale: "en",
    rounds: [
      {
        id: "043-r1",
        number: 1,
        kind: "swipe",
        image: "/art/trial-jellyfish.jpg",
        domain: "MARINE BIOLOGY",
        claim:
          "The jellyfish Turritopsis dohrnii can reverse adult cells back into a young polyp.",
        answer: "real",
        trapTag: "Wild biology",
        verdictLine:
          "Verified true. It resets its life cycle through cellular transdifferentiation.",
        sourceTitle: "Wikipedia — Turritopsis dohrnii",
        sourceUrl: "https://en.wikipedia.org/wiki/Turritopsis_dohrnii",
        basePoints: 200,
      },
      {
        id: "043-r2",
        number: 2,
        kind: "swipe",
        image: "/art/trial-pisa.jpg",
        domain: "PISA · 12TH CENTURY",
        claim:
          "Medieval masons poured 16 tons of molten lead under Pisa's Leaning Tower.",
        answer: "fake",
        trapTag: "Anachronism",
        verdictLine:
          "Synthetic fake. Lead counterweights were only used in the late 20th-century rescue.",
        basePoints: 200,
      },
      {
        id: "043-r3",
        number: 3,
        kind: "swipe",
        image: "/art/trial-catatumbo.jpg",
        domain: "VENEZUELA · WEATHER",
        claim:
          "Over Lake Maracaibo, lightning flashes 140 to 160 nights every year.",
        answer: "real",
        trapTag: "Earth record",
        verdictLine:
          "Verified true. Catatumbo storms make it Earth's densest lightning hotspot.",
        sourceTitle: "Wikipedia — Catatumbo lightning",
        sourceUrl: "https://en.wikipedia.org/wiki/Catatumbo_lightning",
        basePoints: 200,
      },
      {
        id: "043-r4",
        number: 4,
        kind: "inspect",
        image: "/art/trial-bucket.jpg",
        domain: "CHRONICLE · 1325",
        headline: "The War of the Bucket",
        memoCode: "ACT 1325 / EMILIA",
        trapTag: "Novelistic clause",
        verdictLine:
          "No 100-year return clause ever existed — Modena never gave the bucket back.",
        basePoints: 300,
        lines: [
          {
            id: "L1",
            text: "A truce forced Modena to return the bucket after exactly one century.",
            isLie: true,
            note: "Synthetic fake: medieval truces never included a neat 100-year return.",
          },
          {
            id: "L2",
            text: "Bologna and Modena fought at Zappolino in November 1325.",
            isLie: false,
            note: "Verified: part of the wider Guelph–Ghibelline rivalry.",
            sourceTitle: "Wikipedia — War of the Bucket",
            sourceUrl: "https://en.wikipedia.org/wiki/War_of_the_Bucket",
          },
          {
            id: "L3",
            text: "Modena won and carried home a wooden bucket from a Bolognese well.",
            isLie: false,
            note: "Verified: the original trophy bucket is still kept in Modena.",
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
        domain: "HERALDRY · 1389",
        claim:
          "Bruges' historic crest features a two-headed silver-crowned swan granted in 1389.",
        answer: "fake",
        trapTag: "Forged crest",
        verdictLine:
          "Synthetic fake. Bruges is known for real canal swans, never a two-headed crest.",
        basePoints: 350,
      },
    ],
  },
];
