import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import type { WorkoutId } from '@/domain/identity/ids';
import { now, today, type Instant } from '@/domain/time/local-date';
import {
  addExercise,
  addSet,
  lastSetCompletedAt,
  type NewSet,
  removeExercise,
  removeSet,
  renameWorkout,
  setRepRange,
} from '@/domain/training/edit-workout';
import { snapshotOf, type CatalogExercise } from '@/domain/training/exercise';
import { suggestNextSession, type ProgressionSuggestion } from '@/domain/training/progression';
import {
  exerciseHistory,
  personalRecords,
  recordsBrokenBy,
  type PersonalRecords,
} from '@/domain/training/records';
import { DEFAULT_TRAINING_TARGETS, MIN_RECOMMENDED_REST_SECONDS } from '@/domain/training/targets';
import { exerciseTonnage, isHardSet, workoutTonnage } from '@/domain/training/volume';
import {
  MAX_RIR,
  restBeforeEachSet,
  type PerformedExercise,
  type RepRange,
  type Workout,
} from '@/domain/training/workout';
import { ExerciseBrowser } from '@/features/gym/ExerciseBrowser';
import { ExerciseMedia } from '@/features/gym/ExerciseMedia';
import {
  useAllWorkouts,
  useExerciseCatalog,
  useRemoveWorkout,
  useSaveWorkout,
  useWorkout,
} from '@/features/gym/queries';
import { useProfile, useTimeZone } from '@/features/profile/profile-context';
import { formatLocalDate } from '@/shared/lib/format-date';
import {
  formatDuration,
  formatLoad,
  formatTonnage,
  loadInUnit,
  loadUnitLabel,
  parseLoad,
  parseWholeNumber,
  type MassUnit,
} from '@/shared/lib/load-format';
import { listMuscles, RECORD_LABELS } from '@/shared/lib/training-labels';

/**
 * Una sesión de gimnasio: ejercicios, series, descanso y marcas (D-061, D-063).
 *
 * Cada acción (añadir un ejercicio, registrar una serie) guarda la sesión
 * entera en Dexie al momento. No hay botón de "Guardar": en el gimnasio se
 * cierra la aplicación entre series, y nada de lo registrado debe depender
 * de acordarse de pulsar algo al final.
 */
export function WorkoutPage() {
  const { workoutId } = useParams<{ workoutId: string }>();
  // El identificador de la URL no se valida como UUID aquí: si no existe,
  // la consulta devuelve `null` y la pantalla lo dice.
  const query = useWorkout((workoutId ?? '') as WorkoutId);
  const all = useAllWorkouts();

  if (query.isPending || all.isPending) {
    return <p className="text-sm text-slate-500">Cargando el entreno…</p>;
  }
  if (query.isError || all.isError) {
    return <p className="text-sm text-red-700">No se ha podido leer el entreno.</p>;
  }
  if (query.data === null) {
    return (
      <div className="flex flex-col gap-2">
        <p>Este entreno no existe o se ha borrado.</p>
        <Link to="/gimnasio" className="text-sm text-emerald-700 underline">
          Volver al gimnasio
        </Link>
      </div>
    );
  }

  // El historial que cuenta para marcas y sugerencias es el de las sesiones
  // ANTERIORES a esta, nunca las posteriores: al revisar una sesión de
  // marzo, una marca de abril no puede quitarle la insignia.
  const workout = query.data;
  const earlier = all.data.filter(
    (other) =>
      other.id !== workout.id &&
      (other.date < workout.date ||
        (other.date === workout.date && other.createdAt < workout.createdAt)),
  );

  return <WorkoutEditor key={workout.id} workout={workout} earlier={earlier} />;
}

