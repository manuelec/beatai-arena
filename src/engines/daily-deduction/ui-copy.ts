import type { DailyLocale, DailyMode, NodeIdentity } from "./types.ts";

export type DailyUiCopy = {
  readonly title: string;
  readonly eyebrow: string;
  readonly prototypeBadge: string;
  readonly practiceBadge: string;
  readonly backArena: string;
  readonly footerGuideLink: string;
  readonly footerScheduleNote: string;
  readonly modes: Readonly<Record<DailyMode, string>>;
  readonly modeSubtitles: Readonly<Record<DailyMode, string>>;
  readonly bluffWarning: string;
  readonly guideEyebrow: string;
  readonly guideDismiss: string;
  readonly guideOneLiner: string;
  readonly practiceDrawerTitle: string;
  readonly practiceDrawerHint: string;
  readonly statsResolved: string;
  readonly statsLives: string;
  readonly statsMistakes: string;
  readonly statsClock: string;
  readonly hintBtnLabel: string;
  readonly hintBtnTitle: string;
  readonly autoConcludedBadge: string;
  readonly lensExhaustedNote: string;
  readonly lensHintHelper: string;
  readonly lensMultiHintHelper: string;
  readonly agentBadge: string;
  readonly moleBadge: string;
  readonly exposedBadge: string;
  readonly truthChip: string;
  readonly liesChip: string;
  readonly lensIdleHint: string;
  readonly lensFirstMoveCallout: string;
  readonly lensScopeNodes: string;
  readonly markClueDone: string;
  readonly unmarkClueDone: string;
  readonly dockClassifyLabel: string;
  readonly dockIdlePrompt: string;
  readonly btnAgent: string;
  readonly btnMole: string;
  readonly noteLabel: string;
  readonly noteMaybeAgent: string;
  readonly noteMaybeMole: string;
  readonly noteUnsure: string;
  readonly noteClear: string;
  readonly feedbackInsufficient: string;
  readonly feedbackMistake: string;
  readonly feedbackRevealed: string;
  readonly rulesOpen: string;
  readonly rulesClose: string;
  readonly rulesSummary: string;
  readonly tutorialCards: readonly {
    readonly step: string;
    readonly title: string;
    readonly body: string;
  }[];
  readonly dayPrev: string;
  readonly dayToday: string;
  readonly dayNext: string;
  readonly dayRandom: string;
  readonly resetBoard: string;
  readonly verdictBadgeWon: string;
  readonly verdictBadgeLost: string;
  readonly winEyebrow: string;
  readonly winTitlePerfect: string;
  readonly winTitleSolved: string;
  readonly winSub: string;
  readonly gradeLives3Perfect: string;
  readonly gradeLives3Assisted: string;
  readonly gradeLives2: string;
  readonly gradeLives1: string;
  readonly summaryTimeLabel: string;
  readonly summaryCoversLabel: string;
  readonly summarySuspectsLabel: string;
  readonly summaryHintsLabel: string;
  readonly lostEyebrow: string;
  readonly lostTitle: string;
  readonly lostSub: string;
  readonly retryDossierCta: string;
  readonly shareCardCta: string;
  readonly shareCta: string;
  readonly shareCopied: string;
  readonly shareLegend: string;
  readonly playNextSeed: string;
  readonly tryBluffMode: string;
  readonly identityWord: Readonly<Record<NodeIdentity, string>>;
};

