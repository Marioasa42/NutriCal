import type {
  Equipment,
  ExerciseCategory,
  ExerciseLevel,
  MuscleGroup,
} from '@/domain/training/exercise';
import type { RecordKind } from '@/domain/training/records';

/**
 * Textos en español del gimnasio. Viven en la capa de presentación, igual
 * que `meal-labels.ts`: el dominio habla con identificadores en inglés.
 */
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Pecho',
  shoulders: 'Hombros',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  forearms: 'Antebrazos',
  lats: 'Dorsales',
  middleBack: 'Espalda media',
  traps: 'Trapecios',
  lowerBack: 'Lumbares',
  abdominals: 'Abdominales',
  quadriceps: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteos',
  adductors: 'Aductores',
  abductors: 'Abductores',
  calves: 'Gemelos',
  neck: 'Cuello',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Mancuernas',
  kettlebells: 'Kettlebell',
  cable: 'Polea',
  machine: 'Máquina',
  ezCurlBar: 'Barra Z',
  bands: 'Bandas',
  bodyOnly: 'Peso corporal',
  medicineBall: 'Balón medicinal',
  exerciseBall: 'Fitball',
  foamRoll: 'Rodillo',
  other: 'Otro',
};

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: 'Fuerza e hipertrofia',
  powerlifting: 'Powerlifting',
  olympicWeightlifting: 'Halterofilia',
  strongman: 'Strongman',
  plyometrics: 'Pliometría',
  cardio: 'Cardio',
  stretching: 'Estiramientos y movilidad',
};

export const LEVEL_LABELS: Record<ExerciseLevel, string> = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  expert: 'Avanzado',
};

export const RECORD_LABELS: Record<RecordKind, string> = {
  load: 'Carga máxima',
  oneRepMax: '1RM estimado',
  setVolume: 'Volumen de serie',
  reps: 'Repeticiones',
};

export function listMuscles(muscles: readonly MuscleGroup[]): string {
  return muscles.map((muscle) => MUSCLE_LABELS[muscle]).join(', ');
}
