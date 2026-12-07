import { z } from 'zod';

import {
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  exerciseId,
  MUSCLE_GROUPS,
  type CatalogExercise,
} from '@/domain/training/exercise';

/**
 * Carga del catálogo de ejercicios (D-061).
 *
 * El JSON (~240 kB, ~25 kB comprimido) se importa con `import()` dinámico:
 * Vite lo separa en su propio archivo, y así quien no abre nunca el gimnasio
 * no lo descarga al arrancar. El service worker lo precachea como cualquier
 * otro recurso de la compilación, de modo que después funciona sin conexión.
 *
 * Se valida con Zod aunque lo genere un script propio: es la frontera entre
 * un archivo de datos y el dominio con tipos con marca, y un error al
 * regenerarlo tiene que fallar aquí, con un mensaje claro, y no tres
 * pantallas más allá.
 */
const catalogSchema = z.array(
  z.object({
    id: z.string().transform((value) => exerciseId(value)),
    name: z.string().min(1),
    nameEn: z.string().min(1),
    primaryMuscles: z.array(z.enum(MUSCLE_GROUPS)),
    secondaryMuscles: z.array(z.enum(MUSCLE_GROUPS)),
    equipment: z.enum(EQUIPMENT),
    category: z.enum(EXERCISE_CATEGORIES),
    mechanic: z.enum(['compound', 'isolation']).optional(),
    level: z.enum(['beginner', 'intermediate', 'expert']),
    imageCount: z.number().int().nonnegative(),
  }),
);

export function parseCatalog(raw: unknown): readonly CatalogExercise[] {
  // Mismo cast confinado que en `import-schema.ts`: Zod infiere los opcionales
  // como `T | undefined` y el dominio usa `exactOptionalPropertyTypes`.
  return catalogSchema.parse(raw) as readonly CatalogExercise[];
}

export async function loadExerciseCatalog(): Promise<readonly CatalogExercise[]> {
  const module = await import('@/data/exercise-catalog.json');
  return parseCatalog(module.default);
}
