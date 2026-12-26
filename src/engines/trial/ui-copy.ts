import type { TrialLocale } from "./types.ts";

export type TrialUiCopy = {
  readonly brandBadge: string;
  readonly swipeLeft: string;
  readonly swipeRight: string;
  readonly swipeHint: string;
  readonly timerLabel: string;
  readonly comboLabel: string;
  readonly inspectPrompt: string;
  readonly inspectHint: string;
  readonly bossTitle: string;
  readonly bossSub: string;
  readonly wagerSafe: string;
  readonly wagerSafeHint: string;
  readonly wagerDouble: string;
  readonly wagerDoubleHint: string;
  readonly wagerAllIn: string;
  readonly wagerAllInHint: string;
  readonly lockBet: string;
  readonly stampHit: string;
  readonly stampMiss: string;
  readonly stampTimeout: string;
  readonly labelReal: string;
  readonly labelFake: string;
  readonly nextExhibit: string;
  readonly openVerdict: string;
  readonly ghostPrefix: string;
  readonly youLabel: string;
  readonly duelBeat: string;
  readonly duelTie: string;
  readonly duelLose: string;
  readonly receiptEyebrow: string;
  readonly scoreLabel: string;
  readonly hitsLabel: string;
  readonly streakLabel: string;
  readonly timeLabel: string;
  readonly aliasLabel: string;
  readonly aliasPlaceholder: string;
  readonly whatsappCta: string;
  readonly exportPngCta: string;
  readonly copyDuelCta: string;
  readonly copiedCta: string;
  readonly manualCopyLabel: string;
  readonly postXCta: string;
  readonly nextCaseHeading: string;
  readonly replayCase: string;
  readonly modalEyebrow: string;
  readonly modalTitle: string;
  readonly tabStory: string;
  readonly tabFeed: string;
  readonly shareBtn: string;
  readonly downloadBtn: string;
  readonly generatingPng: string;
  readonly infoTitle: string;
  readonly infoLines: readonly [string, string, string];
  readonly ecosystemDaily: string;
  readonly ecosystemArena: string;
  readonly ecosystemRank: string;
  readonly heroTeaserEyebrow: string;
  readonly heroTeaserTitle: string;
  readonly heroTeaserFake: string;
  readonly heroTeaserReal: string;
  readonly heroTeaserCta: string;
  readonly zeroTrackFooter: string;
  readonly loadingCase: string;
  readonly closeLabel: string;
  readonly soundOn: string;
  readonly soundOff: string;
  readonly infoAria: string;
};

