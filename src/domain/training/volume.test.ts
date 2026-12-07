import { describe, expect, it } from 'vitest';

import { localDate } from '@/domain/time/local-date';
import { aSet, aWorkout, BENCH, performed, PULL_UP } from '@/domain/training/training-test-helpers';
import {
  exerciseTonnage,
  isHardSet,
  setsByMuscle,
  trainingDaysByMuscle,
  weekContaining,
  workoutTonnage,
} from '@/domain/training/volume';
import { DEFAULT_TRAINING_TARGETS, volumeStatus } from '@/domain/training/targets';
import { restBeforeEachSet } from '@/domain/training/workout';

describe('tonelaje', () => {
  it('suma carga × repeticiones de las series de trabajo, en gramos', () => {
    const bench = performed(BENCH, [
      aSet(60, 10, { kind: 'warmup' }),
      aSet(100, 8),
      aSet(100, 7),
      aSet(90, 10),
    ]);
    // 800 + 700 + 900 kg = 2400 kg; el calentamiento no cuenta
    expect(exerciseTonnage(bench)).toBe(2_400_000);
  });

  it('el tonelaje de la sesión suma el de todos sus ejercicios', () => {
    const workout = aWorkout('2026-12-07', [
      performed(BENCH, [aSet(100, 5)]),
      performed(PULL_UP, [aSet(10, 8), aSet(0, 12)]),
    ]);
    // 500 + 80 + 0 kg
    expect(workoutTonnage(workout)).toBe(580_000);
  });
});

describe('isHardSet', () => {
  it('cuenta las series de trabajo a 4 RIR o menos, y las que no tienen RIR anotada', () => {
    expect(isHardSet(aSet(100, 8, { rir: 0 }))).toBe(true);
    expect(isHardSet(aSet(100, 8, { rir: 4 }))).toBe(true);
    expect(isHardSet(aSet(100, 8))).toBe(true);
    expect(isHardSet(aSet(100, 8, { rir: 5 }))).toBe(false);
    expect(isHardSet(aSet(60, 8, { kind: 'warmup', rir: 0 }))).toBe(false);
  });
});

describe('setsByMuscle', () => {
  it('cuenta 1 serie para el músculo principal y 0,5 para los secundarios', () => {
    const tally = setsByMuscle([
      aWorkout('2026-12-07', [
        performed(BENCH, [aSet(100, 8), aSet(100, 8), aSet(100, 8, { rir: 6 })]),
      ]),
      aWorkout('2026-12-09', [performed(PULL_UP, [aSet(0, 10), aSet(0, 9)])]),
    ]);
    expect(tally.chest).toBe(2);
    expect(tally.triceps).toBe(1);
    expect(tally.shoulders).toBe(1);
    expect(tally.lats).toBe(2);
    expect(tally.biceps).toBe(1);
    expect(tally.quadriceps).toBe(0);
  });
});

describe('trainingDaysByMuscle', () => {
  it('un día cuenta si el músculo recibió al menos 1 serie efectiva (fraccionaria)', () => {
    const days = trainingDaysByMuscle([
      aWorkout('2026-12-07', [performed(BENCH, [aSet(100, 8), aSet(100, 8)])]),
      // Mañana y tarde del mismo día: sigue siendo un día
      aWorkout('2026-12-07', [performed(BENCH, [aSet(80, 10)])], '2026-12-07T20:00:00.000Z'),
      aWorkout('2026-12-10', [performed(BENCH, [aSet(100, 8)])]),
    ]);
    expect(days.chest).toBe(2);
    // Tríceps: el día 7 suma 1,5 series indirectas (cuenta) y el 10 solo 0,5 (no)
    expect(days.triceps).toBe(1);
  });
});

describe('weekContaining', () => {
  it('con lunes como primer día', () => {
    // 2026-12-07 es lunes
    expect(weekContaining(localDate('2026-12-07'), 'monday')).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
    });
    expect(weekContaining(localDate('2026-12-13'), 'monday')).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
    });
  });

  it('con domingo como primer día', () => {
    expect(weekContaining(localDate('2026-12-07'), 'sunday')).toEqual({
      start: '2026-12-06',
      end: '2026-12-12',
    });
  });

  it('cruza meses y años sin desplazarse', () => {
    expect(weekContaining(localDate('2027-01-01'), 'monday')).toEqual({
      start: '2026-12-28',
      end: '2027-01-03',
    });
  });
});

describe('volumeStatus', () => {
  it('compara con el rango de 10-20 series por defecto', () => {
    expect(volumeStatus(0, DEFAULT_TRAINING_TARGETS)).toBe('none');
    expect(volumeStatus(9.5, DEFAULT_TRAINING_TARGETS)).toBe('below');
    expect(volumeStatus(10, DEFAULT_TRAINING_TARGETS)).toBe('within');
    expect(volumeStatus(20, DEFAULT_TRAINING_TARGETS)).toBe('within');
    expect(volumeStatus(21, DEFAULT_TRAINING_TARGETS)).toBe('above');
  });
});

describe('restBeforeEachSet', () => {
  it('deriva el descanso de cuándo terminó cada serie, e ignora huecos absurdos', () => {
    const rest = restBeforeEachSet([
      aSet(100, 8, { at: '2026-12-07T18:00:00.000Z' }),
      aSet(100, 8, { at: '2026-12-07T18:02:30.000Z' }),
      aSet(100, 8, { at: '2026-12-07T18:40:00.000Z' }),
    ]);
    expect(rest).toEqual([undefined, 150, undefined]);
  });
});
