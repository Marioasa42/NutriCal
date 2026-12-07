import { useState } from 'react';
import { Link } from 'react-router';

import { now } from '@/domain/time/local-date';
import {
  assertValidTargets,
  DEFAULT_TRAINING_TARGETS,
  MIN_RECOMMENDED_REST_SECONDS,
  type TrainingTargets,
} from '@/domain/training/targets';
import { EvidenceNotes } from '@/features/gym/EvidenceNotes';
import { useProfile } from '@/features/profile/profile-context';
import { useSaveProfile } from '@/features/profile/queries';
import { parseWholeNumber } from '@/shared/lib/load-format';

type Fields = Record<keyof TrainingTargets, string>;

function toFields(targets: TrainingTargets): Fields {
  return {
    weeklySetsMin: String(targets.weeklySetsMin),
    weeklySetsMax: String(targets.weeklySetsMax),
    weeklyFrequencyMin: String(targets.weeklyFrequencyMin),
    restSeconds: String(targets.restSeconds),
  };
}

function parseFields(fields: Fields): TrainingTargets | undefined {
  const candidate = {
    weeklySetsMin: parseWholeNumber(fields.weeklySetsMin, 0, 60),
    weeklySetsMax: parseWholeNumber(fields.weeklySetsMax, 1, 60),
    weeklyFrequencyMin: parseWholeNumber(fields.weeklyFrequencyMin, 1, 7),
    restSeconds: parseWholeNumber(fields.restSeconds, 15, 900),
  };
  if (Object.values(candidate).some((value) => value === undefined)) {
    return undefined;
  }
  const targets = candidate as TrainingTargets;
  try {
    assertValidTargets(targets);
    return targets;
  } catch {
    return undefined;
  }
}

/** Objetivos semanales del gimnasio, editables como los de nutrición (D-062). */
export function TrainingTargetsPage() {
  const profile = useProfile();
  const save = useSaveProfile();
  const [fields, setFields] = useState<Fields>(() =>
    toFields(profile.training ?? DEFAULT_TRAINING_TARGETS),
  );
  const parsed = parseFields(fields);

  function field(key: keyof TrainingTargets, label: string, help: string) {
    return (
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        {label}
        <input
          inputMode="numeric"
          value={fields[key]}
          onChange={(event) => {
            setFields((previous) => ({ ...previous, [key]: event.target.value }));
          }}
          className="w-28 rounded-md border border-slate-300 px-3 py-2 text-base font-normal"
        />
        <span className="text-xs font-normal text-slate-500">{help}</span>
      </label>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link
          to="/gimnasio"
          className="text-sm font-medium text-emerald-700 underline underline-offset-4"
        >
          ← Volver al gimnasio
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Objetivos de entrenamiento</h1>
        <p className="text-sm text-slate-500">
          Valores de partida con respaldo en metaanálisis. Ajústalos a tu experiencia y a cómo
          recuperas.
        </p>
      </div>

      <form
        className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed === undefined) {
            return;
          }
          save.mutate({ ...profile, training: parsed, updatedAt: now() });
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {field('weeklySetsMin', 'Series semanales mínimas por músculo', 'Por defecto 10.')}
          {field(
            'weeklySetsMax',
            'Series semanales máximas por músculo',
            'Por defecto 20. No es un techo: si recuperas bien, puedes subirlo.',
          )}
          {field('weeklyFrequencyMin', 'Días por semana por músculo', 'Por defecto 2.')}
          {field(
            'restSeconds',
            'Descanso del temporizador (segundos)',
            `Por defecto 120. La evidencia no ve beneficio en bajar de ${MIN_RECOMMENDED_REST_SECONDS}.`,
          )}
        </div>
        {parsed === undefined ? (
          <p className="text-sm text-amber-800">
            Revisa los valores: el mínimo no puede superar al máximo, la frecuencia va de 1 a 7 días
            y el descanso de 15 a 900 segundos.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={parsed === undefined || save.isPending}
            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:bg-slate-300"
          >
            Guardar
          </button>
          <button
            type="button"
            onClick={() => {
              setFields(toFields(DEFAULT_TRAINING_TARGETS));
            }}
            className="text-sm text-slate-600 underline underline-offset-4"
          >
            Volver a los valores por defecto
          </button>
          <span aria-live="polite" className="text-sm text-slate-500">
            {save.isError ? 'No se ha podido guardar.' : null}
            {save.isSuccess ? 'Guardado.' : null}
          </span>
        </div>
      </form>

      <EvidenceNotes />
    </div>
  );
}