function WorkoutEditor({ workout, earlier }: { workout: Workout; earlier: readonly Workout[] }) {
  const profile = useProfile();
  const timeZone = useTimeZone();
  const navigate = useNavigate();
  const save = useSaveWorkout();
  const remove = useRemoveWorkout();
  const [picking, setPicking] = useState(workout.exercises.length === 0);
  const [title, setTitle] = useState(workout.title ?? '');
  const unit = profile.display.massUnit;
  const targets = profile.training ?? DEFAULT_TRAINING_TARGETS;
  const isToday = workout.date === today(timeZone);

  function commit(change: (current: Workout, at: Instant) => Workout) {
    save.mutate(change(workout, now()));
  }

  function pick(exercise: CatalogExercise) {
    const previous = exerciseHistory(earlier, exercise.id).at(-1);
    commit((current, at) =>
      addExercise(current, snapshotOf(exercise), at, previous?.performed.repRange),
    );
    setPicking(false);
  }

  async function deleteWorkout() {
    if (!window.confirm('¿Borrar este entreno? Sus series dejarán de contar.')) {
      return;
    }
    await remove.mutateAsync(workout.id);
    await navigate('/gimnasio');
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link
          to="/gimnasio"
          className="text-sm font-medium text-emerald-700 underline underline-offset-4"
        >
          ← Volver al gimnasio
        </Link>
        <input
          aria-label="Nombre del entreno"
          value={title}
          placeholder="Entreno"
          onChange={(event) => {
            setTitle(event.target.value);
          }}
          onBlur={() => {
            if (title.trim() !== (workout.title ?? '')) {
              commit((current, at) => renameWorkout(current, title, at));
            }
          }}
          className="rounded-md border border-transparent bg-transparent px-1 text-2xl font-semibold tracking-tight hover:border-slate-300 focus:border-emerald-600 focus:outline-none"
        />
        <p className="px-1 text-sm text-slate-600">
          <time dateTime={workout.date}>{formatLocalDate(workout.date)}</time> · Tonelaje:{' '}
          <strong>{formatTonnage(workoutTonnage(workout), unit)}</strong>
        </p>
      </div>

      {isToday ? (
        <RestTimer since={lastSetCompletedAt(workout)} targetSeconds={targets.restSeconds} />
      ) : null}

      {workout.exercises.map((performed) => (
        <ExerciseCard
          key={performed.id}
          performed={performed}
          earlier={earlier}
          unit={unit}
          onCommit={commit}
        />
      ))}

      {picking ? (
        <section aria-labelledby="picker-title" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="picker-title" className="text-lg font-semibold">
              Añadir ejercicio
            </h2>
            {workout.exercises.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setPicking(false);
                }}
                className="text-sm text-slate-600 underline"
              >
                Cancelar
              </button>
            ) : null}
          </div>
          <ExerciseBrowser onPick={pick} />
        </section>
      ) : (
        <button
          type="button"
          onClick={() => {
            setPicking(true);
          }}
          className="rounded-md border border-dashed border-emerald-600 bg-white px-4 py-3 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
        >
          + Añadir ejercicio
        </button>
      )}

      {save.isError ? (
        <p className="text-sm text-red-700" role="alert">
          No se ha podido guardar el último cambio.
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => {
          void deleteWorkout();
        }}
        className="self-start text-sm text-red-700 underline underline-offset-4"
      >
        Borrar este entreno
      </button>
    </div>
  );
}

/**
 * Tiempo desde la última serie, con el objetivo del perfil (120 s por
 * defecto, D-062). Solo informa: no suena ni bloquea nada.
 */
function RestTimer({
  since,
  targetSeconds,
}: {
  since: Instant | undefined;
  targetSeconds: number;
}) {
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    if (since === undefined) {
      return;
    }
    const interval = window.setInterval(() => {
      setClock(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(interval);
    };
  }, [since]);

  if (since === undefined) {
    return null;
  }
  const elapsed = Math.max(0, (clock - Date.parse(since)) / 1000);
  if (elapsed > 15 * 60) {
    return null;
  }
  const ready = elapsed >= targetSeconds;

  return (
    <div
      className={`sticky top-2 z-10 flex items-center justify-between rounded-lg border px-4 py-2 text-sm shadow-sm ${
        ready ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'
      }`}
    >
      <span>Descanso</span>
      <span className="font-mono text-lg tabular-nums" aria-live="off">
        {formatDuration(elapsed)} / {formatDuration(targetSeconds)}
      </span>
      <span className={ready ? 'text-emerald-800' : 'text-slate-500'}>
        {ready ? 'Listo para la siguiente' : 'Recuperando'}
      </span>
    </div>
  );
}

