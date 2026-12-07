import type {
  CatalogExercise,
  Equipment,
  ExerciseCategory,
  MuscleGroup,
} from '@/domain/training/exercise';
import { normalizeForSearch } from '@contracts/text';

/**
 * Filtrar el catálogo de ejercicios. Todo ocurre en memoria: son 880
 * entradas, y buscar en local es lo que permite que el gimnasio funcione
 * entero sin conexión (decisión 5 del proyecto).
 */
export interface CatalogFilter {
  readonly text?: string;
  readonly muscle?: MuscleGroup;
  readonly equipment?: Equipment;
  readonly category?: ExerciseCategory;
}

/**
 * Cada palabra buscada tiene que aparecer en el nombre en español o en el
 * original en inglés, en cualquier orden: "banca mancuernas" encuentra
 * "Press de banca con mancuernas", y "bench" también.
 */
function matchesText(exercise: CatalogExercise, words: readonly string[]): boolean {
  if (words.length === 0) {
    return true;
  }
  const haystack = normalizeForSearch(`${exercise.name} ${exercise.nameEn}`);
  return words.every((word) => haystack.includes(word));
}

export function filterCatalog(
  catalog: readonly CatalogExercise[],
  filter: CatalogFilter,
): readonly CatalogExercise[] {
  const words = normalizeForSearch(filter.text ?? '')
    .split(' ')
    .filter((word) => word !== '');

  return catalog.filter(
    (exercise) =>
      (filter.muscle === undefined ||
        exercise.primaryMuscles.includes(filter.muscle) ||
        exercise.secondaryMuscles.includes(filter.muscle)) &&
      (filter.equipment === undefined || exercise.equipment === filter.equipment) &&
      (filter.category === undefined || exercise.category === filter.category) &&
      matchesText(exercise, words),
  );
}

/**
 * Orden de los resultados: primero los que trabajan el músculo filtrado como
 * PRINCIPAL, después los que lo trabajan de forma indirecta. Dentro de cada
 * grupo se respeta el orden alfabético del catálogo.
 */
export function rankByMuscle(
  results: readonly CatalogExercise[],
  muscle: MuscleGroup | undefined,
): readonly CatalogExercise[] {
  if (muscle === undefined) {
    return results;
  }
  const direct = results.filter((exercise) => exercise.primaryMuscles.includes(muscle));
  const indirect = results.filter((exercise) => !exercise.primaryMuscles.includes(muscle));
  return [...direct, ...indirect];
}
