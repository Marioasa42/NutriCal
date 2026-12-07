import type { Equipment } from '@/domain/training/exercise';
import type { PerformedExercise, RepRange } from '@/domain/training/workout';
import { grams, kilogramsToGrams, type Grams } from '@/domain/units/units';

/**
 * Sugerencia para la próxima sesión de un ejercicio: doble progresión (D-063).
 *
 * Doble progresión: con la misma carga se suben repeticiones hasta llegar al
 * techo del rango en TODAS las series de trabajo, y entonces se sube la carga
 * y se vuelve al suelo del rango. Es la forma más sencilla de sobrecarga
 * progresiva y encaja con lo que dicen los metaanálisis citados en
 * `targets.ts` y `workout.ts`: la hipertrofia es parecida en un rango amplio
 * de repeticiones si las series van cerca del fallo, así que lo que importa
 * es seguir progresando dentro del rango elegido.
 *
 * Es una sugerencia y la pantalla la presenta así; nunca rellena nada sola.
 */
export type ProgressionSuggestion =
  | { readonly kind: 'firstTime' }
  | { readonly kind: 'increaseLoad'; readonly load: Grams; readonly targetReps: number }
  | { readonly kind: 'addReps'; readonly load: Grams; readonly targetReps: number }
  /** Sin carga externa y ya en el techo del rango: toca lastre o una variante más difícil. */
  | { readonly kind: 'bodyweightTop' };

/**
 * Incremento de carga por tipo de material, en kilos: el salto más pequeño
 * que suele existir en un gimnasio corriente (discos de 1,25 kg por lado en
 * una barra, mancuernas de 2 en 2 kg, placas de 2,5 kg en máquinas y poleas).
 */
const LOAD_INCREMENT_KG: Partial<Record<Equipment, number>> = {
  barbell: 2.5,
  ezCurlBar: 2.5,
  dumbbell: 2,
  kettlebells: 4,
  cable: 2.5,
  machine: 2.5,
};
const DEFAULT_INCREMENT_KG = 1;

export const loadIncrementFor = (equipment: Equipment): Grams =>
  kilogramsToGrams(LOAD_INCREMENT_KG[equipment] ?? DEFAULT_INCREMENT_KG);

export function suggestNextSession(
  last: PerformedExercise | undefined,
  repRange: RepRange,
): ProgressionSuggestion {
  const working = last?.sets.filter((set) => set.kind === 'working') ?? [];
  if (last === undefined || working.length === 0) {
    return { kind: 'firstTime' };
  }

  // La carga de referencia es la más alta usada en series de trabajo: si se
  // hicieron series descendentes, se progresa sobre la principal.
  const topLoad = grams(Math.max(...working.map((set) => set.load)));
  const atTopLoad = working.filter((set) => set.load === topLoad);
  const allAtCeiling = atTopLoad.every((set) => set.reps >= repRange.max);

  if (allAtCeiling) {
    if (topLoad === 0) {
      return { kind: 'bodyweightTop' };
    }
    return {
      kind: 'increaseLoad',
      load: grams(topLoad + loadIncrementFor(last.exercise.equipment)),
      targetReps: repRange.min,
    };
  }

  // Aún no: misma carga y una repetición más que la PEOR serie, sin pasar del
  // techo. Apuntar a la peor serie, no a la mejor, es lo que hace que al final
  // todas lleguen al techo y la carga pueda subir.
  const worstReps = Math.min(...atTopLoad.map((set) => set.reps));
  return {
    kind: 'addReps',
    load: topLoad,
    targetReps: Math.min(repRange.max, Math.max(repRange.min, worstReps + 1)),
  };
}
