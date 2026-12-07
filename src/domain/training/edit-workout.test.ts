import { describe, expect, it } from 'vitest';

import { instant, localDate } from '@/domain/time/local-date';
import {
  addExercise,
  addSet,
  createWorkout,
  lastSetCompletedAt,
  removeExercise,
  removeSet,
  renameWorkout,
  setRepRange,
} from '@/domain/training/edit-workout';
import { BENCH, PULL_UP } from '@/domain/training/training-test-helpers';
import { kilogramsToGrams } from '@/domain/units/units';

/** El primer ejercicio, o un fallo claro si no lo hay (evita `!` en los tests). */
function first<T>(list: readonly T[]): T {
  const [head] = list;
  if (head === undefined) {
    throw new Error('lista vacía');
  }
  return head;
}

const T0 = instant('2026-12-07T18:00:00.000Z');
const T1 = instant('2026-12-07T18:02:00.000Z');
const T2 = instant('2026-12-07T18:04:30.000Z');

describe('editar una sesión', () => {
  it('añadir un ejercicio usa el rango por defecto o el heredado', () => {
    const empty = createWorkout(localDate('2026-12-07'), T0);
    const withBench = addExercise(empty, BENCH, T1);
    expect(withBench.exercises[0]?.repRange).toEqual({ min: 6, max: 10 });
    expect(withBench.updatedAt).toBe(T1);
    // La sesión original no cambia: las funciones no mutan
    expect(empty.exercises).toHaveLength(0);

    const inherited = addExercise(empty, PULL_UP, T1, { min: 5, max: 8 });
    expect(inherited.exercises[0]?.repRange).toEqual({ min: 5, max: 8 });
  });

  it('registra y borra series, y la última serie marca el temporizador', () => {
    let workout = addExercise(createWorkout(localDate('2026-12-07'), T0), BENCH, T0);
    const performedId = first(workout.exercises).id;
    workout = addSet(
      workout,
      performedId,
      { kind: 'working', load: kilogramsToGrams(100), reps: 8, rir: 2 },
      T1,
    );
    workout = addSet(
      workout,
      performedId,
      { kind: 'working', load: kilogramsToGrams(100), reps: 7 },
      T2,
    );
    expect(workout.exercises[0]?.sets.map((set) => set.reps)).toEqual([8, 7]);
    expect(workout.exercises[0]?.sets[1]).not.toHaveProperty('rir');
    expect(lastSetCompletedAt(workout)).toBe(T2);

    const firstSet = first(first(workout.exercises).sets);
    workout = removeSet(workout, performedId, firstSet.id, T2);
    expect(workout.exercises[0]?.sets).toHaveLength(1);

    workout = removeExercise(workout, performedId, T2);
    expect(workout.exercises).toHaveLength(0);
    expect(lastSetCompletedAt(workout)).toBeUndefined();
  });

  it('rechaza series y rangos imposibles', () => {
    const workout = addExercise(createWorkout(localDate('2026-12-07'), T0), BENCH, T0);
    const id = first(workout.exercises).id;
    expect(() =>
      addSet(workout, id, { kind: 'working', load: kilogramsToGrams(100), reps: 0 }, T1),
    ).toThrow();
    expect(() =>
      addSet(workout, id, { kind: 'working', load: kilogramsToGrams(100), reps: 5, rir: 11 }, T1),
    ).toThrow();
    expect(() => setRepRange(workout, id, { min: 12, max: 8 }, T1)).toThrow();
  });

  it('un título vacío se quita en vez de guardarse vacío', () => {
    const named = renameWorkout(createWorkout(localDate('2026-12-07'), T0), ' Pierna ', T1);
    expect(named.title).toBe('Pierna');
    expect(renameWorkout(named, '  ', T2)).not.toHaveProperty('title');
  });
});
