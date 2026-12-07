import type { DisplayPreferences } from '@/domain/profile/profile';
import { addDays, type LocalDate } from '@/domain/time/local-date';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/domain/training/exercise';
import type { PerformedExercise, Workout, WorkoutSet } from '@/domain/training/workout';
import { grams, sum, type Grams } from '@/domain/units/units';

/**
 * Volumen de entrenamiento: tonelaje, series efectivas y frecuencia (D-062).
 */

/**
 * Una serie cuenta como "efectiva" (hard set) si es de trabajo y se quedó a
 * 4 repeticiones o menos del fallo.
 *
 * Los metaanálisis de volumen (Schoenfeld 2017, Baz-Valle 2022, Pelland
 * 2024) cuentan series llevadas al fallo o cerca de él, y Robinson et al.
 * (2024), "Exploring the Dose-Response Relationship Between Estimated
 * Resistance Training Proximity to Failure, Strength Gain, and Muscle
 * Hypertrophy", Sports Med 54(9), 2024, encuentran que la hipertrofia
 * cae a medida que aumentan las repeticiones en reserva. Por encima de 4 RIR
 * la serie se registra y suma tonelaje, pero no cuenta como serie efectiva.
 * Sin RIR anotada se asume efectiva: es lo que hace casi todo el mundo al
 * registrar una serie de trabajo, y castigar el no anotarla sería peor.
 */
export const HARD_SET_MAX_RIR = 4;

/**
 * Peso de una serie para un músculo secundario. Pelland et al. (2024), "The
 * Resistance Training Dose-Response: Meta-Regressions Exploring the Effects
 * of Weekly Volume and Frequency on Muscle Hypertrophy and Strength Gain",
 * SportRxiv (preprint), compararon varias formas de contar y la que mejor
 * explicaba los datos fue la fraccionaria: 1 serie para el músculo principal
 * y 0,5 para los que trabajan de forma indirecta.
 */
export const SECONDARY_MUSCLE_SET_FRACTION = 0.5;

export const isHardSet = (set: WorkoutSet): boolean =>
  set.kind === 'working' && (set.rir === undefined || set.rir <= HARD_SET_MAX_RIR);

/** Carga × repeticiones de una serie, en gramos canónicos. */
export const setVolumeLoad = (set: WorkoutSet): Grams => grams(set.load * set.reps);

/**
 * Tonelaje de un ejercicio: suma de carga × repeticiones de sus series de
 * trabajo. El calentamiento se excluye para que dos sesiones con distinto
 * calentamiento sigan siendo comparables.
 */
export const exerciseTonnage = (performed: PerformedExercise): Grams =>
  sum(performed.sets.filter((set) => set.kind === 'working').map(setVolumeLoad), grams(0));

export const workoutTonnage = (workout: Workout): Grams =>
  sum(workout.exercises.map(exerciseTonnage), grams(0));

export type MuscleTally = Readonly<Record<MuscleGroup, number>>;

/** Un registro con todos los músculos a cero. `Object.fromEntries` pierde el tipo, de ahí el cast confinado. */
export function emptyTally(): MuscleTally {
  return Object.fromEntries(MUSCLE_GROUPS.map((muscle) => [muscle, 0])) as Record<
    MuscleGroup,
    number
  >;
}

/** Series efectivas fraccionarias que una sesión aporta a cada músculo. */
export function setsByMuscle(workouts: readonly Workout[]): MuscleTally {
  const tally: Record<MuscleGroup, number> = { ...emptyTally() };
  for (const workout of workouts) {
    for (const performed of workout.exercises) {
      const hardSets = performed.sets.filter(isHardSet).length;
      if (hardSets === 0) {
        continue;
      }
      for (const muscle of performed.exercise.primaryMuscles) {
        tally[muscle] += hardSets;
      }
      for (const muscle of performed.exercise.secondaryMuscles) {
        // Un músculo que aparece como principal Y secundario se cuenta una
        // vez, como principal.
        if (!performed.exercise.primaryMuscles.includes(muscle)) {
          tally[muscle] += hardSets * SECONDARY_MUSCLE_SET_FRACTION;
        }
      }
    }
  }
  return tally;
}

/**
 * Días distintos en que cada músculo recibió al menos una serie efectiva
 * (fraccionaria: dos series indirectas cuentan como un día de trabajo, una
 * sola no). Es la frecuencia semanal de Schoenfeld, Ogborn y Krieger (2016).
 */
export function trainingDaysByMuscle(workouts: readonly Workout[]): MuscleTally {
  const setsPerDay = new Map<LocalDate, Workout[]>();
  for (const workout of workouts) {
    setsPerDay.set(workout.date, [...(setsPerDay.get(workout.date) ?? []), workout]);
  }

  const days: Record<MuscleGroup, number> = { ...emptyTally() };
  for (const sameDay of setsPerDay.values()) {
    const tally = setsByMuscle(sameDay);
    for (const muscle of MUSCLE_GROUPS) {
      if (tally[muscle] >= 1) {
        days[muscle] += 1;
      }
    }
  }
  return days;
}

export interface WeekRange {
  readonly start: LocalDate;
  readonly end: LocalDate;
}

/**
 * La semana natural que contiene una fecha, según el primer día de la semana
 * del perfil. Se calcula sobre la cadena `YYYY-MM-DD` a mediodía UTC, como
 * `addDays`, para que ningún cambio de hora pueda mover el día (decisión 3).
 */
export function weekContaining(
  date: LocalDate,
  firstDayOfWeek: DisplayPreferences['firstDayOfWeek'],
): WeekRange {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = domingo
  const firstIndex = firstDayOfWeek === 'monday' ? 1 : 0;
  const offset = (weekday - firstIndex + 7) % 7;
  const start = addDays(date, -offset);
  return { start, end: addDays(start, 6) };
}

export const isWithin = (date: LocalDate, range: WeekRange): boolean =>
  date >= range.start && date <= range.end;
