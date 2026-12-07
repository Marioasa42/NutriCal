import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { loadExerciseCatalog } from '@/data/exercise-catalog';
import { workoutRepository } from '@/data/repositories/workouts';
import type { WorkoutId } from '@/domain/identity/ids';
import type { LocalDate } from '@/domain/time/local-date';
import type { Workout } from '@/domain/training/workout';

/**
 * Consultas del gimnasio. Mismas reglas que el resto de `queries.ts` del
 * proyecto: `networkMode: 'always'` porque todo es local (una consulta a
 * Dexie no debe "pausarse" por estar sin conexión) y las mutaciones
 * invalidan en vez de escribir la caché a mano.
 */
export const gymKeys = {
  catalog: ['static', 'exerciseCatalog'] as const,
  workouts: ['db', 'workouts'] as const,
  all: () => ['db', 'workouts', 'all'] as const,
  between: (start: LocalDate, end: LocalDate) => ['db', 'workouts', 'between', start, end] as const,
  byId: (id: WorkoutId) => ['db', 'workouts', 'byId', id] as const,
};

const LOCAL = { networkMode: 'always' } as const;

/** El catálogo es estático: se carga una vez por sesión y no caduca. */
export function useExerciseCatalog() {
  return useQuery({
    queryKey: gymKeys.catalog,
    queryFn: loadExerciseCatalog,
    staleTime: Infinity,
    gcTime: Infinity,
    ...LOCAL,
  });
}

export function useAllWorkouts() {
  return useQuery({ queryKey: gymKeys.all(), queryFn: () => workoutRepository.all(), ...LOCAL });
}

export function useWorkoutsBetween(start: LocalDate, end: LocalDate) {
  return useQuery({
    queryKey: gymKeys.between(start, end),
    queryFn: () => workoutRepository.between(start, end),
    ...LOCAL,
  });
}

export function useWorkout(id: WorkoutId) {
  return useQuery({
    queryKey: gymKeys.byId(id),
    queryFn: async () => (await workoutRepository.byId(id)) ?? null,
    ...LOCAL,
  });
}

/**
 * Guardar una sesión. Escribe la caché de esa sesión de inmediato además de
 * invalidar: cada serie registrada es un guardado, y sin esto la pantalla
 * parpadearía entre el estado anterior y el nuevo mientras Dexie responde.
 * Lo que se escribe es exactamente lo que se acaba de guardar, así que no
 * hay riesgo de enseñar algo que no esté en disco.
 */
export function useSaveWorkout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (workout: Workout) => {
      await workoutRepository.save(workout);
      return workout;
    },
    onSuccess: async (workout) => {
      client.setQueryData(gymKeys.byId(workout.id), workout);
      await client.invalidateQueries({ queryKey: gymKeys.workouts });
    },
    ...LOCAL,
  });
}

export function useRemoveWorkout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: WorkoutId) => workoutRepository.remove(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: gymKeys.workouts });
    },
    ...LOCAL,
  });
}
