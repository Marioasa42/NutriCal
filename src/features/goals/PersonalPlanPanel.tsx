import { useState } from 'react';

import {
  DEFAULT_PROTEIN_PER_KG,
  suggestEnergyPlan,
  type BodyGoal,
  type EnergyPlan,
} from '@/domain/goals/energy-plan';
import type { DailyGoals } from '@/domain/goals/goals';
import { newGoalsId } from '@/domain/identity/ids';
import type { ActivityLevel, Sex } from '@/domain/profile/profile';
import { now, type LocalDate } from '@/domain/time/local-date';
import {
  initialPersonalPlanFields,
  MIN_PLAN_AGE,
  parsePersonalPlan,
  toDecimalField,
  type PersonalPlanError,
  type PersonalPlanFields,
} from '@/features/goals/personal-plan-form';
import { useSaveGoals } from '@/features/goals/queries';
import { useProfile } from '@/features/profile/profile-context';
import { useSaveProfile } from '@/features/profile/queries';

const BODY_GOAL_LABELS: Record<BodyGoal, { label: string; help: string }> = {
  loseFat: { label: 'Perder grasa', help: 'Déficit moderado del 15 % y más proteína.' },
  maintain: { label: 'Mantener', help: 'Comer lo que gastas.' },
  buildMuscle: { label: 'Ganar músculo', help: 'Superávit ligero del 10 % para limitar la grasa.' },
  gainWeight: { label: 'Subir de peso', help: 'Superávit del 20 %, el máximo recomendado.' },
};

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentaria (poco o nada de ejercicio)',
  light: 'Ligera (1-3 días por semana)',
  moderate: 'Moderada (3-5 días por semana)',
  active: 'Alta (6-7 días por semana)',
  veryActive: 'Muy alta (trabajo físico o doble sesión)',
};

const ERROR_MESSAGES: Record<PersonalPlanError, string> = {
  weight: 'Escribe tu peso en kilos (entre 30 y 300).',
  height: 'Escribe tu altura en centímetros (entre 120 y 230).',
  birthDate: 'Escribe una fecha de nacimiento válida.',
  underage: `El cálculo solo está pensado para adultos (${MIN_PLAN_AGE} años o más). Consulta con un profesional sanitario.`,
  sex: 'La fórmula necesita el sexo biológico. Si prefieres no indicarlo, fija tus objetivos a mano más abajo.',
  proteinPerKg: 'La proteína tiene que estar entre 0,8 y 3 g por kilo.',
};

/**
 * "Calcular según tu peso y tu meta": la parte de los objetivos personales
 * que se apoya en el cuerpo (D-060).
 *
 * Calcula al vuelo mientras se escribe y solo guarda al pulsar el botón. Al
 * guardar escribe dos cosas: los datos corporales en el perfil, para no
 * tener que teclearlos de nuevo, y una versión nueva de los objetivos con su
 * origen marcado como sugerido, la meta y la proteína por kilo. El formulario
 * manual de debajo sigue mandando: se puede retocar cualquier cifra después.
 */
