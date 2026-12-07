import { newPerformedExerciseId, newWorkoutId, newWorkoutSetId } from '@/domain/identity/ids';
import { instant, localDate } from '@/domain/time/local-date';
import { exerciseId, type ExerciseSnapshot, type MuscleGroup } from '@/domain/training/exercise';
import type { PerformedExercise, Workout, WorkoutSet } from '@/domain/training/workout';
import { kilogramsToGrams } from '@/domain/units/units';

/**
 * Constructores pequeños para los tests del gimnasio. Viven junto al dominio
 * y no en `src/test/factories.ts` porque solo los usan estos tests.
 */

export const BENCH: ExerciseSnapshot = {
  id: exerciseId('Barbell_Bench_Press_-_Medium_Grip'),
  name: 'Press de banca con barra',
  primaryMuscles: ['chest'],
  secondaryMuscles: ['shoulders', 'triceps'],
  equipment: 'barbell',
  mechanic: 'compound',
};

export const PULL_UP: ExerciseSnapshot = {
  id: exerciseId('Pullups'),
  name: 'Dominadas',
  primaryMuscles: ['lats'],
  secondaryMuscles: ['biceps', 'middleBack'],
  equipment: 'bodyOnly',
  mechanic: 'compound',
};

export function aSet(
  kg: number,
  reps: number,
  options: { rir?: number; kind?: WorkoutSet['kind']; at?: string } = {},
): WorkoutSet {
  return {
    id: newWorkoutSetId(),
    kind: options.kind ?? 'working',
    load: kilogramsToGrams(kg),
    reps,
    ...(options.rir !== undefined ? { rir: options.rir } : {}),
    completedAt: instant(options.at ?? '2026-12-07T18:00:00.000Z'),
  };
}

export function performed(
  exercise: ExerciseSnapshot,
  sets: readonly WorkoutSet[],
  repRange = { min: 6, max: 10 },
): PerformedExercise {
  return { id: newPerformedExerciseId(), exercise, repRange, sets };
}

export function aWorkout(
  date: string,
  exercises: readonly PerformedExercise[],
  createdAt = `${date}T17:00:00.000Z`,
): Workout {
  return {
    id: newWorkoutId(),
    date: localDate(date),
    exercises,
    createdAt: instant(createdAt),
    updatedAt: instant(createdAt),
  };
}

export const muscles = (...list: MuscleGroup[]): readonly MuscleGroup[] => list;
