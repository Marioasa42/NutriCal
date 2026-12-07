import type { Brand } from '@/domain/brand';
import { invariant } from '@/shared/lib/invariant';

/**
 * El catálogo de ejercicios de gimnasio (D-061).
 *
 * Sale de free-exercise-db (dominio público, Unlicense), normalizado por
 * `scripts/build-exercise-catalog.mjs`. A diferencia de los alimentos, el
 * catálogo no se guarda en Dexie: es un dato estático que viaja con la
 * aplicación, igual que `reference-intakes.ts`.
 */

/**
 * Grupos musculares. `as const` convierte el array en una tupla de literales,
 * y `(typeof MUSCLE_GROUPS)[number]` saca de ella la unión de sus elementos:
 * la lista y el tipo no pueden desincronizarse porque el tipo SALE de la lista.
 */
export const MUSCLE_GROUPS = [
  'chest',
  'shoulders',
  'triceps',
  'biceps',
  'forearms',
  'lats',
  'middleBack',
  'traps',
  'lowerBack',
  'abdominals',
  'quadriceps',
  'hamstrings',
  'glutes',
  'adductors',
  'abductors',
  'calves',
  'neck',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'kettlebells',
  'cable',
  'machine',
  'ezCurlBar',
  'bands',
  'bodyOnly',
  'medicineBall',
  'exerciseBall',
  'foamRoll',
  'other',
] as const;

export type Equipment = (typeof EQUIPMENT)[number];

export const EXERCISE_CATEGORIES = [
  'strength',
  'powerlifting',
  'olympicWeightlifting',
  'strongman',
  'plyometrics',
  'cardio',
  'stretching',
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export type Mechanic = 'compound' | 'isolation';
export type ExerciseLevel = 'beginner' | 'intermediate' | 'expert';

/**
 * Identificador de un ejercicio del catálogo. NO es un UUID: es el nombre
 * estable que le da la fuente (`Barbell_Full_Squat`). La decisión 4 del
 * proyecto pide UUID para lo que crea el cliente; esto no lo crea el cliente,
 * lo trae el catálogo, y conservar su clave es lo que permite enlazar con sus
 * imágenes.
 */
export type ExerciseId = Brand<string, 'ExerciseId'>;

const EXERCISE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export function exerciseId(value: string): ExerciseId {
  invariant(EXERCISE_ID_PATTERN.test(value), `exerciseId: identificador no válido "${value}"`);
  return value as ExerciseId;
}

export interface CatalogExercise {
  readonly id: ExerciseId;
  /** Nombre en español. */
  readonly name: string;
  /** Nombre original en inglés, también buscable: es el que se oye en muchos gimnasios. */
  readonly nameEn: string;
  readonly primaryMuscles: readonly MuscleGroup[];
  readonly secondaryMuscles: readonly MuscleGroup[];
  readonly equipment: Equipment;
  readonly category: ExerciseCategory;
  readonly mechanic?: Mechanic;
  readonly level: ExerciseLevel;
  /** Cuántas fotos tiene en la fuente: 2 permiten animarlo alternándolas, 0 no. */
  readonly imageCount: number;
}

/**
 * La parte del ejercicio que se copia dentro de cada sesión registrada.
 *
 * Es la misma idea que la instantánea de nutrientes (decisión 2 del
 * proyecto): si una versión futura del catálogo corrige los músculos de un
 * ejercicio, las series de marzo tienen que seguir contando para los músculos
 * que se contaron en marzo.
 */
export interface ExerciseSnapshot {
  readonly id: ExerciseId;
  readonly name: string;
  readonly primaryMuscles: readonly MuscleGroup[];
  readonly secondaryMuscles: readonly MuscleGroup[];
  readonly equipment: Equipment;
  readonly mechanic?: Mechanic;
}

export function snapshotOf(exercise: CatalogExercise): ExerciseSnapshot {
  return {
    id: exercise.id,
    name: exercise.name,
    primaryMuscles: exercise.primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles,
    equipment: exercise.equipment,
    ...(exercise.mechanic !== undefined ? { mechanic: exercise.mechanic } : {}),
  };
}
