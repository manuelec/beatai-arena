import {
  buildPracticePuzzleId,
  type PracticeReasoningDefinition,
} from "./types.ts";

export const PRACTICE_REASONING_IT: readonly PracticeReasoningDefinition[] = [
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "it",
      "intermediate",
      1,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "it",
    variant: 1,
    title: "Le due pompe del serbatoio idrico",
    scenario:
      "Un serbatoio da 12.000 litri viene riempito dalla pompa Alfa in 3 ore e dalla pompa Beta in 6 ore. Se entrambe lavorano insieme dall'inizio, quanto tempo impiegano a riempirlo?",
    steps: [
      {
        index: 1,
        text: "La pompa Alfa eroga 12.000 / 3 = 4.000 litri all'ora.",
      },
      {
        index: 2,
        text: "La pompa Beta eroga 12.000 / 6 = 2.000 litri all'ora.",
      },
      {
        index: 3,
        text: "Lavorando insieme in parallelo, il tempo richiesto è la media dei due tempi individuali: (3 + 6) / 2 = 4,5 ore.",
      },
      {
        index: 4,
        text: "Pertanto le due pompe riempiono il serbatoio in 4 ore e 30 minuti.",
      },
    ],
    aiConclusion: "Il serbatoio si riempie in 4,5 ore.",
    trapChoices: [
      "Ha calcolato la media dei tempi individuali invece di sommare le portate orarie delle due pompe.",
      "Ha diviso la capacità totale del serbatoio per un numero di ore errato nella portata di Beta.",
      "Ha ignorato che la pompa Alfa potrebbe rallentare quando il livello dell'acqua supera la metà.",
      "Ha convertito 4,5 ore in 4 ore e 30 minuti usando un fattore sessagesimale sbagliato.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Ha calcolato la media dei tempi individuali invece di sommare le portate orarie delle due pompe.",
    insight:
      "In parallelo si sommano le portate (4.000 + 2.000 = 6.000 L/h), quindi il serbatoio si riempie in 12.000 / 6.000 = 2 ore — meno della pompa più veloce da sola.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "it",
      "intermediate",
      2,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "it",
    variant: 2,
    title: "Taglio della trave d'acciaio",
    scenario:
      "Un'officina deve suddividere una trave d'acciaio lunga 12 metri in 6 segmenti identici da 2 metri. Ogni taglio al plasma richiede esattamente 4 minuti e si taglia una sezione alla volta. Qual è il tempo totale di taglio?",
    steps: [
      {
        index: 1,
        text: "Una trave da 12 metri divisa in segmenti da 2 metri produce 12 / 2 = 6 pezzi uguali.",
      },
      {
        index: 2,
        text: "Per ottenere 6 pezzi separati occorre eseguire 6 tagli distinti lungo la trave.",
      },
      {
        index: 3,
        text: "Con 4 minuti a operazione, il tempo complessivo è 6 × 4 = 24 minuti.",
      },
      {
        index: 4,
        text: "L'operatore completerà quindi l'intero lavoro di taglio in 24 minuti.",
      },
    ],
    aiConclusion: "Servono 24 minuti di taglio.",
    trapChoices: [
      "Ha contato il numero di pezzi finali invece del numero di tagli necessari per separarli.",
      "Ha diviso la lunghezza della trave per 2 metri ottenendo un numero errato di segmenti.",
      "Ha moltiplicato il tempo del singolo taglio per la lunghezza del segmento anziché per i tagli.",
      "Ha trascurato il tempo di raffreddamento della torcia tra due tagli consecutivi.",
    ],
    flawedStepIndex: 2,
    correctTrapChoice:
      "Ha contato il numero di pezzi finali invece del numero di tagli necessari per separarli.",
    insight:
      "Per dividere una barra in 6 pezzi servono solo 5 tagli (errore del paletto): 5 × 4 = 20 minuti, non 24.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "it",
      "intermediate",
      3,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "it",
    variant: 3,
    title: "Raddoppio del pannello fotovoltaico",
    scenario:
      "Un pannello fotovoltaico quadrato con lato di 2 metri genera 800 W nelle ore di picco. Un nuovo modello quadrato con la stessa efficienza per metro quadrato ha lato doppio (4 metri). Quanta potenza genera?",
    steps: [
      {
        index: 1,
        text: "Il pannello originale ha lato 2 metri e produce 800 W a parità di irraggiamento.",
      },
      {
        index: 2,
        text: "Il nuovo pannello ha lato 4 metri, esattamente il doppio della dimensione lineare iniziale.",
      },
      {
        index: 3,
        text: "Raddoppiando la lunghezza del lato di un quadrato, la sua superficie raddoppia e la potenza diventa 800 × 2 = 1.600 W.",
      },
      {
        index: 4,
        text: "Il nuovo pannello genera dunque 1.600 W in condizioni identiche.",
      },
    ],
    aiConclusion: "Il nuovo pannello produce 1.600 W.",
    trapChoices: [
      "Ha scalato la superficie linearmente col lato invece che con il quadrato del fattore di scala.",
      "Ha assunto che l'efficienza per metro quadrato resti costante al variare della taglia.",
      "Ha scambiato il perimetro del quadrato originale con la lunghezza del nuovo lato.",
      "Ha calcolato 800 × 2 in modo aritmeticamente errato nel risultato finale.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Ha scalato la superficie linearmente col lato invece che con il quadrato del fattore di scala.",
    insight:
      "Passando da 2×2 = 4 m² a 4×4 = 16 m² l'area quadruplica (2² = 4), portando la potenza a 800 × 4 = 3.200 W.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "it", "advanced", 1),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "it",
    variant: 1,
    title: "Allarme raro sulla flotta di sensori",
    scenario:
      "Su 10.000 sensori industriali, esattamente l'1% (100 unità) ha un difetto critico. Un diagnostico rileva il 99% dei sensori difettosi ma genera un falso allarme sul 5% dei sensori sani. Se un sensore fa scattare l'allarme, qual è la probabilità che sia davvero difettoso?",
    steps: [
      {
        index: 1,
        text: "Su 10.000 sensori, 100 sono difettosi e 9.900 sono perfettamente funzionanti.",
      },
      {
        index: 2,
        text: "Il diagnostico intercetta il 99% dei 100 difettosi, producendo 99 veri positivi.",
      },
      {
        index: 3,
        text: "Sui 9.900 sensori sani, il 5% di falsi allarmi genera 495 falsi positivi.",
      },
      {
        index: 4,
        text: "Poiché il tasso di falsi allarmi è solo del 5%, un sensore segnalato ha probabilità 100% − 5% = 95% di essere difettoso.",
      },
      {
        index: 5,
        text: "Conviene quindi sostituire subito ogni unità segnalata con una confidenza del 95%.",
      },
    ],
    aiConclusion: "La probabilità di difetto reale dato l'allarme è del 95%.",
    trapChoices: [
      "Ha confuso il complemento del tasso di falsi positivi con la probabilità a posteriori, trascurando la rarità del difetto.",
      "Ha calcolato in modo errato il 5% di 9.900 sensori sani ottenendo troppi falsi positivi.",
      "Ha sommato i 99 veri positivi ai 100 sensori difettosi invece di sottrarli dal campione.",
      "Ha applicato una sensibilità del 99% ai sensori sani anziché a quelli difettosi.",
    ],
    flawedStepIndex: 4,
    correctTrapChoice:
      "Ha confuso il complemento del tasso di falsi positivi con la probabilità a posteriori, trascurando la rarità del difetto.",
    insight:
      "Gli allarmi totali sono 99 + 495 = 594; i veri difetti tra gli allarmi sono solo 99 / 594 ≈ 16,7%, non 95% (trascuratezza del tasso base).",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "it", "advanced", 2),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "it",
    variant: 2,
    title: "Accelerazione della pipeline di compilazione",
    scenario:
      "Una build completa impiega 100 secondi: 60 secondi sono spesi nella fase di ottimizzazione parallelizzabile e 40 secondi in una fase seriale fissa. Sostituendo l'ottimizzatore con uno 4 volte più veloce, quanto dura la nuova build?",
    steps: [
      {
        index: 1,
        text: "La durata iniziale di 100 secondi si divide in 60 secondi ottimizzabili (60%) e 40 secondi seriali (40%).",
      },
      {
        index: 2,
        text: "Il nuovo ottimizzatore accelera di un fattore 4× la porzione su cui agisce.",
      },
      {
        index: 3,
        text: "Un'accelerazione 4× sul componente principale riduce l'intero tempo di build a 100 / 4 = 25 secondi.",
      },
      {
        index: 4,
        text: "Il guadagno complessivo risulta quindi pari a 75 secondi risparmiati per ogni esecuzione.",
      },
      {
        index: 5,
        text: "Di conseguenza la build scende a 25 secondi totali.",
      },
    ],
    aiConclusion: "La nuova build impiega 25 secondi.",
    trapChoices: [
      "Ha applicato il fattore 4× all'intera durata della build invece che alla sola quota ottimizzabile.",
      "Ha invertito le percentuali tra la fase seriale e la fase parallelizzabile della build.",
      "Ha sottratto 4 secondi anziché dividere per 4 nella stima del risparmio complessivo.",
      "Ha omesso il tempo di avvio del compilatore prima dell'inizio dei 100 secondi misurati.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Ha applicato il fattore 4× all'intera durata della build invece che alla sola quota ottimizzabile.",
    insight:
      "Per la legge di Amdahl i 40 s seriali restano intatti: 40 + (60 / 4) = 55 secondi, non 25.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "it", "advanced", 3),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "it",
    variant: 3,
    title: "Essiccazione del lotto di mirtilli",
    scenario:
      "Un lotto da 100 kg di frutti freschi è composto per il 99% da acqua e per l'1% da materia secca. Dopo l'essiccazione parziale in forno, il contenuto d'acqua scende al 98% mentre la materia secca non evapora. Quanto pesa il lotto finale?",
    steps: [
      {
        index: 1,
        text: "All'inizio il lotto pesa 100 kg, suddivisi in 99 kg di acqua e 1 kg di materia secca.",
      },
      {
        index: 2,
        text: "Durante l'essiccazione evapora soltanto l'acqua, quindi la materia secca rimane esattamente 1 kg.",
      },
      {
        index: 3,
        text: "Poiché la percentuale d'acqua scende dal 99% al 98%, si è perso l'1% del peso iniziale, pari a 1 kg d'acqua.",
      },
      {
        index: 4,
        text: "Sottraendo 1 kg d'acqua dai 100 kg originari restano 99 kg di prodotto.",
      },
      {
        index: 5,
        text: "Il lotto essiccato pesa quindi 99 kg complessivi.",
      },
    ],
    aiConclusion: "Dopo l'essiccazione il lotto pesa 99 kg.",
    trapChoices: [
      "Ha trattato il calo di 1 punto percentuale come l'1% del peso iniziale invece di ricalcolare il totale dalla materia secca costante.",
      "Ha stimato 99 kg di acqua iniziale invece di dividere il peso totale in parti uguali.",
      "Ha assunto che parte della materia secca evapori insieme all'acqua nel forno.",
      "Ha sottratto 1 kg da 100 kg in modo aritmeticamente incorretto nella conclusione.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Ha trattato il calo di 1 punto percentuale come l'1% del peso iniziale invece di ricalcolare il totale dalla materia secca costante.",
    insight:
      "Con il 98% di acqua, il 2% del nuovo peso è costituito da 1 kg di materia secca: 1 / 0,02 = 50 kg (metà del peso iniziale).",
  },
];