export function PersonalPlanPanel({
  date,
  current,
}: {
  date: LocalDate;
  current: DailyGoals | undefined;
}) {
  const profile = useProfile();
  const saveProfile = useSaveProfile();
  const saveGoals = useSaveGoals();

  const previousOrigin = current?.origin.kind === 'suggested' ? current.origin : undefined;
  const [fields, setFields] = useState<PersonalPlanFields>(() =>
    initialPersonalPlanFields(profile.body, previousOrigin?.bodyGoal, previousOrigin?.proteinPerKg),
  );

  function setField<K extends keyof PersonalPlanFields>(key: K, value: PersonalPlanFields[K]) {
    setFields((previous) => ({ ...previous, [key]: value }));
  }

  function chooseGoal(goal: BodyGoal) {
    // Cambiar de meta propone la proteína de esa meta; se puede seguir editando.
    setFields((previous) => ({
      ...previous,
      goal,
      proteinPerKg: toDecimalField(DEFAULT_PROTEIN_PER_KG[goal]),
    }));
  }

  const parsed = parsePersonalPlan(fields, date);
  const plan: EnergyPlan | undefined =
    parsed.kind === 'valid'
      ? suggestEnergyPlan({
          body: parsed.body,
          goal: parsed.goal,
          proteinPerKg: parsed.proteinPerKg,
          date,
        })
      : undefined;

  const touched = fields.weightKg !== '' || fields.heightCm !== '' || fields.birthDate !== '';
  const isSaving = saveProfile.isPending || saveGoals.isPending;

  async function apply() {
    if (parsed.kind !== 'valid' || plan === undefined) {
      return;
    }
    const at = now();
    await saveProfile.mutateAsync({ ...profile, body: parsed.body, updatedAt: at });
    await saveGoals.mutateAsync({
      id: newGoalsId(),
      effectiveFrom: date,
      energy: plan.energy,
      protein: plan.protein,
      carbohydrates: plan.carbohydrates,
      fat: plan.fat,
      fiber: plan.fiber,
      micros: current?.micros ?? {},
      origin: {
        kind: 'suggested',
        formula: 'mifflin-st-jeor',
        bodyGoal: parsed.goal,
        proteinPerKg: parsed.proteinPerKg,
      },
      createdAt: at,
      updatedAt: at,
    });
  }

  return (
    <section
      aria-labelledby="personal-plan-title"
      className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="personal-plan-title" className="text-lg font-semibold">
          Calcular según tu peso y tu meta
        </h2>
        <p className="text-sm text-slate-500">
          Una estimación de partida, no una prescripción. Tus datos se quedan en este dispositivo.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Tu meta</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(BODY_GOAL_LABELS) as BodyGoal[]).map((goal) => (
            <label
              key={goal}
              className={`flex cursor-pointer flex-col rounded-md border p-3 text-sm ${
                fields.goal === goal
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <input
                  type="radio"
                  name="body-goal"
                  value={goal}
                  checked={fields.goal === goal}
                  onChange={() => {
                    chooseGoal(goal);
                  }}
                />
                {BODY_GOAL_LABELS[goal].label}
              </span>
              <span className="text-xs text-slate-500">{BODY_GOAL_LABELS[goal].help}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField
          id="plan-weight"
          label="Peso (kg)"
          value={fields.weightKg}
          onChange={(value) => {
            setField('weightKg', value);
          }}
        />
        <TextField
          id="plan-height"
          label="Altura (cm)"
          value={fields.heightCm}
          onChange={(value) => {
            setField('heightCm', value);
          }}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-birth" className="text-sm font-medium text-slate-700">
            Fecha de nacimiento
          </label>
          <input
            id="plan-birth"
            type="date"
            value={fields.birthDate}
            max={date}
            onChange={(event) => {
              setField('birthDate', event.target.value);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-base"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-sex" className="text-sm font-medium text-slate-700">
            Sexo biológico
          </label>
          <select
            id="plan-sex"
            value={fields.sex}
            onChange={(event) => {
              setField('sex', event.target.value as Sex);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-base"
          >
            <option value="unspecified">Prefiero no indicarlo</option>
            <option value="female">Mujer</option>
            <option value="male">Hombre</option>
          </select>
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor="plan-activity" className="text-sm font-medium text-slate-700">
            Actividad física
          </label>
          <select
            id="plan-activity"
            value={fields.activityLevel}
            onChange={(event) => {
              setField('activityLevel', event.target.value as ActivityLevel);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-base"
          >
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => (
              <option key={level} value={level}>
                {ACTIVITY_LABELS[level]}
              </option>
            ))}
          </select>
        </div>
        <TextField
          id="plan-protein"
          label="Proteína (g por kg de peso)"
          value={fields.proteinPerKg}
          onChange={(value) => {
            setField('proteinPerKg', value);
          }}
          help="1,6 g/kg según Morton et al. (2018); 2,2 g/kg en déficit para conservar músculo."
        />
      </div>

      {touched && parsed.kind === 'invalid' ? (
        <ul className="flex flex-col gap-1 text-sm text-amber-800">
          {parsed.errors.map((error) => (
            <li key={error}>{ERROR_MESSAGES[error]}</li>
          ))}
        </ul>
      ) : null}

      {plan !== undefined ? <PlanSummary plan={plan} /> : null}

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={plan === undefined || isSaving}
          onClick={() => {
            void apply();
          }}
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:bg-slate-300"
        >
          Usar estos objetivos
        </button>
        <span aria-live="polite" className="text-sm text-slate-500">
          {saveProfile.isError || saveGoals.isError ? 'No se ha podido guardar.' : null}
          {saveGoals.isSuccess ? 'Objetivos actualizados.' : null}
        </span>
      </div>
    </section>
  );
}

function PlanSummary({ plan }: { plan: EnergyPlan }) {
  const rows: [string, string][] = [
    ['Metabolismo basal', `${plan.basalMetabolicRate} kcal`],
    ['Mantenimiento estimado', `${plan.maintenance} kcal`],
    ['Objetivo de energía', `${plan.energy} kcal`],
    ['Proteína', `${plan.protein} g`],
    ['Hidratos de carbono', `${plan.carbohydrates} g`],
    ['Grasa (25 % de la energía)', `${plan.fat} g`],
    ['Fibra', `${plan.fiber} g`],
  ];
  return (
    <div className="flex flex-col gap-2 rounded-md bg-slate-50 p-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {plan.raisedToFloor ? (
        <p className="text-sm text-amber-800">
          Tu meta pedía menos energía que el mínimo de seguridad, así que se ha subido hasta él. Si
          necesitas bajar más, hazlo con supervisión médica.
        </p>
      ) : null}
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  help,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-base"
      />
      {help !== undefined ? <p className="text-xs text-slate-500">{help}</p> : null}
    </div>
  );
}
