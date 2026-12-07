#!/usr/bin/env node
/**
 * Genera `src/data/exercise-catalog.json` a partir de free-exercise-db (D-061).
 *
 * Uso:  node scripts/build-exercise-catalog.mjs [ruta-local-a-exercises.json]
 *
 * Sin argumento, descarga `dist/exercises.json` del commit fijado en
 * `SOURCE_COMMIT`. Fijar el commit, y no `main`, hace que regenerar el
 * catálogo dé siempre el mismo resultado y que las URL de las imágenes
 * (que usan ese mismo commit) no cambien por debajo.
 *
 * No se ejecuta durante `npm run build`: el JSON generado se versiona, así
 * que el despliegue no depende de que GitHub responda.
 *
 * Fuente: https://github.com/yuhonas/free-exercise-db — Unlicense (dominio
 * público). Los nombres en español salen de `exercise-catalog/names-es.json`,
 * traducidos a mano; si falta alguno, el script falla en vez de dejar un
 * nombre en inglés escondido.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE_COMMIT = '1932bd844ae839ec2d9bcdc95be43f49636ee0d4';
const SOURCE_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${SOURCE_COMMIT}/dist/exercises.json`;

const here = dirname(fileURLToPath(import.meta.url));
const OUTPUT = join(here, '..', 'src', 'data', 'exercise-catalog.json');
const NAMES_ES = JSON.parse(readFileSync(join(here, 'exercise-catalog', 'names-es.json'), 'utf-8'));

const MUSCLES = {
  abdominals: 'abdominals',
  abductors: 'abductors',
  adductors: 'adductors',
  biceps: 'biceps',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearms',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  lats: 'lats',
  'lower back': 'lowerBack',
  'middle back': 'middleBack',
  neck: 'neck',
  quadriceps: 'quadriceps',
  shoulders: 'shoulders',
  traps: 'traps',
  triceps: 'triceps',
};

const EQUIPMENT = {
  barbell: 'barbell',
  dumbbell: 'dumbbell',
  kettlebells: 'kettlebells',
  cable: 'cable',
  machine: 'machine',
  'e-z curl bar': 'ezCurlBar',
  bands: 'bands',
  'body only': 'bodyOnly',
  'medicine ball': 'medicineBall',
  'exercise ball': 'exerciseBall',
  'foam roll': 'foamRoll',
  other: 'other',
};

const CATEGORIES = {
  strength: 'strength',
  powerlifting: 'powerlifting',
  'olympic weightlifting': 'olympicWeightlifting',
  strongman: 'strongman',
  plyometrics: 'plyometrics',
  cardio: 'cardio',
  stretching: 'stretching',
};

function mapped(table, value, what, id) {
  const result = table[value];
  if (result === undefined) {
    throw new Error(`${id}: ${what} desconocido "${value}"`);
  }
  return result;
}

async function loadSource() {
  const localPath = process.argv[2];
  if (localPath !== undefined) {
    return JSON.parse(readFileSync(localPath, 'utf-8'));
  }
  const response = await fetch(SOURCE_URL);
  if (!response.ok) {
    throw new Error(`No se pudo descargar ${SOURCE_URL}: ${response.status}`);
  }
  return response.json();
}

const source = await loadSource();

const catalog = source
  .map((exercise) => {
    const name = NAMES_ES[exercise.name];
    if (name === undefined) {
      throw new Error(`Falta la traducción de "${exercise.name}" en names-es.json`);
    }
    const primaryMuscles = exercise.primaryMuscles.map((m) =>
      mapped(MUSCLES, m, 'músculo', exercise.id),
    );
    return {
      id: exercise.id,
      name,
      nameEn: exercise.name,
      primaryMuscles,
      secondaryMuscles: exercise.secondaryMuscles
        .map((m) => mapped(MUSCLES, m, 'músculo', exercise.id))
        .filter((m) => !primaryMuscles.includes(m)),
      // Sin material indicado en la fuente: casi siempre estiramientos o
      // ejercicios sin nada, pero no se puede afirmar, así que va a "otro".
      equipment: mapped(EQUIPMENT, exercise.equipment ?? 'other', 'material', exercise.id),
      category: mapped(CATEGORIES, exercise.category, 'categoría', exercise.id),
      ...(exercise.mechanic === null ? {} : { mechanic: exercise.mechanic }),
      level: exercise.level,
      imageCount: exercise.images.length,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

const unused = Object.keys(NAMES_ES).filter((en) => !source.some((e) => e.name === en));
if (unused.length > 0) {
  console.warn(`Traducciones sin ejercicio en la fuente: ${unused.join(', ')}`);
}

writeFileSync(OUTPUT, `${JSON.stringify(catalog, null, 0)}\n`);
console.log(`${catalog.length} ejercicios escritos en ${OUTPUT}`);
