import type { PerformedExerciseId, WorkoutId, WorkoutSetId } from '@/domain/identity/ids';
import type { Persisted } from '@/domain/persistence/persisted';
import type { Instant, LocalDate } from '@/domain/time/local-date';
import type { ExerciseSnapshot, Mechanic } from '@/domain/training/exercise';
import type { Grams } from '@/domain/units/units';
import { invariant } from '@/shared/lib/invariant';

/**
 * Una sesión de gimnasio y sus series (D-061).
 *
 * Se guarda como UN documento con los ejercicios y las series dentro, no como
 * tres tablas. Una serie nunca se consulta sola, siempre dentro de su sesión,
 * y un documento entero es también la unidad natural de la sincronización de
 * la fase 4: dos móviles no pueden dejar una sesión a medias de distinta forma.
 */

/** Calentamiento o serie efectiva. El calentamiento no cuenta para volumen, tonelaje ni marcas. */
export type SetKind = 'warmup' | 'working';

export interface WorkoutSet {
  readonly id: WorkoutSetId;
  readonly kind: SetKind;
  /** Carga externa en gramos canónicos. 0 en un ejercicio con el propio peso corporal. */
  readonly load: Grams;
  readonly reps: number;
  /**
   * Repeticiones en reserva (RIR): cuántas más se habrían podido hacer. Es
   * opcional porque no todo el mundo la anota; sin ella, la serie cuenta como
   * efectiva (ver `isHardSet`).
   */
  readonly rir?: number;
  /** Cuándo se terminó. El descanso entre series se DERIVA de aquí, no se teclea. */
  readonly completedAt: Instant;
}

export interface RepRange {
  readonly min: number;
  readonly max: number;
}

export interface PerformedExercise {
  readonly id: PerformedExerciseId;
  readonly exercise: ExerciseSnapshot;
  /** El rango de repeticiones buscado; lo usa la sugerencia de doble progresión. */
  readonly repRange: RepRange;
  readonly sets: readonly WorkoutSet[];
  readonly note?: string;
}

export interface Workout extends Persisted {
  readonly id: WorkoutId;
  readonly date: LocalDate;
  readonly title?: string;
  readonly exercises: readonly PerformedExercise[];
  readonly note?: string;
}

/** Límites de una serie: atrapan erratas, no juzgan a nadie. */
export const MAX_REPS = 100;
export const MAX_RIR = 10;

export function assertValidSet(set: {
  readonly reps: number;
  readonly rir?: number | undefined;
}): void {
  invariant(
    Number.isInteger(set.reps) && set.reps >= 1 && set.reps <= MAX_REPS,
    `WorkoutSet: repeticiones no válidas (${set.reps})`,
  );
  if (set.rir !== undefined) {
    invariant(
      Number.isInteger(set.rir) && set.rir >= 0 && set.rir <= MAX_RIR,
      `WorkoutSet: RIR no válida (${set.rir})`,
    );
  }
}

/**
 * Rango de repeticiones por defecto según el tipo de ejercicio.
 *
 * Schoenfeld, Grgic, Ogborn y Krieger (2017), "Strength and Hypertrophy
 * Adaptations Between Low- vs. High-Load Resistance Training", J Strength
 * Cond Res 31(12):3508-3523, no encuentran diferencias de hipertrofia entre
 * cargas altas y bajas si las series se llevan cerca del fallo, y Schoenfeld
 * et al. (2021) proponen trabajar en un rango amplio de ~6 a ~30
 * repeticiones. Así que el rango es una cuestión práctica, no fisiológica:
 * algo más bajo en los multiarticulares (donde pesar más es más cómodo de
 * progresar) y algo más alto en los de aislamiento. Editable en cada sesión.
 */
export function defaultRepRange(mechanic: Mechanic | undefined): RepRange {
  if (mechanic === 'compound') {
    return { min: 6, max: 10 };
  }
  if (mechanic === 'isolation') {
    return { min: 10, max: 15 };
  }
  return { min: 8, max: 12 };
}

export function assertValidRepRange(range: RepRange): void {
  invariant(
    Number.isInteger(range.min) &&
      Number.isInteger(range.max) &&
      range.min >= 1 &&
      range.max <= MAX_REPS &&
      range.min <= range.max,
    `RepRange: rango no válido (${range.min}-${range.max})`,
  );
}

/**
 * Segundos de descanso antes de cada serie, derivados de `completedAt`.
 *
 * La primera serie no tiene descanso anterior (`undefined`). Un hueco de más
 * de 15 minutos tampoco cuenta: eso no es un descanso, es que se registró
 * tarde o se hizo otra cosa entre medias, y enseñarlo como "descanso de 47
 * minutos" sería un dato falso.
 */
export const MAX_MEANINGFUL_REST_SECONDS = 15 * 60;

export function restBeforeEachSet(sets: readonly WorkoutSet[]): readonly (number | undefined)[] {
  return sets.map((set, index) => {
    const previous = sets[index - 1];
    if (previous === undefined) {
      return undefined;
    }
    const seconds = Math.round(
      (Date.parse(set.completedAt) - Date.parse(previous.completedAt)) / 1000,
    );
    return seconds >= 0 && seconds <= MAX_MEANINGFUL_REST_SECONDS ? seconds : undefined;
  });
}
