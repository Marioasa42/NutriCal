import {
  newPerformedExerciseId,
  newWorkoutId,
  newWorkoutSetId,
  type PerformedExerciseId,
  type WorkoutSetId,
} from '@/domain/identity/ids';
import type { Instant, LocalDate } from '@/domain/time/local-date';
import type { ExerciseSnapshot } from '@/domain/training/exercise';
import {
  assertValidRepRange,
  assertValidSet,
  defaultRepRange,
  type PerformedExercise,
  type RepRange,
  type SetKind,
  type Workout,
  type WorkoutSet,
} from '@/domain/training/workout';
import type { Grams } from '@/domain/units/units';

/**
 * Operaciones de edición de una sesión, como funciones puras que devuelven
 * una sesión nueva (D-061). Ninguna muta la de entrada: React compara por
 * referencia, y una sesión mutada en su sitio no se volvería a pintar.
 *
 * Todas tocan `updatedAt`, que es lo que decide qué versión gana al
 * importar un archivo o, en la fase 4, al sincronizar.
 */

export function createWorkout(date: LocalDate, at: Instant): Workout {
  return { id: newWorkoutId(), date, exercises: [], createdAt: at, updatedAt: at };
}

/**
 * Añade un ejercicio. El rango de repeticiones se hereda de la última vez
 * que se hizo, si la hubo, porque es una preferencia de quien entrena, no
 * de la sesión.
 */
export function addExercise(
  workout: Workout,
  exercise: ExerciseSnapshot,
  at: Instant,
  previousRange?: RepRange,
): Workout {
  const performed: PerformedExercise = {
    id: newPerformedExerciseId(),
    exercise,
    repRange: previousRange ?? defaultRepRange(exercise.mechanic),
    sets: [],
  };
  return { ...workout, exercises: [...workout.exercises, performed], updatedAt: at };
}

export function removeExercise(workout: Workout, id: PerformedExerciseId, at: Instant): Workout {
  return {
    ...workout,
    exercises: workout.exercises.filter((performed) => performed.id !== id),
    updatedAt: at,
  };
}

function updateExercise(
  workout: Workout,
  id: PerformedExerciseId,
  at: Instant,
  change: (performed: PerformedExercise) => PerformedExercise,
): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((performed) =>
      performed.id === id ? change(performed) : performed,
    ),
    updatedAt: at,
  };
}

export interface NewSet {
  readonly kind: SetKind;
  readonly load: Grams;
  readonly reps: number;
  readonly rir?: number;
}

/** Registra una serie terminada ahora (`at`): de ahí sale el descanso de la siguiente. */
export function addSet(
  workout: Workout,
  id: PerformedExerciseId,
  set: NewSet,
  at: Instant,
): Workout {
  assertValidSet(set);
  const created: WorkoutSet = {
    id: newWorkoutSetId(),
    kind: set.kind,
    load: set.load,
    reps: set.reps,
    ...(set.rir !== undefined ? { rir: set.rir } : {}),
    completedAt: at,
  };
  return updateExercise(workout, id, at, (performed) => ({
    ...performed,
    sets: [...performed.sets, created],
  }));
}

export function removeSet(
  workout: Workout,
  id: PerformedExerciseId,
  setId: WorkoutSetId,
  at: Instant,
): Workout {
  return updateExercise(workout, id, at, (performed) => ({
    ...performed,
    sets: performed.sets.filter((set) => set.id !== setId),
  }));
}

export function setRepRange(
  workout: Workout,
  id: PerformedExerciseId,
  range: RepRange,
  at: Instant,
): Workout {
  assertValidRepRange(range);
  return updateExercise(workout, id, at, (performed) => ({ ...performed, repRange: range }));
}

export function renameWorkout(workout: Workout, title: string, at: Instant): Workout {
  const trimmed = title.trim();
  const { title: _old, ...rest } = workout;
  return { ...rest, ...(trimmed === '' ? {} : { title: trimmed }), updatedAt: at };
}

/** El instante de la última serie registrada en la sesión: el punto de partida del temporizador. */
export function lastSetCompletedAt(workout: Workout): Instant | undefined {
  let latest: Instant | undefined;
  for (const performed of workout.exercises) {
    for (const set of performed.sets) {
      if (latest === undefined || set.completedAt > latest) {
        latest = set.completedAt;
      }
    }
  }
  return latest;
}