export const DAILY_UI_COPY: Readonly<Record<DailyLocale, DailyUiCopy>> = {
  it: {
    title: "La Talpa",
    eyebrow: "DOSSIER QUOTIDIANO",
    prototypeBadge: "DOSSIER UFFICIALE",
    practiceBadge: "MODALITÀ PRATICA",
    backArena: "← Sfide",
    footerGuideLink: "Guida",
    footerScheduleNote: "Lun–Ven 3×4 · Sab 4×4 · Dom Doppio Gioco",
    modes: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Rete 4×4",
      bluff: "Doppio Gioco",
    },
    modeSubtitles: {
      standard: "12 sospettati · Ogni pista dice il vero",
      "weekend-4x4": "16 sospettati · Rete estesa, piste tutte vere",
      bluff: "12 sospettati · Gli Agenti dicono il VERO, le Talpe MENTONO",
    },
    bluffWarning:
      "DOPPIO GIOCO: gli Agenti dicono sempre il VERO · le Talpe MENTONO sempre",
    guideEyebrow: "GUIDA RAPIDA · PRIMA MOSSA",
    guideDismiss: "Nascondi guida",
    guideOneLiner:
      "Prima mossa: leggi la pista attiva qui sotto, poi tocca {target} (bordo blu) per identificarlo.",
    practiceDrawerTitle: "Allenamento & Altri Dossier",
    practiceDrawerHint:
      "Esplora l'archivio o mettiti alla prova sulle altre varianti.",
    statsResolved: "Sospetti",
    statsLives: "Vite",
    statsMistakes: "Errori",
    statsClock: "Tempo",
    hintBtnLabel: "💡 Indizio",
    hintBtnTitle: "Illumina quale pista leggere ora, senza svelare la risposta",
    autoConcludedBadge: "✓ Conclusa",
    lensExhaustedNote:
      "Questa pista ha già esaurito tutti i suoi indizi: guarda le altre carte accese.",
    lensHintHelper:
      "💡 Guarda la pista di {name} e le caselle blu: da qui puoi dedurre la prossima mossa!",
    lensMultiHintHelper:
      "💡 Incrocia le piste di {names}: insieme sbloccano la prossima mossa!",
    agentBadge: "AGENTE",
    moleBadge: "TALPA",
    exposedBadge: "NON SCOPERTA",
    truthChip: "VERO",
    liesChip: "MENTE",
    lensIdleHint:
      "Tocca un sospettato già identificato per illuminare chi è coinvolto nella sua pista.",
    lensFirstMoveCallout:
      "Tocca un sospettato illuminato in blu qui sotto per fare la prima mossa",
    lensScopeNodes: "Sospettati coinvolti",
    markClueDone: "Archivia",
    unmarkClueDone: "↺ Riapri",
    dockClassifyLabel: "Identifica",
    dockIdlePrompt:
      "Tocca un sospettato in ombra per decidere: Agente leale o Talpa infiltrata?",
    btnAgent: "È un Agente",
    btnMole: "È una Talpa",
    noteLabel: "Nota:",
    noteMaybeAgent: "~Agente",
    noteMaybeMole: "~Talpa",
    noteUnsure: "Dubbio",
    noteClear: "Pulisci",
    feedbackInsufficient:
      "Accusa azzardata su {name}: non avevi ancora prove certe! Perdi 1 copertura (coperture rimaste: {lives}/3).",
    feedbackMistake:
      "Errore su {name}! Perdi 1 copertura (coperture rimaste: {lives}/3).",
    feedbackRevealed: "{name} identificato: {identity}! Nuova pista aperta.",
    rulesOpen: "Regole ▾",
    rulesClose: "Nascondi ▴",
    rulesSummary: "Come funziona l'indagine in 15 secondi (zero fortuna)",
    tutorialCards: [
      {
        step: "01",
        title: "Agenti (Verde) vs Talpe (Rosso)",
        body: "Ogni dossier nasconde Agenti leali e Talpe infiltrate. Ogni sospettato smascherato svela una nuova pista per proseguire l'indagine.",
      },
      {
        step: "02",
        title: "Tocca una pista per illuminare i bersagli",
        body: "Toccando una scheda aperta si accendono in blu i sospettati coinvolti (i vicini includono le diagonali). Le piste esaurite si segnano da sole come «✓ Conclusa».",
      },
      {
        step: "03",
        title: "3 Coperture (♥♥♥) · Vietato tirare a caso",
        body: "Sia una deduzione sbagliata sia un'accusa azzardata senza prove al 100% costano 1 copertura (-1 ♥). Se ti blocchi usa «💡 Indizio» invece di tirare a caso: al 3° errore il punto va all'IA.",
      },
      {
        step: "04",
        title: "Modalità «Doppio Gioco»",
        body: "Nel Doppio Gioco, gli Agenti (verdi) dicono sempre la verità, mentre le Talpe (rosse) mentono sempre: ribalta ciò che affermano!",
      },
    ],
    dayPrev: "◀ Giorno prec.",
    dayToday: "Torna a Oggi",
    dayNext: "Giorno succ. ▶",
    dayRandom: "Altro caso",
    resetBoard: "Ricomincia",
    verdictBadgeWon: "🏆 DOSSIER RISOLTO · PUNTO AGLI UMANI",
    verdictBadgeLost: "🤖 COPERTURA SALTATA · PUNTO ALL'IA",
    winEyebrow: "RETE SMASCHERATA",
    winTitlePerfect: "Indagine impeccabile. Copertura intatta.",
    winTitleSolved: "Dossier risolto. Tutte le Talpe smascherate.",
    winSub: "Hai risolto il dossier in {time} ({mistakes}).",
    gradeLives3Perfect: "Indagine impeccabile · Copertura intatta",
    gradeLives3Assisted: "Dossier risolto · Copertura intatta",
    gradeLives2: "Dossier risolto · Ottima tenuta",
    gradeLives1: "Rete smascherata sul filo",
    summaryTimeLabel: "Tempo",
    summaryCoversLabel: "Coperture salve",
    summarySuspectsLabel: "Sospettati",
    summaryHintsLabel: "Aiuti usati",
    lostEyebrow: "COPERTURA SALTATA · PUNTO ALL'IA",
    lostTitle: "Le Talpe hanno protetto la rete.",
    lostSub:
      "Hai esaurito le 3 coperture dopo {solved}/{total} sospettati. Qui sopra vedi dove si nascondevano le Talpe.",
    retryDossierCta: "Riprova questo dossier",
    shareCardCta: "Condividi scheda",
    shareCta: "Copia testo",
    shareCopied: "✓ Testo copiato",
    shareLegend:
      "🟦 contatto iniziale · 🟩 al 1° colpo · 🟨 dopo errore · 🟥 non scoperto",
    playNextSeed: "Dossier precedente →",
    tryBluffMode: "Prova Doppio Gioco →",
    identityWord: {
      agent: "Agente",
      mole: "Talpa",
    },
  },
  en: {
    title: "The Mole",
    eyebrow: "DAILY DOSSIER",
    prototypeBadge: "OFFICIAL DOSSIER",
    practiceBadge: "PRACTICE MODE",
    backArena: "← Games",
    footerGuideLink: "Guide",
    footerScheduleNote: "Mon–Fri 3×4 · Sat 4×4 · Sun Double Agents",
    modes: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Wide Net 4×4",
      bluff: "Double Agents",
    },
    modeSubtitles: {
      standard: "12 suspects · Every informant tells the truth",
      "weekend-4x4": "16 suspects · Wide net, every clue is true",
      bluff: "12 suspects · Agents tell the TRUTH, Moles ALWAYS LIE",
    },
    bluffWarning:
      "DOUBLE AGENTS: Loyal Agents tell the TRUTH · Moles ALWAYS LIE",
    guideEyebrow: "QUICK START · MOVE 1",
    guideDismiss: "Close guide",
    guideOneLiner:
      "First move: read the active clue below, then tap {target} (blue border) to identify them.",
    practiceDrawerTitle: "Practice & Archive",
    practiceDrawerHint:
      "Explore the archive or test yourself on the other formats.",
    statsResolved: "Suspects",
    statsLives: "Lives",
    statsMistakes: "Mistakes",
    statsClock: "Time",
    hintBtnLabel: "💡 Hint",
    hintBtnTitle:
      "Spotlight which lead to read next, without revealing the answer",
    autoConcludedBadge: "✓ Done",
    lensExhaustedNote:
      "This lead has already yielded all its clues: check the other active cards.",
    lensHintHelper:
      "💡 Check {name}'s lead and the blue cards: you can deduce the next move from here!",
    lensMultiHintHelper:
      "💡 Cross-check the leads of {names}: together they unlock the next move!",
    agentBadge: "AGENT",
    moleBadge: "MOLE",
    exposedBadge: "MISSED",
    truthChip: "TRUE",
    liesChip: "LIES",
    lensIdleHint:
      "Tap any identified suspect to spotlight everyone mentioned in their clue.",
    lensFirstMoveCallout:
      "Tap a blue-highlighted suspect below to make your first move",
    lensScopeNodes: "Involved suspects",
    markClueDone: "Mark read",
    unmarkClueDone: "↺ Reopen",
    dockClassifyLabel: "Identify",
    dockIdlePrompt:
      "Tap any shadowed suspect to decide: Loyal Agent or infiltrated Mole?",
    btnAgent: "Loyal Agent",
    btnMole: "It's a Mole",
    noteLabel: "Note:",
    noteMaybeAgent: "~Agent",
    noteMaybeMole: "~Mole",
    noteUnsure: "Unsure",
    noteClear: "Clear",
    feedbackInsufficient:
      "Unproven call on {name}: you didn't have hard proof yet! You lose 1 cover (covers left: {lives}/3).",
    feedbackMistake:
      "Wrong call on {name}! You lose 1 cover (covers left: {lives}/3).",
    feedbackRevealed: "{name} confirmed: {identity}! New lead unlocked.",
    rulesOpen: "Rules ▾",
    rulesClose: "Close ▴",
    rulesSummary: "How the investigation works in 15 seconds (zero luck)",
    tutorialCards: [
      {
        step: "01",
        title: "Agents (Green) vs Moles (Red)",
        body: "Every dossier hides loyal Agents and infiltrated Moles. Unmasking a suspect reveals their intelligence lead to crack the next cell.",
      },
      {
        step: "02",
        title: "Tap any lead to spotlight suspects",
        body: "Tapping an open card highlights everyone it references in blue (around me includes diagonals). Exhausted leads automatically dim with «✓ Done».",
      },
      {
        step: "03",
        title: "3 Covers (♥♥♥) · No 50/50 guessing",
        body: "Both a wrong deduction and a premature guess without 100% proof cost 1 cover (-1 ♥). Use «💡 Hint» if stuck instead of guessing: on the 3rd mistake, AI takes the point.",
      },
      {
        step: "04",
        title: "«Double Agents» Mode",
        body: "In Double Agents mode, loyal Agents (green) always speak the truth, while Moles (red) always lie — invert every claim a Mole makes!",
      },
    ],
    dayPrev: "◀ Prev day",
    dayToday: "Back to Today",
    dayNext: "Next day ▶",
    dayRandom: "Another case",
    resetBoard: "Reset",
    verdictBadgeWon: "🏆 DOSSIER SOLVED · POINT TO HUMANS",
    verdictBadgeLost: "🤖 COVER BLOWN · POINT TO AI",
    winEyebrow: "CELL UNMASKED",
    winTitlePerfect: "Flawless investigation. Cover intact.",
    winTitleSolved: "Dossier solved. Every Mole unmasked.",
    winSub: "You solved the dossier in {time} ({mistakes}).",
    gradeLives3Perfect: "Flawless investigation · Cover intact",
    gradeLives3Assisted: "Dossier solved · Cover intact",
    gradeLives2: "Dossier solved · Strong hold",
    gradeLives1: "Network unmasked on the wire",
    summaryTimeLabel: "Time",
    summaryCoversLabel: "Covers kept",
    summarySuspectsLabel: "Suspects",
    summaryHintsLabel: "Hints used",
    lostEyebrow: "COVER BLOWN · POINT TO AI",
    lostTitle: "The Moles protected their network.",
    lostSub:
      "You burned all 3 covers after {solved}/{total} suspects. Check the board above to see where the Moles hid.",
    retryDossierCta: "Retry dossier",
    shareCardCta: "Share card",
    shareCta: "Copy text",
    shareCopied: "✓ Copied",
    shareLegend:
      "🟦 starter contact · 🟩 clean call · 🟨 after mistake · 🟥 missed",
    playNextSeed: "Previous dossier →",
    tryBluffMode: "Try Double Agents →",
    identityWord: {
      agent: "Agent",
      mole: "Mole",
    },
  },
  fr: {
    title: "La Taupe",
    eyebrow: "DOSSIER DU JOUR",
    prototypeBadge: "DOSSIER OFFICIEL",
    practiceBadge: "MODE ENTRAÎNEMENT",
    backArena: "← Défis",
    footerGuideLink: "Guide",
    footerScheduleNote: "Lun–Ven 3×4 · Sam 4×4 · Dim Double Jeu",
    modes: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Réseau 4×4",
      bluff: "Double Jeu",
    },
    modeSubtitles: {
      standard: "12 suspects · Chaque piste est vraie",
      "weekend-4x4": "16 suspects · Réseau étendu, pistes vraies",
      bluff: "12 suspects · Les Agents disent VRAI, les Taupes MENTENT",
    },
    bluffWarning:
      "DOUBLE JEU : les Agents disent toujours VRAI · les Taupes MENTENT toujours",
    guideEyebrow: "DÉPART GUIDÉ · 1RE ACTION",
    guideDismiss: "Fermer l'aide",
    guideOneLiner:
      "Premier coup : lis la piste active ci-dessous, puis touche {target} (bord bleu) pour l'identifier.",
    practiceDrawerTitle: "Entraînement & Autres Dossiers",
    practiceDrawerHint:
      "Explore les archives ou entraîne-toi sur les autres variantes.",
    statsResolved: "Suspects",
    statsLives: "Vies",
    statsMistakes: "Erreurs",
    statsClock: "Chrono",
    hintBtnLabel: "💡 Indice",
    hintBtnTitle:
      "Éclaire quelle piste lire maintenant, sans révéler la réponse",
    autoConcludedBadge: "✓ Conclue",
    lensExhaustedNote:
      "Cette piste a déjà livré tous ses indices : regarde les autres fiches actives.",
    lensHintHelper:
      "💡 Regarde la piste de {name} et les cases bleues : tu peux en déduire le prochain coup !",
    lensMultiHintHelper:
      "💡 Croise les pistes de {names} : ensemble, elles débloquent le prochain coup !",
    agentBadge: "AGENT",
    moleBadge: "TAUPE",
    exposedBadge: "NON DÉMASQUÉE",
    truthChip: "VRAI",
    liesChip: "MENT",
    lensIdleHint:
      "Touche un suspect identifié pour éclairer les personnes visées par sa piste.",
    lensFirstMoveCallout:
      "Touche un suspect encadré en bleu ci-dessous pour lancer l'enquête",
    lensScopeNodes: "Suspects visés",
    markClueDone: "Archiver",
    unmarkClueDone: "↺ Rouvrir",
    dockClassifyLabel: "Identifier",
    dockIdlePrompt:
      "Touche un suspect dans l'ombre : Agent loyal ou Taupe infiltrée ?",
    btnAgent: "C'est un Agent",
    btnMole: "C'est une Taupe",
    noteLabel: "Note :",
    noteMaybeAgent: "~Agent",
    noteMaybeMole: "~Taupe",
    noteUnsure: "Doute",
    noteClear: "Effacer",
    feedbackInsufficient:
      "Accusation hâtive sur {name} : pas encore de preuve formelle ! Tu perds 1 couverture (couvertures restantes : {lives}/3).",
    feedbackMistake:
      "Erreur sur {name} ! Tu perds 1 couverture (couvertures restantes : {lives}/3).",
    feedbackRevealed: "{name} identifié : {identity} ! Nouvelle piste ouverte.",
    rulesOpen: "Règles ▾",
    rulesClose: "Fermer ▴",
    rulesSummary: "Comprendre l'enquête en 15 secondes (zéro hasard)",
    tutorialCards: [
      {
        step: "01",
        title: "Agents (Vert) vs Taupes (Rouge)",
        body: "Chaque dossier cache des Agents loyaux et des Taupes infiltrées. Démasquer un suspect révèle sa piste et relance l'enquête.",
      },
      {
        step: "02",
        title: "Touche une piste pour éclairer sa zone",
        body: "Toucher une fiche ouverte éclaire en bleu les suspects cités (les voisins incluent les diagonales). Les pistes épuisées passent d'elles-mêmes en « ✓ Conclue ».",
      },
      {
        step: "03",
        title: "3 Couvertures (♥♥♥) · Zéro hasard",
        body: "Toute déduction erronée ou accusation hâtive sans preuve à 100 % coûte 1 couverture (-1 ♥). Utilise « 💡 Indice » en cas de blocage au lieu de deviner : à la 3e erreur, le point va à l'IA.",
      },
      {
        step: "04",
        title: "Mode « Double Jeu »",
        body: "En Double Jeu, les Agents (verts) disent toujours la vérité et les Taupes (rouges) mentent toujours : inverse leurs affirmations !",
      },
    ],
    dayPrev: "◀ Jour préc.",
    dayToday: "Retour à Aujourd'hui",
    dayNext: "Jour suiv. ▶",
    dayRandom: "Autre cas",
    resetBoard: "Recommencer",
    verdictBadgeWon: "🏆 DOSSIER RÉSOLU · POINT AUX HUMAINS",
    verdictBadgeLost: "🤖 COUVERTURE GRILLÉE · POINT À L'IA",
    winEyebrow: "RÉSEAU DÉMASQUÉ",
    winTitlePerfect: "Enquête impeccable. Couverture intacte.",
    winTitleSolved: "Dossier résolu. Toutes les Taupes démasquées.",
    winSub: "Tu as résolu le dossier en {time} ({mistakes}).",
    gradeLives3Perfect: "Enquête impeccable · Couverture intacte",
    gradeLives3Assisted: "Dossier résolu · Couverture intacte",
    gradeLives2: "Dossier résolu · Belle tenue",
    gradeLives1: "Réseau démasqué sur le fil",
    summaryTimeLabel: "Chrono",
    summaryCoversLabel: "Couvertures sauves",
    summarySuspectsLabel: "Suspects",
    summaryHintsLabel: "Indices utilisés",
    lostEyebrow: "COUVERTURE GRILLÉE · POINT À L'IA",
    lostTitle: "Les Taupes ont protégé le réseau.",
    lostSub:
      "Tu as épuisé tes 3 couvertures après {solved}/{total} suspects. Vois ci-dessus où les Taupes se cachaient.",
    retryDossierCta: "Réessayer ce dossier",
    shareCardCta: "Partager la carte",
    shareCta: "Copier le texte",
    shareCopied: "✓ Texte copié",
    shareLegend:
      "🟦 contact initial · 🟩 du 1er coup · 🟨 après erreur · 🟥 manqué",
    playNextSeed: "Dossier précédent →",
    tryBluffMode: "Tester Double Jeu →",
    identityWord: {
      agent: "Agent",
      mole: "Taupe",
    },
  },
  es: {
    title: "El Topo",
    eyebrow: "DOSSIER DIARIO",
    prototypeBadge: "DOSSIER OFICIAL",
    practiceBadge: "MODO PRÁCTICA",
    backArena: "← Retos",
    footerGuideLink: "Guía",
    footerScheduleNote: "Lun–Vie 3×4 · Sáb 4×4 · Dom Doble Juego",
    modes: {
      standard: "Dossier 3×4",
      "weekend-4x4": "Red 4×4",
      bluff: "Doble Juego",
    },
    modeSubtitles: {
      standard: "12 sospechosos · Todas las pistas son ciertas",
      "weekend-4x4": "16 sospechosos · Red amplia, pistas ciertas",
      bluff: "12 sospechosos · Los Agentes dicen VERDAD, los Topos MIENTEN",
    },
    bluffWarning:
      "DOBLE JUEGO: los Agentes dicen la VERDAD · los Topos MIENTEN siempre",
    guideEyebrow: "INICIO GUIADO · 1.ª JUGADA",
    guideDismiss: "Cerrar guía",
    guideOneLiner:
      "Primer movimiento: lee la pista activa abajo y toca a {target} (borde azul) para identificarlo.",
    practiceDrawerTitle: "Práctica y Otros Dossiers",
    practiceDrawerHint:
      "Explora el archivo o pon a prueba tu lógica en otras variantes.",
    statsResolved: "Sospech.",
    statsLives: "Vidas",
    statsMistakes: "Errores",
    statsClock: "Tiempo",
    hintBtnLabel: "💡 Pista",
    hintBtnTitle: "Ilumina qué pista leer ahora, sin revelar la respuesta",
    autoConcludedBadge: "✓ Resuelta",
    lensExhaustedNote:
      "Esta pista ya ha agotado todos sus indicios: mira las demás fichas activas.",
    lensHintHelper:
      "💡 Mira la pista de {name} y las casillas azules: ¡desde aquí puedes deducir la siguiente jugada!",
    lensMultiHintHelper:
      "💡 Cruza las pistas de {names}: ¡juntas desbloquean la siguiente jugada!",
    agentBadge: "AGENTE",
    moleBadge: "TOPO",
    exposedBadge: "NO DESCUBIERTO",
    truthChip: "VERDAD",
    liesChip: "MIENTE",
    lensIdleHint:
      "Toca un sospechoso identificado para iluminar a quienes menciona su pista.",
    lensFirstMoveCallout:
      "Toca un sospechoso iluminado en azul abajo para hacer tu primera jugada",
    lensScopeNodes: "Sospechosos implicados",
    markClueDone: "Archivar",
    unmarkClueDone: "↺ Reabrir",
    dockClassifyLabel: "Identificar",
    dockIdlePrompt:
      "Toca un sospechoso en sombra para decidir: ¿Agente leal o Topo infiltrado?",
    btnAgent: "Es Agente",
    btnMole: "Es un Topo",
    noteLabel: "Nota:",
    noteMaybeAgent: "~Agente",
    noteMaybeMole: "~Topo",
    noteUnsure: "Duda",
    noteClear: "Borrar",
    feedbackInsufficient:
      "Acusación precipitada sobre {name}: ¡aún no tenías pruebas seguras! Pierdes 1 tapadera (tapaderas restantes: {lives}/3).",
    feedbackMistake:
      "¡Error con {name}! Pierdes 1 tapadera (tapaderas restantes: {lives}/3).",
    feedbackRevealed: "{name} identificado: ¡{identity}! Nueva pista abierta.",
    rulesOpen: "Reglas ▾",
    rulesClose: "Cerrar ▴",
    rulesSummary: "Cómo funciona la investigación en 15 segundos (cero azar)",
    tutorialCards: [
      {
        step: "01",
        title: "Agentes (Verde) vs Topos (Rojo)",
        body: "Cada dossier esconde Agentes leales y Topos infiltrados. Desenmascarar a un sospechoso abre su pista para descubrir al siguiente.",
      },
      {
        step: "02",
        title: "Toca una pista para iluminar objetivos",
        body: "Al tocar una ficha abierta se iluminan en azul los sospechosos implicados (los vecinos incluyen diagonales). Las pistas agotadas se marcan solas como «✓ Resuelta».",
      },
      {
        step: "03",
        title: "3 Tapaderas (♥♥♥) · Cero azar",
        body: "Tanto una deducción errónea como una acusación sin pruebas al 100 % cuestan 1 tapadera (-1 ♥). Usa «💡 Pista» si te atascas en lugar de adivinar: al 3.er fallo, el punto es para la IA.",
      },
      {
        step: "04",
        title: "Modo «Doble Juego»",
        body: "En Doble Juego, los Agentes (verdes) siempre dicen la verdad y los Topos (rojos) siempre mienten: ¡invierte lo que afirman!",
      },
    ],
    dayPrev: "◀ Día ant.",
    dayToday: "Volver a Hoy",
    dayNext: "Día sig. ▶",
    dayRandom: "Otro caso",
    resetBoard: "Reiniciar",
    verdictBadgeWon: "🏆 DOSSIER RESUELTO · PUNTO PARA HUMANOS",
    verdictBadgeLost: "🤖 TAPADERA CAÍDA · PUNTO PARA LA IA",
    winEyebrow: "RED DESENMASCARADA",
    winTitlePerfect: "Investigación impecable. Tapadera intacta.",
    winTitleSolved: "Dossier resuelto. Todos los Topos descubiertos.",
    winSub: "Has resuelto el dossier en {time} ({mistakes}).",
    gradeLives3Perfect: "Investigación impecable · Tapadera intacta",
    gradeLives3Assisted: "Dossier resuelto · Tapadera intacta",
    gradeLives2: "Dossier resuelto · Gran temple",
    gradeLives1: "Red descubierta al límite",
    summaryTimeLabel: "Tiempo",
    summaryCoversLabel: "Tapaderas a salvo",
    summarySuspectsLabel: "Sospechosos",
    summaryHintsLabel: "Pistas usadas",
    lostEyebrow: "TAPADERA CAÍDA · PUNTO PARA LA IA",
    lostTitle: "Los Topos protegieron la red.",
    lostSub:
      "Agotaste las 3 tapaderas tras {solved}/{total} sospechosos. Arriba ves dónde se escondían los Topos.",
    retryDossierCta: "Reintentar dossier",
    shareCardCta: "Compartir tarjeta",
    shareCta: "Copiar texto",
    shareCopied: "✓ Texto copiado",
    shareLegend:
      "🟦 contacto inicial · 🟩 a la primera · 🟨 tras error · 🟥 oculto",
    playNextSeed: "Dossier anterior →",
    tryBluffMode: "Probar Doble Juego →",
    identityWord: {
      agent: "Agente",
      mole: "Topo",
    },
  },
};
