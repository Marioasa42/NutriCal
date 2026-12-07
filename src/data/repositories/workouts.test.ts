import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { NutriCalDatabase } from '@/data/db';
import { createWorkoutRepository } from '@/data/repositories/workouts';
import { localDate } from '@/domain/time/local-date';
import { aSet, aWorkout, BENCH, performed } from '@/domain/training/training-test-helpers';

describe('createWorkoutRepository', () => {
  let database: NutriCalDatabase;
  let workouts: ReturnType<typeof createWorkoutRepository>;

  beforeEach(async () => {
    database = new NutriCalDatabase(`test-${crypto.randomUUID()}`);
    await database.open();
    workouts = createWorkoutRepository(database);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('lee por rango de fechas, ambos extremos incluidos, sin las borradas', async () => {
    const sunday = aWorkout('2026-12-06', [performed(BENCH, [aSet(100, 8)])]);
    const monday = aWorkout('2026-12-07', [performed(BENCH, [aSet(100, 8)])]);
    const nextMonday = aWorkout('2026-12-14', [performed(BENCH, [aSet(100, 8)])]);
    const deleted = aWorkout('2026-12-10', [performed(BENCH, [aSet(100, 8)])]);
    for (const workout of [sunday, monday, nextMonday, deleted]) {
      await workouts.save(workout);
    }
    await workouts.remove(deleted.id);

    const week = await workouts.between(localDate('2026-12-07'), localDate('2026-12-13'));
    expect(week.map((workout) => workout.id)).toEqual([monday.id]);
    expect(await workouts.byId(deleted.id)).toBeUndefined();
    expect(await workouts.allIncludingDeleted()).toHaveLength(4);
  });

  it('guarda las series dentro de la sesión, tal cual', async () => {
    const workout = aWorkout('2026-12-07', [
      performed(BENCH, [aSet(60, 10, { kind: 'warmup' }), aSet(100, 8, { rir: 1 })]),
    ]);
    await workouts.save(workout);
    expect(await workouts.byId(workout.id)).toEqual(workout);
  });
});
