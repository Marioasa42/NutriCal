import { db, type NutriCalDatabase } from '@/data/db';
import { ALIVE, fromStored, toStored } from '@/data/stored';
import { asDeleted } from '@/data/tombstone';
import type { WorkoutId } from '@/domain/identity/ids';
import { now, type Instant, type LocalDate } from '@/domain/time/local-date';
import type { Workout } from '@/domain/training/workout';

/**
 * Sesiones de gimnasio (D-061). Mismas reglas que el resto de repositorios:
 * las lecturas excluyen las lápidas por índice y borrar es escribir una
 * lápida, nunca eliminar la fila.
 */
export function createWorkoutRepository(database: NutriCalDatabase) {
  return {
    async save(workout: Workout): Promise<void> {
      await database.workouts.put(toStored(workout));
    },

    async byId(id: WorkoutId): Promise<Workout | undefined> {
      const stored = await database.workouts.get(id);
      if (stored?.isDeleted !== ALIVE) {
        return undefined;
      }
      return fromStored(stored);
    },

    /** Las sesiones entre dos fechas, ambas incluidas, de la más antigua a la más reciente. */
    async between(start: LocalDate, end: LocalDate): Promise<readonly Workout[]> {
      const stored = await database.workouts
        .where('[isDeleted+date]')
        .between([ALIVE, start], [ALIVE, end], true, true)
        .toArray();
      return stored.map(fromStored).sort(chronological);
    },

    /** Todas las sesiones vivas. Lo usan el historial y las marcas de cada ejercicio. */
    async all(): Promise<readonly Workout[]> {
      const stored = await database.workouts.where('isDeleted').equals(ALIVE).toArray();
      return stored.map(fromStored).sort(chronological);
    },

    /** Uso exclusivo de la exportación (D-006, D-056). */
    async allIncludingDeleted(): Promise<readonly Workout[]> {
      const stored = await database.workouts.toArray();
      return stored.map(fromStored).sort(chronological);
    },

    async remove(id: WorkoutId, at: Instant = now()): Promise<void> {
      const stored = await database.workouts.get(id);
      if (stored === undefined) {
        return;
      }
      await database.workouts.put(toStored(asDeleted(fromStored(stored), at)));
    },
  };
}

const chronological = (a: Workout, b: Workout): number =>
  a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

export const workoutRepository = createWorkoutRepository(db);
