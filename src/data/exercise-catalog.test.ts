import { describe, expect, it } from 'vitest';

import { parseCatalog } from '@/data/exercise-catalog';
import catalogJson from '@/data/exercise-catalog.json';
import { filterCatalog, rankByMuscle } from '@/domain/training/catalog-search';
import { MUSCLE_GROUPS } from '@/domain/training/exercise';

const catalog = parseCatalog(catalogJson);

describe('el catálogo generado', () => {
  it('trae los 880 ejercicios, válidos y con nombre en español', () => {
    expect(catalog).toHaveLength(880);
    expect(new Set(catalog.map((exercise) => exercise.id)).size).toBe(880);
  });

  it('cubre todos los grupos musculares', () => {
    for (const muscle of MUSCLE_GROUPS) {
      expect(
        catalog.some((exercise) => exercise.primaryMuscles.includes(muscle)),
        muscle,
      ).toBe(true);
    }
  });
});

describe('filterCatalog', () => {
  it('busca sin tildes, en cualquier orden y en los dos idiomas', () => {
    const spanish = filterCatalog(catalog, { text: 'banca mancuernas' }).map((e) => e.id);
    expect(spanish).toContain('Dumbbell_Bench_Press');
    const english = filterCatalog(catalog, { text: 'dumbbell bench press' }).map((e) => e.id);
    expect(english).toContain('Dumbbell_Bench_Press');
    expect(filterCatalog(catalog, { text: 'ZANCADA' }).length).toBeGreaterThan(5);
  });

  it('combina músculo, material y categoría', () => {
    const results = filterCatalog(catalog, {
      muscle: 'quadriceps',
      equipment: 'barbell',
      category: 'strength',
    });
    expect(results.length).toBeGreaterThan(0);
    for (const exercise of results) {
      expect(exercise.equipment).toBe('barbell');
      expect(exercise.category).toBe('strength');
    }
  });

  it('pone primero los ejercicios donde el músculo es principal', () => {
    const ranked = rankByMuscle(filterCatalog(catalog, { muscle: 'triceps' }), 'triceps');
    const firstIndirect = ranked.findIndex((e) => !e.primaryMuscles.includes('triceps'));
    const lastDirect = ranked.findLastIndex((e) => e.primaryMuscles.includes('triceps'));
    expect(lastDirect).toBeLessThan(firstIndirect);
  });
});
