import { invariant } from '@/shared/lib/invariant';

/**
 * Objetivos semanales de entrenamiento, editables (D-062).
 *
 * Igual que los objetivos de nutrición, son valores de partida con su fuente
 * citada, no reglas: la pantalla de objetivos del gimnasio deja cambiarlos.
 */
export interface TrainingTargets {
  /** Series efectivas por músculo y semana: límite inferior del rango. */
  readonly weeklySetsMin: number;
  /** Límite superior: a partir de aquí la evidencia ya no muestra beneficio claro. */
  readonly weeklySetsMax: number;
  /** Días por semana en que conviene trabajar cada músculo. */
  readonly weeklyFrequencyMin: number;
  /** Descanso objetivo del temporizador entre series, en segundos. */
  readonly restSeconds: number;
}

/**
 * Valores por defecto y de dónde salen:
 *
 * - 10-20 series semanales por músculo. Schoenfeld, Ogborn y Krieger (2017),
 *   "Dose-response relationship between weekly resistance training volume
 *   and increases in muscle mass", J Sports Sci 35(11):1073-1082, encuentran
 *   más hipertrofia con 10 o más series que con menos. Baz-Valle et al.
 *   (2022), "A Systematic Review of The Effects of Different Resistance
 *   Training Volumes on Muscle Hypertrophy", J Hum Kinet 81:199-210, sitúan
 *   el rango útil en 12-20 y no ven ventaja clara por encima de 20. Pero
 *   Pelland et al. (2024, preprint), el metaanálisis más amplio, no
 *   encuentran techo en el rango estudiado: más volumen sigue dando más
 *   hipertrofia, solo que cada serie extra aporta menos. Schoenfeld et al.
 *   (2019), Med Sci Sports Exerc 51(1):94-103, apuntan en la misma
 *   dirección con más de 30 series semanales. Por eso el 20 es un punto de
 *   partida para el gráfico, no un límite (D-065).
 * - 2 días por semana por músculo. Schoenfeld, Ogborn y Krieger (2016),
 *   "Effects of Resistance Training Frequency on Measures of Muscle
 *   Hypertrophy", Sports Med 46(11):1689-1697: entrenar cada músculo al
 *   menos dos veces por semana supera a una sola.
 * - 120 s de descanso. Singer et al. (2024), "Give it a rest: a systematic
 *   review with Bayesian meta-analysis on the effect of inter-set rest
 *   interval duration on muscle hypertrophy", Front Sports Act Living
 *   6:1429789, encuentran una pequeña ventaja por encima de 60 s y ninguna
 *   diferencia apreciable por encima de 90 s. 120 s deja margen por encima de
 *   ese umbral sin alargar la sesión sin motivo.
 */
export const DEFAULT_TRAINING_TARGETS: TrainingTargets = {
  weeklySetsMin: 10,
  weeklySetsMax: 20,
  weeklyFrequencyMin: 2,
  restSeconds: 120,
};

/** Por debajo de 60 s, Singer et al. (2024) sí ven peor hipertrofia. */
export const MIN_RECOMMENDED_REST_SECONDS = 90;

export function assertValidTargets(targets: TrainingTargets): void {
  const { weeklySetsMin, weeklySetsMax, weeklyFrequencyMin, restSeconds } = targets;
  invariant(
    weeklySetsMin >= 0 && weeklySetsMax >= weeklySetsMin && weeklySetsMax <= 60,
    'TrainingTargets: rango de series no válido',
  );
  invariant(
    Number.isInteger(weeklyFrequencyMin) && weeklyFrequencyMin >= 1 && weeklyFrequencyMin <= 7,
    'TrainingTargets: frecuencia no válida',
  );
  invariant(
    Number.isInteger(restSeconds) && restSeconds >= 15 && restSeconds <= 900,
    'TrainingTargets: descanso no válido',
  );
}

/**
 * Dónde queda un músculo respecto al rango. "Por encima" no es un error: es
 * información, y la pantalla lo dice con un tono neutro.
 */
export type VolumeStatus = 'none' | 'below' | 'within' | 'above';

export function volumeStatus(sets: number, targets: TrainingTargets): VolumeStatus {
  if (sets === 0) {
    return 'none';
  }
  if (sets < targets.weeklySetsMin) {
    return 'below';
  }
  return sets > targets.weeklySetsMax ? 'above' : 'within';
}
