/**
 * Dónde están las fotos de cada ejercicio (D-064).
 *
 * Se sirven desde jsDelivr, que es una CDN pública de los repositorios de
 * GitHub, fijadas al mismo commit que generó el catálogo
 * (`scripts/build-exercise-catalog.mjs`). Fijar el commit hace que una URL
 * sea inmutable: lo que el service worker guarde en caché no puede quedarse
 * obsoleto. Las ~1750 fotos (~66 MB) no entran en el repositorio ni en la
 * compilación: solo se descargan las de los ejercicios que se abren.
 */
export const EXERCISE_IMAGES_COMMIT = '1932bd844ae839ec2d9bcdc95be43f49636ee0d4';

export const EXERCISE_IMAGES_ORIGIN = 'https://cdn.jsdelivr.net';

export function exerciseImageUrl(id: string, frame: 0 | 1): string {
  return `${EXERCISE_IMAGES_ORIGIN}/gh/yuhonas/free-exercise-db@${EXERCISE_IMAGES_COMMIT}/exercises/${id}/${frame}.jpg`;
}
