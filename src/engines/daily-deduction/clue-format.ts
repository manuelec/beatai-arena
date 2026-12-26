import { colLabel, getClueScopeCells, rowLabel } from "./clues.ts";
import {
  ID_WORDS,
  countNoun,
  formatRelationalClue,
} from "./clue-format-relational.ts";
import type {
  ClueSpec,
  DailyLocale,
  FormattedClue,
  NodeIdentity,
} from "./types.ts";

/**
 * Formats a `ClueSpec` into natural spy-thriller in-card copy (`shortText`) and
 * zero-jargon focus-bar sentences (`fullText`) across IT / EN / FR / ES.
 * Whenever `callsigns` is provided, suspect references use character names ("Ada", "Mia").
 */
export function formatClue(
  spec: ClueSpec,
  cols: number,
  rows: number,
  locale: DailyLocale,
  callsigns?: readonly string[],
): FormattedClue {
  const scopeCells = getClueScopeCells(spec, cols, rows);

  switch (spec.kind) {
    case "neighbors_exact": {
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      const max = scopeCells.length;
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        const shortText =
          n === 0
            ? isMole
              ? "Nessuna Talpa intorno"
              : "Nessun Agente intorno"
            : n === max
              ? isMole
                ? "Tutte Talpe intorno"
                : "Tutti Agenti intorno"
              : `${n} ${noun} intorno`;
        const fullText =
          n === 0
            ? isMole
              ? `Intorno a me (anche in diagonale) non c'è nessuna Talpa su ${max} sospettati.`
              : `Intorno a me (anche in diagonale) non c'è nessun Agente su ${max} sospettati.`
            : n === max
              ? `Tutti i ${max} sospettati intorno a me (anche in diagonale) sono ${ID_WORDS.it[spec.identity].plural}.`
              : `Tra i ${max} sospettati intorno a me (anche in diagonale) ${n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`;
        return {
          shortText,
          fullText,
          scopeLabel: "VICINI",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        const shortText =
          n === 0
            ? `No ${ID_WORDS.en[spec.identity].plural} around me`
            : n === max
              ? `All ${ID_WORDS.en[spec.identity].plural} around`
              : `${n} ${noun} around me`;
        const fullText =
          n === 0
            ? `None of the ${max} suspects around me (including diagonals) is ${isMole ? "a Mole" : "an Agent"}.`
            : n === max
              ? `All ${max} suspects around me (including diagonals) are ${ID_WORDS.en[spec.identity].plural}.`
              : `Exactly ${n} of the ${max} suspects around me (including diagonals) ${n === 1 ? "is" : "are"} ${n === 1 ? (isMole ? "a Mole" : "an Agent") : noun}.`;
        return {
          shortText,
          fullText,
          scopeLabel: "AROUND ME",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const shortText =
          n === 0
            ? isMole
              ? "Aucune Taupe autour"
              : "Aucun Agent autour"
            : n === max
              ? isMole
                ? "Toutes Taupes autour"
                : "Tous Agents autour"
              : `${n} ${noun} autour`;
        const fullText =
          n === 0
            ? `Aucun des ${max} suspects autour de moi (diagonales incluses) n'est ${isMole ? "une Taupe" : "un Agent"}.`
            : n === max
              ? `Les ${max} suspects autour de moi (diagonales incluses) sont tous des ${ID_WORDS.fr[spec.identity].plural}.`
              : `Exactement ${n} des ${max} suspects autour de moi (diagonales incluses) ${n === 1 ? "est" : "sont"} ${n === 1 ? (isMole ? "une Taupe" : "un Agent") : `des ${noun}`}.`;
        return {
          shortText,
          fullText,
          scopeLabel: "AUTOUR",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      const shortText =
        n === 0
          ? isMole
            ? "Ningún Topo cerca"
            : "Ningún Agente cerca"
          : n === max
            ? isMole
              ? "Todos Topos cerca"
              : "Todos Agentes cerca"
            : `${n} ${noun} cerca`;
      const fullText =
        n === 0
          ? `Ninguno de los ${max} sospechosos a mi alrededor (incluidas diagonales) es ${isMole ? "un Topo" : "un Agente"}.`
          : n === max
            ? `Los ${max} sospechosos a mi alrededor (incluidas diagonales) son ${ID_WORDS.es[spec.identity].plural}.`
            : `Exactamente ${n} de los ${max} sospechosos a mi alrededor (incluidas diagonales) ${n === 1 ? `es ${isMole ? "un Topo" : "un Agente"}` : `son ${noun}`}.`;
      return {
        shortText,
        fullText,
        scopeLabel: "ALREDEDOR",
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "orthogonal_exact": {
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      const max = scopeCells.length;
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        const shortText =
          n === 0
            ? isMole
              ? "┼ Nessuna Talpa ai lati"
              : "┼ Nessun Agente ai lati"
            : `┼ ${n} ${noun} ai lati`;
        return {
          shortText,
          fullText: `Tra i ${max} sospettati sui miei 4 lati diretti (su, giù, sinistra, destra — senza diagonali) ${n === 0 ? (isMole ? "non c'è nessuna Talpa" : "non c'è nessun Agente") : n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: "LATI ┼",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        const shortText =
          n === 0
            ? `┼ No ${ID_WORDS.en[spec.identity].plural} on sides`
            : `┼ ${n} ${noun} on sides`;
        return {
          shortText,
          fullText: `Among the ${max} suspects directly on my sides (up, down, left, right — no diagonals), ${n === 0 ? `none is ${isMole ? "a Mole" : "an Agent"}` : `exactly ${n} ${n === 1 ? "is" : "are"} ${n === 1 ? (isMole ? "a Mole" : "an Agent") : noun}`}.`,
          scopeLabel: "SIDES ┼",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const shortText =
          n === 0
            ? isMole
              ? "┼ Aucune Taupe à côté"
              : "┼ Aucun Agent à côté"
            : `┼ ${n} ${noun} à côté`;
        return {
          shortText,
          fullText: `Parmi les ${max} suspects directement sur mes côtés (haut, bas, gauche, droite — sans diagonale), ${n === 0 ? `aucun n'est ${isMole ? "une Taupe" : "un Agent"}` : `exactement ${n} ${n === 1 ? "est" : "sont"} ${n === 1 ? (isMole ? "une Taupe" : "un Agent") : `des ${noun}`}`}.`,
          scopeLabel: "CÔTÉS ┼",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      const shortText =
        n === 0
          ? isMole
            ? "┼ Ningún Topo al lado"
            : "┼ Ningún Agente al lado"
          : `┼ ${n} ${noun} al lado`;
      return {
        shortText,
        fullText: `Entre los ${max} sospechosos a mis lados directos (arriba, abajo, izquierda, derecha — sin diagonales), ${n === 0 ? `ninguno es ${isMole ? "un Topo" : "un Agente"}` : `exactamente ${n} ${n === 1 ? `es ${isMole ? "un Topo" : "un Agente"}` : `son ${noun}`}`}.`,
        scopeLabel: "LADOS ┼",
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "row_exact": {
      const r = rowLabel(spec.row);
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      if (locale === "it") {
        return {
          shortText: `Riga ${r}: ${n} ${noun}`,
          fullText: `Nella Riga ${r} ${n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: `RIGA ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Row ${r}: ${n} ${noun}`,
          fullText: `Row ${r} has exactly ${n} ${noun}.`,
          scopeLabel: `ROW ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Ligne ${r} : ${n} ${noun}`,
          fullText: `La ligne ${r} compte exactement ${n} ${noun}.`,
          scopeLabel: `LIGNE ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Fila ${r}: ${n} ${noun}`,
        fullText: `En la fila ${r} hay exactamente ${n} ${noun}.`,
        scopeLabel: `FILA ${r}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "col_exact": {
      const c = colLabel(spec.col);
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      if (locale === "it") {
        return {
          shortText: `Col ${c}: ${n} ${noun}`,
          fullText: `Nella Colonna ${c} ${n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Col ${c}: ${n} ${noun}`,
          fullText: `Column ${c} has exactly ${n} ${noun}.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Col ${c} : ${n} ${noun}`,
          fullText: `La colonne ${c} compte exactement ${n} ${noun}.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Col ${c}: ${n} ${noun}`,
        fullText: `En la columna ${c} hay exactamente ${n} ${noun}.`,
        scopeLabel: `COL ${c}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "row_majority": {
      const r = rowLabel(spec.row);
      const other: NodeIdentity = spec.identity === "mole" ? "agent" : "mole";
      if (locale === "it") {
        return {
          shortText: `Riga ${r}: più ${ID_WORDS.it[spec.identity].plural}`,
          fullText: `Nella Riga ${r} ci sono più ${ID_WORDS.it[spec.identity].plural} che ${ID_WORDS.it[other].plural}.`,
          scopeLabel: `RIGA ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Row ${r}: mostly ${ID_WORDS.en[spec.identity].plural}`,
          fullText: `Row ${r} has more ${ID_WORDS.en[spec.identity].plural} than ${ID_WORDS.en[other].plural}.`,
          scopeLabel: `ROW ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const prepMain = spec.identity === "agent" ? "d'Agents" : "de Taupes";
        const prepOther = other === "agent" ? "d'Agents" : "de Taupes";
        return {
          shortText: `Ligne ${r} : majorité ${prepMain}`,
          fullText: `Dans la ligne ${r}, il y a plus ${prepMain} que ${prepOther}.`,
          scopeLabel: `LIGNE ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Fila ${r}: más ${ID_WORDS.es[spec.identity].plural}`,
        fullText: `En la fila ${r} hay más ${ID_WORDS.es[spec.identity].plural} que ${ID_WORDS.es[other].plural}.`,
        scopeLabel: `FILA ${r}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "col_majority": {
      const c = colLabel(spec.col);
      const other: NodeIdentity = spec.identity === "mole" ? "agent" : "mole";
      if (locale === "it") {
        return {
          shortText: `Col ${c}: più ${ID_WORDS.it[spec.identity].plural}`,
          fullText: `Nella Colonna ${c} ci sono più ${ID_WORDS.it[spec.identity].plural} che ${ID_WORDS.it[other].plural} (almeno 3 su 4).`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Col ${c}: mostly ${ID_WORDS.en[spec.identity].plural}`,
          fullText: `Column ${c} has more ${ID_WORDS.en[spec.identity].plural} than ${ID_WORDS.en[other].plural} (at least 3 of 4).`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const prepMain = spec.identity === "agent" ? "d'Agents" : "de Taupes";
        const prepOther = other === "agent" ? "d'Agents" : "de Taupes";
        return {
          shortText: `Col ${c} : majorité ${prepMain}`,
          fullText: `Dans la colonne ${c}, il y a plus ${prepMain} que ${prepOther} (au moins 3 sur 4).`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Col ${c}: más ${ID_WORDS.es[spec.identity].plural}`,
        fullText: `En la columna ${c} hay más ${ID_WORDS.es[spec.identity].plural} que ${ID_WORDS.es[other].plural} (al menos 3 de 4).`,
        scopeLabel: `COL ${c}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "row_connected": {
      const r = rowLabel(spec.row);
      const pl = ID_WORDS[locale][spec.identity].plural;
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: `Riga ${r}: ${pl} ${isMole ? "vicine" : "vicini"}`,
          fullText: `Nella Riga ${r} ci sono almeno 2 ${pl} e stanno ${isMole ? "tutte accanto" : "tutti accanto"} senza interruzioni.`,
          scopeLabel: `RIGA ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Row ${r}: ${pl} together`,
          fullText: `Row ${r} has at least 2 ${pl}, and all of them sit side by side with no gaps.`,
          scopeLabel: `ROW ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Ligne ${r} : ${pl} côte à côte`,
          fullText: `La ligne ${r} compte au moins 2 ${pl}, ${isMole ? "toutes placées" : "tous placés"} côte à côte sans coupure.`,
          scopeLabel: `LIGNE ${r}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Fila ${r}: ${pl} juntos`,
        fullText: `En la fila ${r} hay al menos 2 ${pl} y están todos juntos sin huecos.`,
        scopeLabel: `FILA ${r}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "col_connected": {
      const c = colLabel(spec.col);
      const pl = ID_WORDS[locale][spec.identity].plural;
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: `Col ${c}: ${pl} ${isMole ? "vicine" : "vicini"}`,
          fullText: `Nella Colonna ${c} ci sono almeno 2 ${pl} e stanno ${isMole ? "tutte vicine" : "tutti vicini"} in verticale senza interruzioni.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Col ${c}: ${pl} together`,
          fullText: `Column ${c} has at least 2 ${pl}, and all of them stand together vertically with no gaps.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Col ${c} : ${pl} côte à côte`,
          fullText: `La colonne ${c} compte au moins 2 ${pl}, ${isMole ? "toutes réunies" : "tous réunis"} sans interruption.`,
          scopeLabel: `COL ${c}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Col ${c}: ${pl} juntos`,
        fullText: `En la columna ${c} hay al menos 2 ${pl} y están todos seguidos en vertical sin cortes.`,
        scopeLabel: `COL ${c}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    default:
      return formatRelationalClue(spec, cols, locale, scopeCells, callsigns);
  }
}
