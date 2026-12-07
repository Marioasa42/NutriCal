import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { addDays, now, today, type LocalDate } from '@/domain/time/local-date';
import { createWorkout } from '@/domain/training/edit-workout';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/domain/training/exercise';
import {
  DEFAULT_TRAINING_TARGETS,
  volumeStatus,
  type TrainingTargets,
  type VolumeStatus,
} from '@/domain/training/targets';
import {
  setsByMuscle,
  trainingDaysByMuscle,
  weekContaining,
  workoutTonnage,
  type MuscleTally,
} from '@/domain/training/volume';
import type { Workout } from '@/domain/training/workout';
import { grams, sum } from '@/domain/units/units';
import { EvidenceNotes } from '@/features/gym/EvidenceNotes';
import { useSaveWorkout, useWorkoutsBetween } from '@/features/gym/queries';
import { useProfile, useTimeZone } from '@/features/profile/profile-context';
import { formatLocalDate, formatLocalDateShort } from '@/shared/lib/format-date';
import { formatTonnage } from '@/shared/lib/load-format';
import { MUSCLE_LABELS } from '@/shared/lib/training-labels';

/**
 * Portada del gimnasio: la semana en curso frente a los objetivos con
 * respaldo en metaanálisis (D-062), y las sesiones de esa semana.
 */
