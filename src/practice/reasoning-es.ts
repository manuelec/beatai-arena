import {
  buildPracticePuzzleId,
  type PracticeReasoningDefinition,
} from "./types.ts";

export const PRACTICE_REASONING_ES: readonly PracticeReasoningDefinition[] = [
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "es",
      "intermediate",
      1,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "es",
    variant: 1,
    title: "Dos compresores llenando el tanque",
    scenario:
      "El compresor Uno llena un depósito de aire de 1.800 litros en 6 minutos, y el compresor Dos llena el mismo depósito en 3 minutos. Si ambos arrancan a la vez, ¿cuánto tardan en llenarlo?",
    steps: [
      {
        index: 1,
        text: "El compresor Uno inyecta 1.800 / 6 = 300 litros por minuto.",
      },
      {
        index: 2,
        text: "El compresor Dos inyecta 1.800 / 3 = 600 litros por minuto.",
      },
      {
        index: 3,
        text: "Funcionando juntos, el tiempo necesario es el promedio de ambos tiempos: (6 + 3) / 2 = 4,5 minutos.",
      },
      {
        index: 4,
        text: "Por tanto, los dos compresores llenan el depósito en 4 minutos y medio.",
      },
    ],
    aiConclusion: "El depósito se llena en 4,5 minutos.",
    trapChoices: [
      "Calculó mal el caudal por minuto del compresor Dos a partir de los 1.800 litros.",
      "Supuso que el depósito pierde presión interna mientras ambos compresores operan.",
      "Dividió mal la suma de 6 y 3 entre 2 al calcular la duración media del llenado.",
      "Promedió los tiempos individuales en vez de sumar los caudales de ambos equipos.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Promedió los tiempos individuales en vez de sumar los caudales de ambos equipos.",
    insight:
      "En paralelo se suman los caudales: 300 + 600 = 900 L/min, de modo que el tanque se llena en 1.800 / 900 = 2 minutos.",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "es",
      "intermediate",
      2,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "es",
    variant: 2,
    title: "Postes en el vallado del huerto",
    scenario:
      "Un tramo recto de 150 metros necesita postes de madera a 18 € por poste cada 15 metros, colocando uno al inicio (0 m) y otro exactamente al final (150 m). ¿Cuántos postes y qué presupuesto hacen falta?",
    steps: [
      {
        index: 1,
        text: "La longitud total es de 150 metros con separación constante de 15 metros entre postes consecutivos.",
      },
      {
        index: 2,
        text: "Al dividir 150 entre 15 se obtienen exactamente 10 postes para cubrir todo el tramo.",
      },
      {
        index: 3,
        text: "A 18 € por poste, el coste total del material es 10 × 18 = 180 €.",
      },
      {
        index: 4,
        text: "En consecuencia, basta con comprar 10 postes de madera por 180 €.",
      },
    ],
    aiConclusion: "Hacen falta 10 postes por un coste total de 180 €.",
    trapChoices: [
      "Dividió 150 metros entre 15 metros de forma incorrecta al calcular los intervalos.",
      "Confundió el número de tramos de 15 metros con el de postes incluyendo los extremos.",
      "Multiplicó mal los 10 postes por el precio unitario de 18 € en el presupuesto total.",
      "Supuso que la valla cierra un perímetro circular en lugar de un tramo recto abierto.",
    ],
    flawedStepIndex: 2,
    correctTrapChoice:
      "Confundió el número de tramos de 15 metros con el de postes incluyendo los extremos.",
    insight:
      "Diez tramos rectos con poste en ambos extremos requieren 10 + 1 = 11 postes, es decir 198 € (error de conteo de valla).",
  },
  {
    puzzleId: buildPracticePuzzleId(
      "ai-reasoning-error",
      "es",
      "intermediate",
      3,
    ),
    game: "ai-reasoning-error",
    level: "intermediate",
    locale: "es",
    variant: 3,
    title: "Pintura para el mural cuadrado",
    scenario:
      "Un mural cuadrado de 5 metros de lado consume exactamente 4 litros de pintura con el mismo rendimiento por metro cuadrado. Un segundo mural cuadrado mide el doble de lado (10 metros). ¿Cuántos litros necesita?",
    steps: [
      {
        index: 1,
        text: "El primer mural mide 5 metros de lado y necesita 4 litros de pintura.",
      },
      {
        index: 2,
        text: "El segundo mural mide 10 metros de lado, exactamente el doble que el primero.",
      },
      {
        index: 3,
        text: "Al duplicarse la medida del lado, la superficie que cubrir se duplica y requiere 4 × 2 = 8 litros.",
      },
      {
        index: 4,
        text: "Por lo tanto, 8 litros bastan para pintar el mural grande.",
      },
    ],
    aiConclusion: "El mural grande necesita 8 litros de pintura.",
    trapChoices: [
      "Escaló el área linealmente con el lado en vez de elevar al cuadrado la escala.",
      "Asumió que el segundo mural requiere aplicar dos capas de pintura en vez de una.",
      "Calculó mal la proporción lineal entre el lado de 10 metros y el lado de 5 metros.",
      "Multiplicó mal los 4 litros originales por 2 al estimar el consumo del mural.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Escaló el área linealmente con el lado en vez de elevar al cuadrado la escala.",
    insight:
      "Al pasar de 5×5 = 25 m² a 10×10 = 100 m², la superficie se cuadruplica (2² = 4), por lo que se necesitan 4 × 4 = 16 litros.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "es", "advanced", 1),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "es",
    variant: 1,
    title: "Alerta en inspección de baterías",
    scenario:
      "En un lote de 10.000 celdas de batería, el 1% (100 celdas) presenta fallo interno. Un escáner térmico detecta el 98% de las celdas defectuosas pero dispara una falsa alarma en el 4% de las sanas. Si una celda activa la alarma, ¿qué probabilidad tiene de estar realmente defectuosa?",
    steps: [
      {
        index: 1,
        text: "De las 10.000 celdas, 100 son defectuosas y 9.900 están sanas.",
      },
      {
        index: 2,
        text: "El escáner identifica al 98% de las 100 defectuosas, generando 98 verdaderos positivos.",
      },
      {
        index: 3,
        text: "En las 9.900 celdas sanas, el 4% produce 396 falsas alarmas.",
      },
      {
        index: 4,
        text: "Como la tasa de falsa alarma es solo del 4%, una celda señalada tiene un 96% de probabilidad de estar defectuosa.",
      },
      {
        index: 5,
        text: "La planta puede desechar cada celda con alarma asumiendo un 96% de precisión.",
      },
    ],
    aiConclusion: "Una celda con alarma tiene un 96% de probabilidad de fallo.",
    trapChoices: [
      "Calculó de forma incorrecta el 4% sobre las 9.900 celdas sanas del lote inspeccionado.",
      "Aplicó la tasa de detección del 98% a las celdas sanas en lugar de a las defectuosas.",
      "Usó 100% menos falsas alarmas como probabilidad real, ignorando el 1% de prevalencia.",
      "Restó mal el 4% del 100% al calcular el complemento de la tasa de falsas alarmas.",
    ],
    flawedStepIndex: 4,
    correctTrapChoice:
      "Usó 100% menos falsas alarmas como probabilidad real, ignorando el 1% de prevalencia.",
    insight:
      "De 98 + 396 = 494 alarmas totales, solo 98 / 494 ≈ 19,8% corresponden a celdas realmente defectuosas.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "es", "advanced", 2),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "es",
    variant: 2,
    title: "Aceleración del motor de indexación",
    scenario:
      "Un proceso nocturno tarda 100 minutos: 80 minutos en la indexación paralelizable y 20 minutos en un cierre secuencial fijo. Un nuevo clúster hace la indexación 4 veces más rápida. ¿Cuánto tarda ahora el proceso completo?",
    steps: [
      {
        index: 1,
        text: "Los 100 minutos actuales se reparten en 80 minutos de indexación y 20 minutos de cierre secuencial.",
      },
      {
        index: 2,
        text: "El nuevo clúster acelera la fase de indexación por un factor de 4×.",
      },
      {
        index: 3,
        text: "Con una mejora de 4× en la fase dominante, el tiempo total baja a 100 / 4 = 25 minutos.",
      },
      {
        index: 4,
        text: "Así el proceso ahorra 75 minutos cada noche frente al tiempo original.",
      },
      {
        index: 5,
        text: "El trabajo nocturno concluirá en 25 minutos.",
      },
    ],
    aiConclusion: "El proceso completo tarda 25 minutos.",
    trapChoices: [
      "Dividió los 100 minutos entre 4 en vez de acelerar solo los 80 minutos paralelos.",
      "Intercambió la duración de la indexación con la del cierre secuencial del proceso.",
      "Restó 4 minutos en lugar de dividir al estimar la reducción del tiempo nocturno.",
      "Ignoró el tiempo previo de arranque antes de medir los 100 minutos del proceso.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Dividió los 100 minutos entre 4 en vez de acelerar solo los 80 minutos paralelos.",
    insight:
      "Por la ley de Amdahl, los 20 minutos secuenciales no cambian: 20 + (80 / 4) = 40 minutos, no 25.",
  },
  {
    puzzleId: buildPracticePuzzleId("ai-reasoning-error", "es", "advanced", 3),
    game: "ai-reasoning-error",
    level: "advanced",
    locale: "es",
    variant: 3,
    title: "Censo de especialistas en dos comités",
    scenario:
      "Un observatorio cuenta con 28 especialistas en criptografía y 22 especialistas en redes, pero 9 personas forman parte de ambos comités. Además colaboran 5 asesores jurídicos externos que no pertenecen a ninguno. ¿Cuántas personas distintas participan?",
    steps: [
      {
        index: 1,
        text: "Los listados internos registran 28 especialistas en criptografía y 22 en redes.",
      },
      {
        index: 2,
        text: "A ellos se suman 5 asesores jurídicos externos ajenos a ambos comités.",
      },
      {
        index: 3,
        text: "Sumando ambos comités internos se obtienen 28 + 22 = 50 especialistas internos distintos.",
      },
      {
        index: 4,
        text: "Al añadir los 5 asesores externos, el total asciende a 50 + 5 = 55 personas.",
      },
      {
        index: 5,
        text: "Por tanto participan 55 personas distintas en el observatorio.",
      },
    ],
    aiConclusion: "Participan 55 personas distintas.",
    trapChoices: [
      "Contó dos veces a los 5 asesores jurídicos externos al calcular el censo total.",
      "Sumó ambos comités sin restar a las 9 personas que figuran en los dos listados.",
      "Sumó de forma incorrecta 28 y 22 al combinar los tamaños de ambos comités.",
      "Supuso que los 9 miembros compartidos quedan fuera de ambos comités internos.",
    ],
    flawedStepIndex: 3,
    correctTrapChoice:
      "Sumó ambos comités sin restar a las 9 personas que figuran en los dos listados.",
    insight:
      "Por inclusión-exclusión hay 28 + 22 − 9 = 41 especialistas internos; más 5 asesores externos son 46 personas distintas, no 55.",
  },
];
