import { Link, useParams } from 'react-router';

import type { LocalDate } from '@/domain/time/local-date';
import type { CatalogExercise } from '@/domain/training/exercise';
import {
  estimateOneRepMax,
  exerciseHistory,
  personalRecords,
  type ExerciseHistoryEntry,
} from '@/domain/training/records';
import { exerciseTonnage } from '@/domain/training/volume';
import { grams, type Grams } from '@/domain/units/units';
import { ExerciseMedia } from '@/features/gym/ExerciseMedia';
import { useAllWorkouts, useExerciseCatalog } from '@/features/gym/queries';
import { useProfile } from '@/features/profile/profile-context';
import { formatLocalDate, formatLocalDateShort } from '@/shared/lib/format-date';
import { formatLoad, formatTonnage, type MassUnit } from '@/shared/lib/load-format';
import {
  CATEGORY_LABELS,
  EQUIPMENT_LABELS,
  LEVEL_LABELS,
  listMuscles,
} from '@/shared/lib/training-labels';

/** Ficha de un ejercicio: cómo se hace, qué trabaja, tus marcas y tu progreso. */
export function ExerciseDetailPage() {
  const { exerciseId = '' } = useParams<{ exerciseId: string }>();
  const catalog = useExerciseCatalog();

  if (catalog.isPending) {
    return <p className="text-sm text-slate-500">Cargando…</p>;
  }
  if (catalog.isError) {
    return <p className="text-sm text-red-700">No se ha podido cargar el catálogo.</p>;
  }
  const exercise = catalog.data.find((entry) => entry.id === exerciseId);
  if (exercise === undefined) {
    return (
      <div className="flex flex-col gap-2">
        <p>Ese ejercicio no está en el catálogo.</p>
        <Link to="/gimnasio/ejercicios" className="text-sm text-emerald-700 underline">
          Ver el catálogo
        </Link>
      </div>
    );
  }
  return <ExerciseDetail exercise={exercise} />;
}

function ExerciseDetail({ exercise }: { exercise: CatalogExercise }) {
  const unit = useProfile().display.massUnit;
  const workouts = useAllWorkouts();
  const history = workouts.data === undefined ? [] : exerciseHistory(workouts.data, exercise.id);
  const records = personalRecords(history);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link
          to="/gimnasio/ejercicios"
          className="text-sm font-medium text-emerald-700 underline underline-offset-4"
        >
          ← Catálogo
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{exercise.name}</h1>
        <p className="text-sm text-slate-500" lang="en">
          {exercise.nameEn}
        </p>
      </div>

      <ExerciseMedia exercise={exercise} />

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <dt className="text-slate-500">Principal</dt>
        <dd>{listMuscles(exercise.primaryMuscles)}</dd>
        {exercise.secondaryMuscles.length > 0 ? (
          <>
            <dt className="text-slate-500">Secundarios</dt>
            <dd>{listMuscles(exercise.secondaryMuscles)}</dd>
          </>
        ) : null}
        <dt className="text-slate-500">Material</dt>
        <dd>{EQUIPMENT_LABELS[exercise.equipment]}</dd>
        <dt className="text-slate-500">Tipo</dt>
        <dd>
          {CATEGORY_LABELS[exercise.category]}
          {exercise.mechanic === 'compound'
            ? ' · multiarticular'
            : exercise.mechanic === 'isolation'
              ? ' · aislamiento'
              : ''}
        </dd>
        <dt className="text-slate-500">Nivel</dt>
        <dd>{LEVEL_LABELS[exercise.level]}</dd>
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Tus marcas</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no lo has registrado en ningún entreno.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {records.heaviestLoad !== undefined ? (
              <RecordTile
                label="Carga máxima"
                value={`${formatLoad(records.heaviestLoad.value, unit)} × ${records.heaviestLoad.reps}`}
                date={records.heaviestLoad.date}
              />
            ) : null}
            {records.bestOneRepMax !== undefined ? (
              <RecordTile
                label="1RM estimado (Epley)"
                value={formatLoad(records.bestOneRepMax.value, unit)}
                date={records.bestOneRepMax.date}
              />
            ) : null}
            {records.bestSetVolume !== undefined ? (
              <RecordTile
                label="Mejor serie (carga × reps)"
                value={formatTonnage(records.bestSetVolume.value, unit)}
                date={records.bestSetVolume.date}
              />
            ) : null}
            {records.bestSessionTonnage !== undefined ? (
              <RecordTile
                label="Mayor tonelaje en una sesión"
                value={formatTonnage(records.bestSessionTonnage.value, unit)}
                date={records.bestSessionTonnage.date}
              />
            ) : null}
            {records.mostReps !== undefined ? (
              <RecordTile
                label="Más repeticiones en una serie"
                value={String(records.mostReps.reps)}
                date={records.mostReps.date}
              />
            ) : null}
          </ul>
        )}
      </section>

      {history.length > 0 ? <ProgressChart history={history} unit={unit} /> : null}
    </div>
  );
}

function RecordTile({ label, value, date }: { label: string; value: string; date: LocalDate }) {
  return (
    <li className="flex flex-col rounded-lg border border-slate-200 bg-white p-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-slate-400">{formatLocalDate(date)}</span>
    </li>
  );
}

/**
 * Progreso sesión a sesión: el mejor 1RM estimado (o, sin carga, el tonelaje)
 * de las últimas 12 veces. Barras hechas a mano, como en D-050.
 */
function ProgressChart({
  history,
  unit,
}: {
  history: readonly ExerciseHistoryEntry[];
  unit: MassUnit;
}) {
  const recent = history.slice(-12);
  const points = recent.map((entry) => {
    const best = entry.performed.sets
      .filter((set) => set.kind === 'working')
      .map((set) => estimateOneRepMax(set.load, set.reps) ?? grams(0))
      .reduce<Grams>((max, value) => (value > max ? value : max), grams(0));
    return { entry, best, tonnage: exerciseTonnage(entry.performed) };
  });
  const useOneRepMax = points.some((point) => point.best > 0);
  const values = points.map((point) => (useOneRepMax ? point.best : point.tonnage));
  const max = Math.max(...values, 1);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">
        Progreso: {useOneRepMax ? '1RM estimado por sesión' : 'tonelaje por sesión'}
      </h2>
      <ol className="flex h-40 items-end gap-1 rounded-lg border border-slate-200 bg-white p-3">
        {points.map((point, index) => {
          const value = values[index] ?? 0;
          return (
            <li
              key={`${point.entry.workoutId}-${point.entry.performed.id}`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              title={`${formatLocalDate(point.entry.date)}: ${formatLoad(grams(value), unit)}`}
            >
              <div
                className="w-full rounded-t bg-emerald-600"
                style={{ height: `${Math.max(2, (value / max) * 100)}%` }}
              />
              <span className="text-[10px] text-slate-500">
                {formatLocalDateShort(point.entry.date)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
