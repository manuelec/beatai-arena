import { cellCoord, colLabel, rowLabel } from "./clues.ts";
import type {
  ClueSpec,
  DailyLocale,
  FormattedClue,
  NodeIdentity,
} from "./types.ts";

export type RelationalClueSpec = Extract<
  ClueSpec,
  {
    kind:
      | "corners_exact"
      | "between_exact"
      | "shared_neighbors_exact"
      | "pair_relation"
      | "rows_compare"
      | "cols_compare"
      | "global_exact"
      | "direct_identity";
  }
>;

export type IdentityLabels = {
  readonly singular: string;
  readonly plural: string;
};

export const ID_WORDS: Readonly<
  Record<DailyLocale, Readonly<Record<NodeIdentity, IdentityLabels>>>
> = {
  it: {
    agent: { singular: "Agente", plural: "Agenti" },
    mole: { singular: "Talpa", plural: "Talpe" },
  },
  en: {
    agent: { singular: "Agent", plural: "Agents" },
    mole: { singular: "Mole", plural: "Moles" },
  },
  fr: {
    agent: { singular: "Agent", plural: "Agents" },
    mole: { singular: "Taupe", plural: "Taupes" },
  },
  es: {
    agent: { singular: "Agente", plural: "Agentes" },
    mole: { singular: "Topo", plural: "Topos" },
  },
};

export function countNoun(
  locale: DailyLocale,
  identity: NodeIdentity,
  count: number,
): string {
  const words = ID_WORDS[locale][identity];
  if (locale === "fr") {
    return count <= 1 ? words.singular : words.plural;
  }
  return count === 1 ? words.singular : words.plural;
}

export function suspectShort(
  index: number,
  cols: number,
  callsigns?: readonly string[],
): string {
  const name = callsigns?.[index];
  return name && name.length > 0 ? name : cellCoord(index, cols);
}

export function suspectFull(
  index: number,
  cols: number,
  callsigns?: readonly string[],
): string {
  const coord = cellCoord(index, cols);
  const name = callsigns?.[index];
  return name && name.length > 0 ? `${name} (${coord})` : coord;
}