export const TRIAL_UI_COPY: Readonly<Record<TrialLocale, TrialUiCopy>> = {
  it: {
    brandBadge: "Interrogatorio",
    swipeLeft: "Falso IA",
    swipeRight: "Vero",
    swipeHint: "Trascina la carta o usa ← / →",
    timerLabel: "Tempo prova",
    comboLabel: "Combo",
    inspectPrompt: "Passa la lente e tocca la riga falsa",
    inspectHint: "Un tocco · Senti la frattura",
    bossTitle: "BOSS FINALE · SCOMMETTI",
    bossSub: "Scegli la posta prima di scoprire l'ultima prova.",
    wagerSafe: "Safe ×1",
    wagerSafeHint: "+350 / -0",
    wagerDouble: "Doppio ×2",
    wagerDoubleHint: "+700 / -250",
    wagerAllIn: "All-in ×3",
    wagerAllInHint: "+1200 / -50%",
    lockBet: "Scopri la prova",
    stampHit: "Sgamata",
    stampMiss: "Fregato",
    stampTimeout: "Scaduto",
    labelReal: "Reperto reale",
    labelFake: "Falso sintetico",
    nextExhibit: "Prossima prova",
    openVerdict: "Vedi verdetto",
    ghostPrefix: "Ghost",
    youLabel: "Tu",
    duelBeat: "BATTUTO",
    duelTie: "PARITÀ",
    duelLose: "SUPERATO",
    receiptEyebrow: "Fascicolo chiuso",
    scoreLabel: "Punti",
    hitsLabel: "Prese",
    streakLabel: "Max combo",
    timeLabel: "Tempo",
    aliasLabel: "Firma la sfida (solo nel link)",
    aliasPlaceholder: "Es. Marco",
    whatsappCta: "Sfida su WhatsApp",
    exportPngCta: "Card PNG",
    copyDuelCta: "Copia sfida",
    copiedCta: "✓ Copiato",
    manualCopyLabel: "Copia manuale (premi e tieni premuto)",
    postXCta: "Pubblica su X",
    nextCaseHeading: "Apri un altro dossier",
    replayCase: "Rigioca",
    modalEyebrow: "Scheda Forense PNG",
    modalTitle: "Esporta il verdetto",
    tabStory: "Story 9:16",
    tabFeed: "Feed 16:9",
    shareBtn: "Condividi",
    downloadBtn: "Scarica PNG",
    generatingPng: "Rendering scheda…",
    infoTitle: "Come funziona e trasparenza",
    infoLines: [
      "Cinque prove lampo: tre swipe diretti (Falso IA ← / → Vero), una Lente Forense e un Boss Finale con scommessa.",
      "Ogni fatto reale linka alla fonte aperta verificata. Ogni bugia è confinata a curiosità storiche o scientifiche ed è etichettata come falsa dopo il verdetto (EU AI Act Art. 50).",
      "Zero account, zero cookie, zero dati sul server: i duelli vivono interamente dentro il link condiviso.",
    ],
    ecosystemDaily: "La Talpa",
    ecosystemArena: "Arena",
    ecosystemRank: "Classifica",
    heroTeaserEyebrow: "Interrogatorio Lampo · 60 sec",
    heroTeaserTitle: "Riesci a sgamare il falso al primo colpo?",
    heroTeaserFake: "Falso IA",
    heroTeaserReal: "Vero",
    heroTeaserCta: "Entra nel caso",
    zeroTrackFooter: "Zero account · Zero cookie · Link sfida stateless",
    loadingCase: "Apertura tavolo…",
    closeLabel: "Chiudi",
    soundOn: "Attiva audio",
    soundOff: "Silenzia audio",
    infoAria: "Regole e trasparenza",
  },
  en: {
    brandBadge: "Interrogation",
    swipeLeft: "AI Fake",
    swipeRight: "True",
    swipeHint: "Swipe the exhibit or press ← / →",
    timerLabel: "Exhibit timer",
    comboLabel: "Streak",
    inspectPrompt: "Sweep the lens and slash the forged line",
    inspectHint: "One tap · Catch the crack",
    bossTitle: "FINAL BOSS · WAGER",
    bossSub: "Set your stake before the last exhibit flips.",
    wagerSafe: "Safe ×1",
    wagerSafeHint: "+350 / -0",
    wagerDouble: "Double ×2",
    wagerDoubleHint: "+700 / -250",
    wagerAllIn: "All-in ×3",
    wagerAllInHint: "+1200 / -50%",
    lockBet: "Reveal exhibit",
    stampHit: "Caught",
    stampMiss: "Fooled",
    stampTimeout: "Time up",
    labelReal: "Verified fact",
    labelFake: "Synthetic fake",
    nextExhibit: "Next exhibit",
    openVerdict: "See verdict",
    ghostPrefix: "Ghost",
    youLabel: "You",
    duelBeat: "DEFEATED",
    duelTie: "TIED",
    duelLose: "OUTSCORED",
    receiptEyebrow: "Case closed",
    scoreLabel: "Points",
    hitsLabel: "Hits",
    streakLabel: "Peak streak",
    timeLabel: "Time",
    aliasLabel: "Sign your duel (URL only)",
    aliasPlaceholder: "e.g. Alex",
    whatsappCta: "Duel on WhatsApp",
    exportPngCta: "PNG Card",
    copyDuelCta: "Copy duel",
    copiedCta: "✓ Copied",
    manualCopyLabel: "Manual copy (press and hold)",
    postXCta: "Post on X",
    nextCaseHeading: "Open another case file",
    replayCase: "Replay",
    modalEyebrow: "Forensic PNG Card",
    modalTitle: "Export verdict",
    tabStory: "Story 9:16",
    tabFeed: "Feed 16:9",
    shareBtn: "Share",
    downloadBtn: "Download PNG",
    generatingPng: "Rendering card…",
    infoTitle: "How it works & disclosure",
    infoLines: [
      "Five rapid exhibits: three swipes (AI Fake ← / → True), one Forensic Lens inspection, and a Final Boss wager.",
      "Every real fact links to its verified open source. Every falsehood stays in evergreen history/science trivia and is labeled post-reveal (EU AI Act Art. 50).",
      "No account, no cookies, no server storage: friend duels live purely inside the shared URL.",
    ],
    ecosystemDaily: "The Mole",
    ecosystemArena: "Arena",
    ecosystemRank: "Leaderboard",
    heroTeaserEyebrow: "Flash Interrogation · 60 sec",
    heroTeaserTitle: "Can you spot the fake in one swipe?",
    heroTeaserFake: "AI Fake",
    heroTeaserReal: "True",
    heroTeaserCta: "Open case",
    zeroTrackFooter: "No account · No cookies · Stateless duel URL",
    loadingCase: "Setting the table…",
    closeLabel: "Close",
    soundOn: "Enable sound",
    soundOff: "Mute sound",
    infoAria: "Rules and disclosure",
  },
  fr: {
    brandBadge: "Interrogatoire",
    swipeLeft: "Faux IA",
    swipeRight: "Vrai",
    swipeHint: "Glissez la carte ou ← / →",
    timerLabel: "Chrono",
    comboLabel: "Série",
    inspectPrompt: "Passez la loupe et rayez la ligne fausse",
    inspectHint: "Un clic · Repérez la faille",
    bossTitle: "BOSS FINAL · MISE",
    bossSub: "Choisissez votre mise avant la dernière preuve.",
    wagerSafe: "Prudent ×1",
    wagerSafeHint: "+350 / -0",
    wagerDouble: "Double ×2",
    wagerDoubleHint: "+700 / -250",
    wagerAllIn: "All-in ×3",
    wagerAllInHint: "+1200 / -50%",
    lockBet: "Révéler la preuve",
    stampHit: "Démasqué",
    stampMiss: "Piégé",
    stampTimeout: "Expiré",
    labelReal: "Fait vérifié",
    labelFake: "Faux synthétique",
    nextExhibit: "Preuve suivante",
    openVerdict: "Voir le verdict",
    ghostPrefix: "Ghost",
    youLabel: "Vous",
    duelBeat: "BATTU",
    duelTie: "ÉGALITÉ",
    duelLose: "DEVANCÉ",
    receiptEyebrow: "Dossier clos",
    scoreLabel: "Points",
    hitsLabel: "Réussis",
    streakLabel: "Série max",
    timeLabel: "Temps",
    aliasLabel: "Signez le duel (URL seule)",
    aliasPlaceholder: "ex. Léa",
    whatsappCta: "Défier sur WhatsApp",
    exportPngCta: "Carte PNG",
    copyDuelCta: "Copier le duel",
    copiedCta: "✓ Copié",
    manualCopyLabel: "Copie manuelle (appui long)",
    postXCta: "Publier sur X",
    nextCaseHeading: "Ouvrir un autre dossier",
    replayCase: "Rejouer",
    modalEyebrow: "Carte Forensique PNG",
    modalTitle: "Exporter le verdict",
    tabStory: "Story 9:16",
    tabFeed: "Feed 16:9",
    shareBtn: "Partager",
    downloadBtn: "Télécharger PNG",
    generatingPng: "Rendu en cours…",
    infoTitle: "Règles et transparence",
    infoLines: [
      "Cinq preuves rapides : trois swipes (Faux IA ← / → Vrai), une Loupe Forensique et un Boss Final à miser.",
      "Chaque fait réel renvoie à une source ouverte vérifiée. Chaque faux est étiqueté après verdict (EU AI Act Art. 50).",
      "Zéro compte, zéro cookie, zéro stockage serveur : les duels vivent uniquement dans le lien.",
    ],
    ecosystemDaily: "La Taupe",
    ecosystemArena: "Arène",
    ecosystemRank: "Classement",
    heroTeaserEyebrow: "Interrogatoire Flash · 60 sec",
    heroTeaserTitle: "Saurez-vous repérer le faux au premier coup ?",
    heroTeaserFake: "Faux IA",
    heroTeaserReal: "Vrai",
    heroTeaserCta: "Ouvrir le cas",
    zeroTrackFooter: "Zéro compte · Zéro cookie · Duel sans serveur",
    loadingCase: "Ouverture…",
    closeLabel: "Fermer",
    soundOn: "Activer le son",
    soundOff: "Couper le son",
    infoAria: "Règles et transparence",
  },
  es: {
    brandBadge: "Interrogatorio",
    swipeLeft: "Falso IA",
    swipeRight: "Real",
    swipeHint: "Desliza la carta o usa ← / →",
    timerLabel: "Tiempo",
    comboLabel: "Racha",
    inspectPrompt: "Pasa la lupa y tacha la línea falsa",
    inspectHint: "Un toque · Detecta la trampa",
    bossTitle: "JEFE FINAL · APUESTA",
    bossSub: "Elige tu apuesta antes de girar la última prueba.",
    wagerSafe: "Seguro ×1",
    wagerSafeHint: "+350 / -0",
    wagerDouble: "Doble ×2",
    wagerDoubleHint: "+700 / -250",
    wagerAllIn: "All-in ×3",
    wagerAllInHint: "+1200 / -50%",
    lockBet: "Mostrar prueba",
    stampHit: "Cazado",
    stampMiss: "Caíste",
    stampTimeout: "Sin tiempo",
    labelReal: "Dato real",
    labelFake: "Falso sintético",
    nextExhibit: "Siguiente prueba",
    openVerdict: "Ver veredicto",
    ghostPrefix: "Ghost",
    youLabel: "Tú",
    duelBeat: "BATIDO",
    duelTie: "EMPATE",
    duelLose: "SUPERADO",
    receiptEyebrow: "Caso cerrado",
    scoreLabel: "Puntos",
    hitsLabel: "Aciertos",
    streakLabel: "Racha máx",
    timeLabel: "Tiempo",
    aliasLabel: "Firma el duelo (solo URL)",
    aliasPlaceholder: "ej. Sofía",
    whatsappCta: "Retar por WhatsApp",
    exportPngCta: "Tarjeta PNG",
    copyDuelCta: "Copiar reto",
    copiedCta: "✓ Copiado",
    manualCopyLabel: "Copia manual (mantén pulsado)",
    postXCta: "Publicar en X",
    nextCaseHeading: "Abrir otro caso",
    replayCase: "Rejugar",
    modalEyebrow: "Tarjeta Forense PNG",
    modalTitle: "Exportar veredicto",
    tabStory: "Story 9:16",
    tabFeed: "Feed 16:9",
    shareBtn: "Compartir",
    downloadBtn: "Descargar PNG",
    generatingPng: "Generando…",
    infoTitle: "Cómo funciona y transparencia",
    infoLines: [
      "Cinco pruebas rápidas: tres swipes (Falso IA ← / → Real), una Lupa Forense y un Jefe Final con apuesta.",
      "Cada hecho real enlaza a una fuente abierta verificada. Cada mentira se etiqueta tras el veredicto (EU AI Act Art. 50).",
      "Sin cuenta, sin cookies, sin servidor: los duelos viven solo en el enlace compartido.",
    ],
    ecosystemDaily: "El Topo",
    ecosystemArena: "Arena",
    ecosystemRank: "Ranking",
    heroTeaserEyebrow: "Interrogatorio Flash · 60 seg",
    heroTeaserTitle: "¿Detectas la mentira al primer vistazo?",
    heroTeaserFake: "Falso IA",
    heroTeaserReal: "Real",
    heroTeaserCta: "Abrir caso",
    zeroTrackFooter: "Sin cuenta · Sin cookies · Reto sin servidor",
    loadingCase: "Abriendo mesa…",
    closeLabel: "Cerrar",
    soundOn: "Activar sonido",
    soundOff: "Silenciar",
    infoAria: "Reglas y transparencia",
  },
};
