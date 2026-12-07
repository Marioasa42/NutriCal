import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';

import { filterCatalog, rankByMuscle, type CatalogFilter } from '@/domain/training/catalog-search';
import {
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  MUSCLE_GROUPS,
  type CatalogExercise,
  type Equipment,
  type ExerciseCategory,
  type MuscleGroup,
} from '@/domain/training/exercise';
import { ExerciseMedia } from '@/features/gym/ExerciseMedia';
import { useExerciseCatalog } from '@/features/gym/queries';
import {
  CATEGORY_LABELS,
  EQUIPMENT_LABELS,
  listMuscles,
  MUSCLE_LABELS,
} from '@/shared/lib/training-labels';

const PAGE_SIZE = 40;

/**
 * Buscar en el catálogo de 880 ejercicios. Se usa dos veces: como pantalla
 * propia (cada resultado enlaza a su ficha) y dentro de una sesión para
 * elegir qué añadir (`onPick`).
 *
 * `useDeferredValue` deja que el campo de texto responda al instante y que
 * el filtrado, que recorre todo el catálogo, vaya un paso por detrás sin
 * bloquear la escritura.
 */
export function ExerciseBrowser({
  onPick,
  initialMuscle,
}: {
  onPick?: (exercise: CatalogExercise) => void;
  initialMuscle?: MuscleGroup;
}) {
  const catalog = useExerciseCatalog();
  const [text, setText] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | undefined>(initialMuscle);
  const [equipment, setEquipment] = useState<Equipment | undefined>();
  const [category, setCategory] = useState<ExerciseCategory | undefined>();
  const [visible, setVisible] = useState(PAGE_SIZE);
  const deferredText = useDeferredValue(text);

  if (catalog.isPending) {
    return <p className="text-sm text-slate-500">Cargando el catálogo…</p>;
  }
  if (catalog.isError) {
    return <p className="text-sm text-red-700">No se ha podido cargar el catálogo.</p>;
  }

  const filter: CatalogFilter = {
    text: deferredText,
    ...(muscle !== undefined ? { muscle } : {}),
    ...(equipment !== undefined ? { equipment } : {}),
    ...(category !== undefined ? { category } : {}),
  };
  const results = rankByMuscle(filterCatalog(catalog.data, filter), muscle);

  function resetPaging() {
    setVisible(PAGE_SIZE);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Buscar
          <input
            type="search"
            value={text}
            placeholder="Sentadilla, press banca, curl…"
            onChange={(event) => {
              setText(event.target.value);
              resetPaging();
            }}
            className="rounded-md border border-slate-300 px-3 py-2 text-base font-normal"
          />
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <SelectFilter
            label="Músculo"
            value={muscle}
            options={MUSCLE_GROUPS}
            labels={MUSCLE_LABELS}
            onChange={(value) => {
              setMuscle(value);
              resetPaging();
            }}
          />
          <SelectFilter
            label="Material"
            value={equipment}
            options={EQUIPMENT}
            labels={EQUIPMENT_LABELS}
            onChange={(value) => {
              setEquipment(value);
              resetPaging();
            }}
          />
          <SelectFilter
            label="Tipo"
            value={category}
            options={EXERCISE_CATEGORIES}
            labels={CATEGORY_LABELS}
            onChange={(value) => {
              setCategory(value);
              resetPaging();
            }}
          />
        </div>
      </div>

      <p className="text-sm text-slate-500" aria-live="polite">
        {results.length === 1 ? '1 ejercicio' : `${results.length} ejercicios`}
      </p>

      <ul className="flex flex-col gap-2">
        {results.slice(0, visible).map((exercise) => (
          <li key={exercise.id}>
            <ExerciseRow exercise={exercise} {...(onPick !== undefined ? { onPick } : {})} />
          </li>
        ))}
      </ul>

      {visible < results.length ? (
        <button
          type="button"
          onClick={() => {
            setVisible((count) => count + PAGE_SIZE);
          }}
          className="self-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
        >
          Mostrar más
        </button>
      ) : null}
    </div>
  );
}

function ExerciseRow({
  exercise,
  onPick,
}: {
  exercise: CatalogExercise;
  onPick?: (exercise: CatalogExercise) => void;
}) {
  const body = (
    <>
      <ExerciseMedia exercise={exercise} size="small" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">{exercise.name}</span>
        <span className="truncate text-xs text-slate-500">
          {listMuscles(exercise.primaryMuscles)} · {EQUIPMENT_LABELS[exercise.equipment]}
        </span>
        <span className="truncate text-xs text-slate-400" lang="en">
          {exercise.nameEn}
        </span>
      </span>
    </>
  );
  const className =
    'flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-2 text-left hover:border-emerald-600';

  return onPick !== undefined ? (
    <button
      type="button"
      className={className}
      onClick={() => {
        onPick(exercise);
      }}
    >
      {body}
    </button>
  ) : (
    <Link to={`/gimnasio/ejercicios/${exercise.id}`} className={className}>
      {body}
    </Link>
  );
}

/**
 * Un desplegable de filtro. Es genérico (`<T extends string>`): el mismo
 * componente sirve para músculos, material o categoría, y TypeScript sabe
 * en cada uso qué tipo exacto devuelve `onChange`.
 */
function SelectFilter<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: readonly T[];
  labels: Record<T, string>;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
      {label}
      <select
        value={value ?? ''}
        onChange={(event) => {
          const selected = options.find((option) => option === event.target.value);
          onChange(selected);
        }}
        className="rounded-md border border-slate-300 bg-white px-2 py-2 text-base font-normal"
      >
        <option value="">Todos</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