export function formatRelationalClue(
  spec: RelationalClueSpec,
  cols: number,
  locale: DailyLocale,
  scopeCells: readonly number[],
  callsigns?: readonly string[],
): FormattedClue {
  switch (spec.kind) {
    case "corners_exact": {
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: `Angoli: ${n} ${noun}`,
          fullText: `Tra i 4 angoli della rete ${n === 0 ? (isMole ? "non c'è nessuna Talpa" : "non c'è nessun Agente") : n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: "4 ANGOLI",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Corners: ${n} ${noun}`,
          fullText: `Among the 4 corners of the grid, ${n === 0 ? `none is ${isMole ? "a Mole" : "an Agent"}` : n === 1 ? `exactly 1 is ${isMole ? "a Mole" : "an Agent"}` : `exactly ${n} are ${noun}`}.`,
          scopeLabel: "4 CORNERS",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Coins : ${n} ${noun}`,
          fullText: `Parmi les 4 coins du réseau, ${n === 0 ? `aucun n'est ${isMole ? "une Taupe" : "un Agent"}` : n === 1 ? `exactement 1 est ${isMole ? "une Taupe" : "un Agent"}` : `exactement ${n} sont des ${noun}`}.`,
          scopeLabel: "4 COINS",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Esquinas: ${n} ${noun}`,
        fullText: `Entre las 4 esquinas de la red hay exactamente ${n} ${noun}.`,
        scopeLabel: "4 ESQUINAS",
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "between_exact": {
      const shortA = suspectShort(spec.cellA, cols, callsigns);
      const shortB = suspectShort(spec.cellB, cols, callsigns);
      const fullA = suspectFull(spec.cellA, cols, callsigns);
      const fullB = suspectFull(spec.cellB, cols, callsigns);
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: `Tra ${shortA} e ${shortB}: ${n} ${noun}`,
          fullText: `Tra ${fullA} e ${fullB} ${n === 0 ? (isMole ? "non c'è nessuna Talpa" : "non c'è nessun Agente") : n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: `TRA ${shortA.toUpperCase()}·${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Between ${shortA} & ${shortB}: ${n} ${noun}`,
          fullText: `Between ${fullA} and ${fullB}, there ${n === 1 ? `is exactly 1 ${noun}` : `are ${n} ${noun}`}.`,
          scopeLabel: `${shortA.toUpperCase()}·${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Entre ${shortA} et ${shortB} : ${n} ${noun}`,
          fullText: `Entre ${fullA} et ${fullB}, il y a exactement ${n} ${noun}.`,
          scopeLabel: `${shortA.toUpperCase()}·${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Entre ${shortA} y ${shortB}: ${n} ${noun}`,
        fullText: `Entre ${fullA} y ${fullB} hay exactamente ${n} ${noun}.`,
        scopeLabel: `${shortA.toUpperCase()}·${shortB.toUpperCase()}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "shared_neighbors_exact": {
      const shortOther = suspectShort(spec.otherCell, cols, callsigns);
      const fullOther = suspectFull(spec.otherCell, cols, callsigns);
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: `Vicini con ${shortOther}: ${n} ${noun}`,
          fullText: `Tra i sospettati vicini sia a me che a ${fullOther} ${n === 0 ? (isMole ? "non c'è nessuna Talpa" : "non c'è nessun Agente") : n === 1 ? `c'è esattamente 1 ${noun}` : `ci sono esattamente ${n} ${noun}`}.`,
          scopeLabel: `CON ${shortOther.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Near me & ${shortOther}: ${n} ${noun}`,
          fullText: `Among suspects next to both me and ${fullOther}, ${n === 0 ? `none is ${isMole ? "a Mole" : "an Agent"}` : n === 1 ? `exactly 1 is ${isMole ? "a Mole" : "an Agent"}` : `exactly ${n} are ${noun}`}.`,
          scopeLabel: `WITH ${shortOther.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const deOther = /^[AEIOUaeiou]/.test(fullOther)
          ? `d'${fullOther}`
          : `de ${fullOther}`;
        return {
          shortText: `Voisins avec ${shortOther} : ${n} ${noun}`,
          fullText: `Parmi les suspects proches à la fois de moi et ${deOther}, ${n === 0 ? `aucun n'est ${isMole ? "une Taupe" : "un Agent"}` : n === 1 ? `exactement 1 est ${isMole ? "une Taupe" : "un Agent"}` : `exactement ${n} sont des ${noun}`}.`,
          scopeLabel: `AVEC ${shortOther.toUpperCase()}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `Vecinos con ${shortOther}: ${n} ${noun}`,
        fullText: `Entre los sospechosos cercanos tanto a mí como a ${fullOther}, ${n === 0 ? `ninguno es ${isMole ? "un Topo" : "un Agente"}` : n === 1 ? `exactamente 1 es ${isMole ? "un Topo" : "un Agente"}` : `exactamente ${n} son ${noun}`}.`,
        scopeLabel: `CON ${shortOther.toUpperCase()}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "pair_relation": {
      const shortA = suspectShort(spec.cellA, cols, callsigns);
      const shortB = suspectShort(spec.cellB, cols, callsigns);
      const fullA = suspectFull(spec.cellA, cols, callsigns);
      const fullB = suspectFull(spec.cellB, cols, callsigns);
      const same = spec.relation === "same";
      if (locale === "it") {
        return {
          shortText: same
            ? `${shortA} e ${shortB}: alleati`
            : `${shortA} e ${shortB}: opposti`,
          fullText: same
            ? `${fullA} e ${fullB} stanno dalla stessa parte (entrambi Agenti oppure entrambe Talpe).`
            : `${fullA} e ${fullB} sono su fronti opposti (un Agente e una Talpa).`,
          scopeLabel: `${shortA.toUpperCase()} · ${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: "both",
        };
      }
      if (locale === "en") {
        return {
          shortText: same
            ? `${shortA} & ${shortB}: allies`
            : `${shortA} & ${shortB}: opposites`,
          fullText: same
            ? `${fullA} and ${fullB} are on the same side (both Agents or both Moles).`
            : `${fullA} and ${fullB} are on opposite sides (one Agent and one Mole).`,
          scopeLabel: `${shortA.toUpperCase()} · ${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: "both",
        };
      }
      if (locale === "fr") {
        return {
          shortText: same
            ? `${shortA} et ${shortB} : alliés`
            : `${shortA} et ${shortB} : opposés`,
          fullText: same
            ? `${fullA} et ${fullB} sont dans le même camp (deux Agents ou deux Taupes).`
            : `${fullA} et ${fullB} sont dans des camps opposés (un Agent et une Taupe).`,
          scopeLabel: `${shortA.toUpperCase()} · ${shortB.toUpperCase()}`,
          scopeCells,
          accentIdentity: "both",
        };
      }
      return {
        shortText: same
          ? `${shortA} y ${shortB}: aliados`
          : `${shortA} y ${shortB}: opuestos`,
        fullText: same
          ? `${fullA} y ${fullB} están en el mismo bando (ambos Agentes o ambos Topos).`
          : `${fullA} y ${fullB} están en bandos opuestos (un Agente y un Topo).`,
        scopeLabel: `${shortA.toUpperCase()} · ${shortB.toUpperCase()}`,
        scopeCells,
        accentIdentity: "both",
      };
    }

    case "rows_compare": {
      const rA = rowLabel(spec.rowA);
      const rB = rowLabel(spec.rowB);
      const pl = ID_WORDS[locale][spec.identity].plural;
      const more = spec.relation === "more";
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: more
            ? `Riga ${rA}: più ${pl} di Riga ${rB}`
            : `Riga ${rA} e ${rB}: ${isMole ? "stesse" : "stessi"} ${pl}`,
          fullText: more
            ? `Nella Riga ${rA} ci sono più ${pl} che nella Riga ${rB}.`
            : `La Riga ${rA} e la Riga ${rB} nascondono lo stesso numero di ${pl}.`,
          scopeLabel: `RIGHE ${rA}·${rB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: more
            ? `Row ${rA}: more ${pl} than Row ${rB}`
            : `Rows ${rA} & ${rB}: same ${pl}`,
          fullText: more
            ? `Row ${rA} has more ${pl} than Row ${rB}.`
            : `Row ${rA} and Row ${rB} have the exact same number of ${pl}.`,
          scopeLabel: `ROWS ${rA}·${rB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const prep = spec.identity === "agent" ? "d'Agents" : "de Taupes";
        return {
          shortText: more
            ? `Ligne ${rA} : plus ${prep} que Ligne ${rB}`
            : `Lignes ${rA} et ${rB} : autant ${prep}`,
          fullText: more
            ? `La ligne ${rA} compte plus ${prep} que la ligne ${rB}.`
            : `Les lignes ${rA} et ${rB} comptent exactement le même nombre ${prep}.`,
          scopeLabel: `LIGNES ${rA}·${rB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: more
          ? `Fila ${rA}: más ${pl} que Fila ${rB}`
          : `Filas ${rA} y ${rB}: mismos ${pl}`,
        fullText: more
          ? `En la fila ${rA} hay más ${pl} que en la fila ${rB}.`
          : `Las filas ${rA} y ${rB} tienen exactamente el mismo número de ${pl}.`,
        scopeLabel: `FILAS ${rA}·${rB}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "cols_compare": {
      const cA = colLabel(spec.colA);
      const cB = colLabel(spec.colB);
      const pl = ID_WORDS[locale][spec.identity].plural;
      const more = spec.relation === "more";
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: more
            ? `Col ${cA}: più ${pl} di Col ${cB}`
            : `Col ${cA} e ${cB}: ${isMole ? "stesse" : "stessi"} ${pl}`,
          fullText: more
            ? `Nella Colonna ${cA} ci sono più ${pl} che nella Colonna ${cB}.`
            : `La Colonna ${cA} e la Colonna ${cB} nascondono lo stesso numero di ${pl}.`,
          scopeLabel: `COL ${cA}·${cB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: more
            ? `Col ${cA}: more ${pl} than Col ${cB}`
            : `Cols ${cA} & ${cB}: same ${pl}`,
          fullText: more
            ? `Column ${cA} has more ${pl} than Column ${cB}.`
            : `Column ${cA} and Column ${cB} have the exact same number of ${pl}.`,
          scopeLabel: `COLS ${cA}·${cB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        const prep = spec.identity === "agent" ? "d'Agents" : "de Taupes";
        return {
          shortText: more
            ? `Col ${cA} : plus ${prep} que Col ${cB}`
            : `Col ${cA} et ${cB} : autant ${prep}`,
          fullText: more
            ? `La colonne ${cA} compte plus ${prep} que la colonne ${cB}.`
            : `Les colonnes ${cA} et ${cB} comptent exactement le même nombre ${prep}.`,
          scopeLabel: `COLS ${cA}·${cB}`,
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: more
          ? `Col ${cA}: más ${pl} que Col ${cB}`
          : `Col ${cA} y ${cB}: mismos ${pl}`,
        fullText: more
          ? `En la columna ${cA} hay más ${pl} que en la columna ${cB}.`
          : `Las columnas ${cA} y ${cB} tienen exactamente el mismo número de ${pl}.`,
        scopeLabel: `COLS ${cA}·${cB}`,
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "global_exact": {
      const n = spec.count;
      const noun = countNoun(locale, spec.identity, n);
      if (locale === "it") {
        return {
          shortText: `In rete: ${n} ${noun}`,
          fullText: `In tutta la rete si contano esattamente ${n} ${noun}.`,
          scopeLabel: "TUTTA LA RETE",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: `Grid: ${n} ${noun} total`,
          fullText: `Across the entire network, there are exactly ${n} ${noun} in total.`,
          scopeLabel: "FULL GRID",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: `Réseau : ${n} ${noun}`,
          fullText: `Dans tout le réseau, il y a exactement ${n} ${noun} au total.`,
          scopeLabel: "TOUT LE RÉSEAU",
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: `En red: ${n} ${noun}`,
        fullText: `En toda la red hay exactamente ${n} ${noun} en total.`,
        scopeLabel: "TODA LA RED",
        scopeCells,
        accentIdentity: spec.identity,
      };
    }

    case "direct_identity": {
      const shortT = suspectShort(spec.targetCell, cols, callsigns);
      const fullT = suspectFull(spec.targetCell, cols, callsigns);
      const isMole = spec.identity === "mole";
      if (locale === "it") {
        return {
          shortText: isMole ? `${shortT} è una Talpa` : `${shortT} è un Agente`,
          fullText: isMole
            ? `${fullT} è sicuramente una Talpa infiltrata.`
            : `${fullT} è sicuramente un Agente leale.`,
          scopeLabel: shortT.toUpperCase(),
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "en") {
        return {
          shortText: isMole ? `${shortT} is a Mole` : `${shortT} is an Agent`,
          fullText: isMole
            ? `${fullT} is definitely an infiltrated Mole.`
            : `${fullT} is definitely a loyal Agent.`,
          scopeLabel: shortT.toUpperCase(),
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      if (locale === "fr") {
        return {
          shortText: isMole
            ? `${shortT} est une Taupe`
            : `${shortT} est un Agent`,
          fullText: isMole
            ? `${fullT} est à coup sûr une Taupe infiltrée.`
            : `${fullT} est à coup sûr un Agent loyal.`,
          scopeLabel: shortT.toUpperCase(),
          scopeCells,
          accentIdentity: spec.identity,
        };
      }
      return {
        shortText: isMole ? `${shortT} es un Topo` : `${shortT} es un Agente`,
        fullText: isMole
          ? `${fullT} es sin duda un Topo infiltrado.`
          : `${fullT} es sin duda un Agente leal.`,
        scopeLabel: shortT.toUpperCase(),
        scopeCells,
        accentIdentity: spec.identity,
      };
    }
  }
}
