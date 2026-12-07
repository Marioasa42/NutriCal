import type { WorkoutId } from '@/domain/identity/ids';
import type { LocalDate } from '@/domain/time/local-date';
import type { ExerciseId } from '@/domain/training/exercise';
import { exerciseTonnage, setVolumeLoad } from '@/domain/training/volume';
import type { PerformedExercise, Workout, WorkoutSet } from '@/domain/training/workout';
import { grams, type Grams } from '@/domain/units/units';

/**
 * Marcas personales por ejercicio (D-063).
 *
 * Solo cuentan las series de trabajo: un calentamiento nunca es una marca.
 */

/**
 * Hasta cuántas repeticiones se fía la estimación del 1RM. Las fórmulas de
 * este tipo pierden precisión muy deprisa por encima de ~10-12 repeticiones
 * (LeSuer et al., 1997, "The Accuracy of Prediction Equations for Estimating
 * 1-RM Performance", J Strength Cond Res 11(4):211-213), así que una serie de
 * 20 repeticiones no produce un 1RM estimado en lugar de producir uno falso.
 */
export const MAX_REPS_FOR_ONE_REP_MAX = 12;

/**
 * 1RM estimado con la fórmula de Epley (1985): carga × (1 + reps / 30).
 * Con una sola repetición, el 1RM es la propia carga.
 */
export function estimateOneRepMax(load: Grams, reps: number): Grams | undefined {
  if (load <= 0 || reps < 1 || reps > MAX_REPS_FOR_ONE_REP_MAX) {
    return undefined;
  }
  return reps === 1 ? load : grams(load * (1 + reps / 30));
}

export interface SetRecord {
  readonly value: Grams;
  readonly reps: number;
  readonly load: Grams;
  readonly date: LocalDate;
}

export interface PersonalRecords {
  readonly heaviestLoad?: SetRecord;
  readonly bestOneRepMax?: SetRecord;
  readonly bestSetVolume?: SetRecord;
  readonly bestSessionTonnage?: { readonly value: Grams; readonly date: LocalDate };
  /** Más repeticiones en una serie: la única marca posible sin carga externa. */
  readonly mostReps?: { readonly reps: number; readonly date: LocalDate };
}

/** Una aparición de un ejercicio en el historial, con la fecha de su sesión. */
export interface ExerciseHistoryEntry {
  readonly workoutId: WorkoutId;
  readonly date: LocalDate;
  readonly performed: PerformedExercise;
}

/**
 * Todas las veces que se hizo un ejercicio, de la más antigua a la más
 * reciente. Dentro del mismo día se respeta el orden de creación de la
 * sesión, que es el orden en que pasaron.
 */
export function exerciseHistory(
  workouts: readonly Workout[],
  id: ExerciseId,
): readonly ExerciseHistoryEntry[] {
  return [...workouts]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .flatMap((workout) =>
      workout.exercises
        .filter((performed) => performed.exercise.id === id)
        .map((performed) => ({ workoutId: workout.id, date: workout.date, performed })),
    );
}

const better = (candidate: SetRecord, current: SetRecord | undefined): boolean =>
  current === undefined || candidate.value > current.value;

/** Las marcas de un historial. Ante un empate gana la primera vez que se consiguió. */
export function personalRecords(history: readonly ExerciseHistoryEntry[]): PersonalRecords {
  let heaviestLoad: SetRecord | undefined;
  let bestOneRepMax: SetRecord | undefined;
  let bestSetVolume: SetRecord | undefined;
  let bestSessionTonnage: PersonalRecords['bestSessionTonnage'];
  let mostReps: PersonalRecords['mostReps'];

  for (const { date, performed } of history) {
    for (const set of performed.sets) {
      if (set.kind !== 'working') {
        continue;
      }
      const base = { reps: set.reps, load: set.load, date };

      if (set.load > 0) {
        const byLoad = { ...base, value: set.load };
        if (better(byLoad, heaviestLoad)) {
          heaviestLoad = byLoad;
        }
        const volume = { ...base, value: setVolumeLoad(set) };
        if (better(volume, bestSetVolume)) {
          bestSetVolume = volume;
        }
      }

      const oneRepMax = estimateOneRepMax(set.load, set.reps);
      if (oneRepMax !== undefined) {
        const byOneRepMax = { ...base, value: oneRepMax };
        if (better(byOneRepMax, bestOneRepMax)) {
          bestOneRepMax = byOneRepMax;
        }
      }

      if (mostReps === undefined || set.reps > mostReps.reps) {
        mostReps = { reps: set.reps, date };
      }
    }

    const tonnage = exerciseTonnage(performed);
    if (tonnage > 0 && (bestSessionTonnage === undefined || tonnage > bestSessionTonnage.value)) {
      bestSessionTonnage = { value: tonnage, date };
    }
  }

  return {
    ...(heaviestLoad !== undefined ? { heaviestLoad } : {}),
    ...(bestOneRepMax !== undefined ? { bestOneRepMax } : {}),
    ...(bestSetVolume !== undefined ? { bestSetVolume } : {}),
    ...(bestSessionTonnage !== undefined ? { bestSessionTonnage } : {}),
    ...(mostReps !== undefined ? { mostReps } : {}),
  };
}

export type RecordKind = 'load' | 'oneRepMax' | 'setVolume' | 'reps';

/**
 * Qué marcas bate una serie frente a las marcas ANTERIORES.
 *
 * Solo hay marca si ya existía una a batir: la primera vez que se hace un
 * ejercicio todo sería "récord", y una insignia que sale siempre no informa
 * de nada. Comparar con `>` estricto hace que igualar una marca no cuente.
 */
export function recordsBrokenBy(set: WorkoutSet, previous: PersonalRecords): readonly RecordKind[] {
  if (set.kind !== 'working') {
    return [];
  }
  const broken: RecordKind[] = [];
  if (set.load > 0) {
    if (previous.heaviestLoad !== undefined && set.load > previous.heaviestLoad.value) {
      broken.push('load');
    }
    const oneRepMax = estimateOneRepMax(set.load, set.reps);
    if (
      oneRepMax !== undefined &&
      previous.bestOneRepMax !== undefined &&
      oneRepMax > previous.bestOneRepMax.value
    ) {
      broken.push('oneRepMax');
    }
    if (previous.bestSetVolume !== undefined && setVolumeLoad(set) > previous.bestSetVolume.value) {
      broken.push('setVolume');
    }
  } else if (previous.mostReps !== undefined && set.reps > previous.mostReps.reps) {
    broken.push('reps');
  }
  return broken;
}