function ExerciseCard({
  performed,
  earlier,
  unit,
  onCommit,
}: {
  performed: PerformedExercise;
  earlier: readonly Workout[];
  unit: MassUnit;
  onCommit: (change: (current: Workout, at: Instant) => Workout) => void;
}) {
  const catalog = useExerciseCatalog();
  const catalogEntry = catalog.data?.find((exercise) => exercise.id === performed.exercise.id);
  const history = exerciseHistory(earlier, performed.exercise.id);
  const previousRecords = personalRecords(history);
  const last = history.at(-1)?.performed;
  const suggestion = suggestNextSession(last, performed.repRange);
  const rests = restBeforeEachSet(performed.sets);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        {catalogEntry !== undefined ? <ExerciseMedia exercise={catalogEntry} size="small" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Link
            to={`/gimnasio/ejercicios/${performed.exercise.id}`}
            className="font-semibold hover:underline"
          >
            {performed.exercise.name}
          </Link>
          <span className="text-xs text-slate-500">
            {listMuscles(performed.exercise.primaryMuscles)}
            {performed.exercise.secondaryMuscles.length > 0
              ? ` · también ${listMuscles(performed.exercise.secondaryMuscles).toLowerCase()}`
              : ''}
          </span>
          <span className="text-xs text-slate-500">
            Tonelaje: {formatTonnage(exerciseTonnage(performed), unit)}
          </span>
        </div>
        <button
          type="button"
          aria-label={`Quitar ${performed.exercise.name}`}
          onClick={() => {
            onCommit((current, at) => removeExercise(current, performed.id, at));
          }}
          className="text-sm text-slate-400 hover:text-red-700"
        >
          Quitar
        </button>
      </div>

      <RepRangeEditor
        range={performed.repRange}
        onChange={(range) => {
          onCommit((current, at) => setRepRange(current, performed.id, range, at));
        }}
      />

      <SuggestionLine suggestion={suggestion} unit={unit} last={last} />

      {performed.sets.length > 0 ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-1 font-medium">#</th>
              <th className="py-1 font-medium">Carga</th>
              <th className="py-1 font-medium">Reps</th>
              <th className="py-1 font-medium">RIR</th>
              <th className="py-1 font-medium">Descanso</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {performed.sets.map((set, index) => {
              const broken = recordsBrokenBy(set, previousRecords);
              const rest = rests[index];
              return (
                <tr key={set.id} className="border-t border-slate-100 align-top">
                  <td className="py-1.5 text-slate-500">
                    {set.kind === 'warmup' ? 'C' : index + 1}
                  </td>
                  <td className="py-1.5 tabular-nums">{formatLoad(set.load, unit)}</td>
                  <td className="py-1.5 tabular-nums">{set.reps}</td>
                  <td className="py-1.5 tabular-nums">
                    {set.rir ?? '—'}
                    {set.kind === 'working' && !isHardSet(set) ? (
                      <span className="block text-xs text-amber-700">No cuenta como efectiva</span>
                    ) : null}
                  </td>
                  <td className="py-1.5 tabular-nums">
                    {rest === undefined ? '—' : formatDuration(rest)}
                    {rest !== undefined && rest < 60 && set.kind === 'working' ? (
                      <span className="block text-xs text-amber-700">Corto</span>
                    ) : null}
                  </td>
                  <td className="py-1.5 text-right">
                    {broken.length > 0 ? (
                      <span className="mr-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-800">
                        Marca: {broken.map((kind) => RECORD_LABELS[kind]).join(', ')}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      aria-label={`Borrar serie ${index + 1}`}
                      onClick={() => {
                        onCommit((current, at) => removeSet(current, performed.id, set.id, at));
                      }}
                      className="text-slate-400 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}

      <AddSetForm
        unit={unit}
        defaults={setDefaults(performed, suggestion, unit)}
        onAdd={(set) => {
          onCommit((current, at) => addSet(current, performed.id, set, at));
        }}
      />

      {previousRecords.heaviestLoad !== undefined || previousRecords.mostReps !== undefined ? (
        <RecordsLine records={previousRecords} unit={unit} />
      ) : null}
    </section>
  );
}

/**
 * Lo que se propone en el formulario de la siguiente serie: lo mismo que la
 * última serie de hoy si ya hay alguna, y si no, lo que sugiere la doble
 * progresión. Solo rellena; la persona cambia lo que quiera.
 */
function setDefaults(
  performed: PerformedExercise,
  suggestion: ProgressionSuggestion,
  unit: MassUnit,
): { load: string; reps: string } {
  const lastToday = performed.sets.at(-1);
  if (lastToday !== undefined) {
    return { load: String(loadInUnit(lastToday.load, unit)), reps: String(lastToday.reps) };
  }
  if (suggestion.kind === 'increaseLoad' || suggestion.kind === 'addReps') {
    return {
      load: String(loadInUnit(suggestion.load, unit)),
      reps: String(suggestion.targetReps),
    };
  }
  return { load: '', reps: String(performed.repRange.min) };
}

function SuggestionLine({
  suggestion,
  unit,
  last,
}: {
  suggestion: ProgressionSuggestion;
  unit: MassUnit;
  last: PerformedExercise | undefined;
}) {
  const lastSummary =
    last === undefined
      ? undefined
      : last.sets
          .filter((set) => set.kind === 'working')
          .map((set) => `${formatLoad(set.load, unit)} × ${set.reps}`)
          .join(', ');

  const text = (() => {
    switch (suggestion.kind) {
      case 'firstTime':
        return 'Primera vez: elige una carga con la que llegues al rango cerca del fallo.';
      case 'increaseLoad':
        return `Llegaste al techo del rango en todas las series: prueba ${formatLoad(suggestion.load, unit)} × ${suggestion.targetReps}.`;
      case 'addReps':
        return `Mantén ${formatLoad(suggestion.load, unit)} e intenta ${suggestion.targetReps} repeticiones en cada serie.`;
      case 'bodyweightTop':
        return 'Techo del rango sin carga: añade lastre o pasa a una variante más difícil.';
    }
  })();

  return (
    <div className="rounded-md bg-slate-50 p-2 text-sm">
      <p>
        <span className="font-medium">Sugerencia: </span>
        {text}
      </p>
      {lastSummary !== undefined && lastSummary !== '' ? (
        <p className="text-xs text-slate-500">La última vez: {lastSummary}</p>
      ) : null}
    </div>
  );
}

function RecordsLine({ records, unit }: { records: PersonalRecords; unit: MassUnit }) {
  const parts = [
    records.heaviestLoad !== undefined
      ? `carga ${formatLoad(records.heaviestLoad.value, unit)}`
      : undefined,
    records.bestOneRepMax !== undefined
      ? `1RM estimado ${formatLoad(records.bestOneRepMax.value, unit)}`
      : undefined,
    records.heaviestLoad === undefined && records.mostReps !== undefined
      ? `${records.mostReps.reps} repeticiones`
      : undefined,
  ].filter((part) => part !== undefined);
  return <p className="text-xs text-slate-500">Tus marcas hasta ahora: {parts.join(' · ')}</p>;
}

function RepRangeEditor({
  range,
  onChange,
}: {
  range: RepRange;
  onChange: (range: RepRange) => void;
}) {
  const [min, setMin] = useState(String(range.min));
  const [max, setMax] = useState(String(range.max));

  function commit() {
    const parsedMin = parseWholeNumber(min, 1, 100);
    const parsedMax = parseWholeNumber(max, 1, 100);
    if (parsedMin === undefined || parsedMax === undefined || parsedMin > parsedMax) {
      setMin(String(range.min));
      setMax(String(range.max));
      return;
    }
    if (parsedMin !== range.min || parsedMax !== range.max) {
      onChange({ min: parsedMin, max: parsedMax });
    }
  }

  return (
    <div className="flex items-center gap-2 text-sm text-slate-700">
      <span>Rango objetivo:</span>
      <input
        aria-label="Repeticiones mínimas"
        inputMode="numeric"
        value={min}
        onChange={(event) => {
          setMin(event.target.value);
        }}
        onBlur={commit}
        className="w-12 rounded border border-slate-300 px-1.5 py-1 text-center"
      />
      <span>a</span>
      <input
        aria-label="Repeticiones máximas"
        inputMode="numeric"
        value={max}
        onChange={(event) => {
          setMax(event.target.value);
        }}
        onBlur={commit}
        className="w-12 rounded border border-slate-300 px-1.5 py-1 text-center"
      />
      <span>repeticiones</span>
    </div>
  );
}

function AddSetForm({
  unit,
  defaults,
  onAdd,
}: {
  unit: MassUnit;
  defaults: { load: string; reps: string };
  onAdd: (set: NewSet) => void;
}) {
  const [load, setLoad] = useState(defaults.load.replace('.', ','));
  const [reps, setReps] = useState(defaults.reps);
  const [rir, setRir] = useState('');
  const [warmup, setWarmup] = useState(false);

  const parsedLoad = parseLoad(load, unit);
  const parsedReps = parseWholeNumber(reps, 1, 100);
  const parsedRir = rir === '' ? undefined : parseWholeNumber(rir, 0, MAX_RIR);
  const valid = parsedLoad !== undefined && parsedReps !== undefined;

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsedLoad === undefined || parsedReps === undefined) {
          return;
        }
        onAdd({
          kind: warmup ? 'warmup' : 'working',
          load: parsedLoad,
          reps: parsedReps,
          ...(parsedRir !== undefined ? { rir: parsedRir } : {}),
        });
        setRir('');
        setWarmup(false);
      }}
    >
      <label className="flex flex-col text-xs text-slate-600">
        Carga ({loadUnitLabel(unit)})
        <input
          inputMode="decimal"
          value={load}
          placeholder="0"
          onChange={(event) => {
            setLoad(event.target.value);
          }}
          className="w-20 rounded border border-slate-300 px-2 py-1.5 text-base"
        />
      </label>
      <label className="flex flex-col text-xs text-slate-600">
        Reps
        <input
          inputMode="numeric"
          value={reps}
          onChange={(event) => {
            setReps(event.target.value);
          }}
          className="w-16 rounded border border-slate-300 px-2 py-1.5 text-base"
        />
      </label>
      <label className="flex flex-col text-xs text-slate-600">
        RIR
        <select
          value={rir}
          onChange={(event) => {
            setRir(event.target.value);
          }}
          className="rounded border border-slate-300 bg-white px-1.5 py-1.5 text-base"
        >
          <option value="">—</option>
          {Array.from({ length: 6 }, (_, value) => (
            <option key={value} value={value}>
              {value === 0 ? '0 (fallo)' : value}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1 pb-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={warmup}
          onChange={(event) => {
            setWarmup(event.target.checked);
          }}
        />
        Calentamiento
      </label>
      <button
        type="submit"
        disabled={!valid}
        className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:bg-slate-300"
      >
        Registrar serie
      </button>
      <p className="w-full text-xs text-slate-500">
        RIR: repeticiones que te quedaban en reserva. Entre 0 y 3 es lo que más hipertrofia da; a
        partir de 5 la serie no cuenta como efectiva. Descansa al menos{' '}
        {MIN_RECOMMENDED_REST_SECONDS} s entre series.
      </p>
    </form>
  );
}
