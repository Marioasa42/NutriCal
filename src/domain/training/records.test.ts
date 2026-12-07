import { describe, expect, it } from 'vitest';

import { suggestNextSession } from '@/domain/training/progression';
import {
  estimateOneRepMax,
  exerciseHistory,
  personalRecords,
  recordsBrokenBy,
} from '@/domain/training/records';
import { aSet, aWorkout, BENCH, performed, PULL_UP } from '@/domain/training/training-test-helpers';
import { kilogramsToGrams } from '@/domain/units/units';

describe('estimateOneRepMax (Epley)', () => {
  it('carga × (1 + reps / 30)', () => {
    // 100 kg × 10 → 133,33 kg
    expect(estimateOneRepMax(kilogramsToGrams(100), 10)).toBeCloseTo(133_333.33, 1);
  });

  it('con una repetición, el 1RM es la carga', () => {
    expect(estimateOneRepMax(kilogramsToGrams(140), 1)).toBe(140_000);
  });

  it('no estima por encima de 12 repeticiones ni sin carga', () => {
    expect(estimateOneRepMax(kilogramsToGrams(60), 13)).toBeUndefined();
    expect(estimateOneRepMax(kilogramsToGrams(0), 5)).toBeUndefined();
  });
});

describe('historial y marcas', () => {
  const workouts = [
    aWorkout('2026-12-10', [performed(BENCH, [aSet(105, 5), aSet(100, 8)])]),
    aWorkout('2026-12-03', [
      performed(BENCH, [aSet(110, 2, { kind: 'warmup' }), aSet(100, 6), aSet(100, 6)]),
    ]),
    aWorkout('2026-12-05', [performed(PULL_UP, [aSet(0, 12)])]),
  ];

  it('el historial de un ejercicio va de lo más antiguo a lo más reciente', () => {
    const history = exerciseHistory(workouts, BENCH.id);
    expect(history.map((entry) => entry.date)).toEqual(['2026-12-03', '2026-12-10']);
  });

  it('las marcas ignoran el calentamiento', () => {
    const records = personalRecords(exerciseHistory(workouts, BENCH.id));
    // El calentamiento de 110 kg no cuenta como carga máxima
    expect(records.heaviestLoad?.value).toBe(105_000);
    expect(records.heaviestLoad?.date).toBe('2026-12-10');
    // 100 × 8: 100 × (1 + 8/30) = 126,67 kg > 105 × (1 + 5/30) = 122,5 kg
    expect(records.bestOneRepMax?.value).toBeCloseTo(126_666.67, 1);
    expect(records.bestSetVolume?.value).toBe(800_000);
    // 525 + 800 kg el día 10 frente a 1200 el día 3
    expect(records.bestSessionTonnage).toEqual({ value: 1_325_000, date: '2026-12-10' });
  });

  it('sin carga externa, la única marca es de repeticiones', () => {
    const records = personalRecords(exerciseHistory(workouts, PULL_UP.id));
    expect(records.heaviestLoad).toBeUndefined();
    expect(records.mostReps).toEqual({ reps: 12, date: '2026-12-05' });
  });
});

describe('recordsBrokenBy', () => {
  const previous = personalRecords(
    exerciseHistory([aWorkout('2026-12-03', [performed(BENCH, [aSet(100, 6)])])], BENCH.id),
  );

  it('detecta carga, 1RM estimado y volumen de serie', () => {
    expect(recordsBrokenBy(aSet(102.5, 6), previous)).toEqual(['load', 'oneRepMax', 'setVolume']);
    expect(recordsBrokenBy(aSet(100, 7), previous)).toEqual(['oneRepMax', 'setVolume']);
  });

  it('igualar no es batir, y el calentamiento nunca es marca', () => {
    expect(recordsBrokenBy(aSet(100, 6), previous)).toEqual([]);
    expect(recordsBrokenBy(aSet(150, 6, { kind: 'warmup' }), previous)).toEqual([]);
  });

  it('la primera vez no hay marca que batir', () => {
    expect(recordsBrokenBy(aSet(100, 6), {})).toEqual([]);
  });
});

describe('suggestNextSession (doble progresión)', () => {
  const range = { min: 6, max: 10 };

  it('primera vez: no hay nada que sugerir', () => {
    expect(suggestNextSession(undefined, range)).toEqual({ kind: 'firstTime' });
  });

  it('todas las series en el techo: sube la carga y vuelve al suelo del rango', () => {
    const last = performed(BENCH, [aSet(100, 10), aSet(100, 10), aSet(100, 11)]);
    expect(suggestNextSession(last, range)).toEqual({
      kind: 'increaseLoad',
      load: 102_500,
      targetReps: 6,
    });
  });

  it('si alguna serie no llegó, misma carga y una repetición más que la peor', () => {
    const last = performed(BENCH, [aSet(100, 10), aSet(100, 8), aSet(100, 7)]);
    expect(suggestNextSession(last, range)).toEqual({
      kind: 'addReps',
      load: 100_000,
      targetReps: 8,
    });
  });

  it('progresa sobre la carga principal aunque haya series descendentes', () => {
    const last = performed(BENCH, [aSet(100, 10), aSet(100, 10), aSet(80, 12)]);
    expect(suggestNextSession(last, range).kind).toBe('increaseLoad');
  });

  it('sin carga externa y en el techo: lastre o variante más difícil', () => {
    const last = performed(PULL_UP, [aSet(0, 10), aSet(0, 10)]);
    expect(suggestNextSession(last, range)).toEqual({ kind: 'bodyweightTop' });
  });
});