export function GymPage() {
  const profile = useProfile();
  const timeZone = useTimeZone();
  const navigate = useNavigate();
  const save = useSaveWorkout();
  const todayDate = today(timeZone);
  const [anchor, setAnchor] = useState<LocalDate>(todayDate);
  const week = weekContaining(anchor, profile.display.firstDayOfWeek);
  const workouts = useWorkoutsBetween(week.start, week.end);
  const targets = profile.training ?? DEFAULT_TRAINING_TARGETS;
  const isCurrentWeek = todayDate >= week.start && todayDate <= week.end;

  async function startWorkout() {
    const workout = createWorkout(todayDate, now());
    await save.mutateAsync(workout);
    await navigate(`/gimnasio/entreno/${workout.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Gimnasio</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => {
              void startWorkout();
            }}
            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:bg-slate-300"
          >
            Empezar el entreno de hoy
          </button>
          <Link
            to="/gimnasio/ejercicios"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            Catálogo de ejercicios
          </Link>
          <Link
            to="/gimnasio/objetivos"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            Objetivos de entrenamiento
          </Link>
        </div>
      </header>

      <nav
        aria-label="Navegación entre semanas"
        className="flex items-center justify-between gap-2"
      >
        <button
          type="button"
          onClick={() => {
            setAnchor(addDays(week.start, -7));
          }}
          className="text-sm font-medium text-emerald-700 underline underline-offset-4"
        >
          ← Semana anterior
        </button>
        <span className="text-sm text-slate-600">
          {formatLocalDateShort(week.start)} – {formatLocalDateShort(week.end)}
        </span>
        {isCurrentWeek ? (
          <span className="w-28" />
        ) : (
          <button
            type="button"
            onClick={() => {
              setAnchor(addDays(week.end, 1));
            }}
            className="text-sm font-medium text-emerald-700 underline underline-offset-4"
          >
            Semana siguiente →
          </button>
        )}
      </nav>

      {workouts.isPending ? (
        <p className="text-sm text-slate-500">Cargando la semana…</p>
      ) : workouts.isError ? (
        <p className="text-sm text-red-700">No se han podido leer tus entrenos.</p>
      ) : (
        <>
          <WeekVolume workouts={workouts.data} targets={targets} />
          <WeekSessions workouts={workouts.data} />
        </>
      )}

      <EvidenceNotes />
    </div>
  );
}

const STATUS_STYLES: Record<VolumeStatus, { bar: string; text: string; label: string }> = {
  none: { bar: 'bg-slate-300', text: 'text-slate-400', label: 'Sin series' },
  below: { bar: 'bg-amber-500', text: 'text-amber-800', label: 'Por debajo del rango' },
  within: { bar: 'bg-emerald-600', text: 'text-emerald-800', label: 'En rango' },
  above: { bar: 'bg-sky-600', text: 'text-sky-800', label: 'Por encima del rango estudiado' },
};

/**
 * Series efectivas por músculo con el rango objetivo marcado como una banda.
 * Barras hechas a mano, como el panel de micronutrientes (D-050): Recharts
 * añadiría peso para algo que son unos `div` con anchura.
 */
function WeekVolume({
  workouts,
  targets,
}: {
  workouts: readonly Workout[];
  targets: TrainingTargets;
}) {
  const unit = useProfile().display.massUnit;
  const sets = setsByMuscle(workouts);
  const days = trainingDaysByMuscle(workouts);
  const tonnage = sum(workouts.map(workoutTonnage), grams(0));
  const scaleMax = Math.max(targets.weeklySetsMax * 1.25, ...MUSCLE_GROUPS.map((m) => sets[m]));
  const percent = (value: number) => `${Math.min(100, (value / scaleMax) * 100)}%`;
  const trained = MUSCLE_GROUPS.filter((muscle) => sets[muscle] > 0);
  const lowFrequency = trained.filter((muscle) => days[muscle] < targets.weeklyFrequencyMin);

  return (
    <section
      aria-labelledby="week-volume-title"
      className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="week-volume-title" className="text-lg font-semibold">
          Series efectivas por músculo
        </h2>
        <span className="text-sm text-slate-600">
          Tonelaje de la semana: <strong>{formatTonnage(tonnage, unit)}</strong>
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Objetivo: {targets.weeklySetsMin}-{targets.weeklySetsMax} series por músculo y semana, en al
        menos {targets.weeklyFrequencyMin} días. Una serie indirecta cuenta como media.
      </p>

      <ul className="flex flex-col gap-2">
        {MUSCLE_GROUPS.map((muscle) => (
          <MuscleBar
            key={muscle}
            muscle={muscle}
            sets={sets}
            days={days}
            targets={targets}
            percent={percent}
          />
        ))}
      </ul>

      {lowFrequency.length > 0 ? (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Entrenados menos de {targets.weeklyFrequencyMin} días esta semana:{' '}
          {lowFrequency.map((muscle) => MUSCLE_LABELS[muscle]).join(', ')}. Repartir las mismas
          series en dos días suele dar más hipertrofia que hacerlas en uno.
        </p>
      ) : null}
    </section>
  );
}

function MuscleBar({
  muscle,
  sets,
  days,
  targets,
  percent,
}: {
  muscle: MuscleGroup;
  sets: MuscleTally;
  days: MuscleTally;
  targets: TrainingTargets;
  percent: (value: number) => string;
}) {
  const value = sets[muscle];
  const status = volumeStatus(value, targets);
  const style = STATUS_STYLES[status];
  const formatted = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value);

  return (
    <li className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-sm">
      <span className="truncate">{MUSCLE_LABELS[muscle]}</span>
      <div
        className="relative h-3 rounded-full bg-slate-100"
        role="meter"
        aria-label={`${MUSCLE_LABELS[muscle]}: ${formatted} series, ${style.label}`}
        aria-valuemin={0}
        aria-valuemax={targets.weeklySetsMax}
        aria-valuenow={value}
      >
        <div
          className="absolute inset-y-0 rounded-full bg-emerald-100"
          style={{
            left: percent(targets.weeklySetsMin),
            width: `calc(${percent(targets.weeklySetsMax)} - ${percent(targets.weeklySetsMin)})`,
          }}
        />
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${style.bar}`}
          style={{ width: percent(value) }}
        />
      </div>
      <span className={`w-28 text-right tabular-nums ${style.text}`}>
        {formatted} · {days[muscle]} {days[muscle] === 1 ? 'día' : 'días'}
      </span>
    </li>
  );
}

function WeekSessions({ workouts }: { workouts: readonly Workout[] }) {
  const unit = useProfile().display.massUnit;
  if (workouts.length === 0) {
    return <p className="text-sm text-slate-500">No hay entrenos registrados esta semana.</p>;
  }
  return (
    <section aria-labelledby="week-sessions-title" className="flex flex-col gap-2">
      <h2 id="week-sessions-title" className="text-lg font-semibold">
        Entrenos de la semana
      </h2>
      <ul className="flex flex-col gap-2">
        {[...workouts].reverse().map((workout) => (
          <li key={workout.id}>
            <Link
              to={`/gimnasio/entreno/${workout.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 hover:border-emerald-600"
            >
              <span className="flex flex-col">
                <span className="font-medium">{workout.title ?? 'Entreno'}</span>
                <span className="text-xs text-slate-500">
                  {formatLocalDate(workout.date)} · {workout.exercises.length}{' '}
                  {workout.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                </span>
              </span>
              <span className="text-sm tabular-nums text-slate-700">
                {formatTonnage(workoutTonnage(workout), unit)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
