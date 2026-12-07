import {
  ageOn,
  DEFAULT_PROTEIN_PER_KG,
  PROTEIN_PER_KG_RANGE,
  type BodyGoal,
} from '@/domain/goals/energy-plan';
import type { ActivityLevel, BodyMetrics, Sex } from '@/domain/profile/profile';
import { tryLocalDate, type LocalDate } from '@/domain/time/local-date';
import { parseDecimal } from '@/shared/lib/parse-decimal';

/**
 * Lectura del formulario "Calcular según tu peso y tu meta", aparte del
 * componente por el mismo motivo que `goals-form.ts`: toda la lógica con casos
 * límite se prueba sin montar React.
 */

export interface PersonalPlanFields {
  readonly weightKg: string;
  readonly heightCm: string;
  readonly birthDate: string;
  readonly sex: Sex;
  readonly activityLevel: ActivityLevel;
  readonly goal: BodyGoal;
  readonly proteinPerKg: string;
}

/**
 * Edad mínima para sugerir un plan. Mifflin-St Jeor se validó en adultos, y
 * un plan de calorías para menores es terreno de pediatría, no de una
 * aplicación: el requisito de salud del proyecto pesa más que la comodidad.
 */
export const MIN_PLAN_AGE = 18;

/** Rangos de plausibilidad: atrapan erratas (80 escrito como 800), no juzgan cuerpos. */
const WEIGHT_RANGE = { min: 30, max: 300 } as const;
const HEIGHT_RANGE = { min: 120, max: 230 } as const;

export type PersonalPlanError =
  'weight' | 'height' | 'birthDate' | 'underage' | 'sex' | 'proteinPerKg';

/**
 * Unión discriminada: el campo `kind` dice qué rama es, y TypeScript deja leer
 * `body` solo cuando ya se ha comprobado que `kind === 'valid'`.
 */
export type PersonalPlanResult =
  | {
      readonly kind: 'valid';
      readonly body: BodyMetrics;
      readonly goal: BodyGoal;
      readonly proteinPerKg: number;
    }
  | { readonly kind: 'invalid'; readonly errors: readonly PersonalPlanError[] };

const inRange = (value: number, range: { min: number; max: number }): boolean =>
  Number.isFinite(value) && value >= range.min && value <= range.max;

export function parsePersonalPlan(
  fields: PersonalPlanFields,
  today: LocalDate,
): PersonalPlanResult {
  const errors: PersonalPlanError[] = [];

  const weightKg = parseDecimal(fields.weightKg);
  if (!inRange(weightKg, WEIGHT_RANGE)) {
    errors.push('weight');
  }

  const heightCm = parseDecimal(fields.heightCm);
  if (!inRange(heightCm, HEIGHT_RANGE)) {
    errors.push('height');
  }

  const birthDate = tryLocalDate(fields.birthDate);
  if (birthDate === undefined || birthDate > today) {
    errors.push('birthDate');
  } else if (ageOn(birthDate, today) < MIN_PLAN_AGE) {
    errors.push('underage');
  }

  if (fields.sex === 'unspecified') {
    errors.push('sex');
  }

  const proteinPerKg = parseDecimal(fields.proteinPerKg);
  if (!inRange(proteinPerKg, PROTEIN_PER_KG_RANGE)) {
    errors.push('proteinPerKg');
  }

  if (errors.length > 0 || birthDate === undefined) {
    return { kind: 'invalid', errors };
  }

  return {
    kind: 'valid',
    body: { weightKg, heightCm, birthDate, sex: fields.sex, activityLevel: fields.activityLevel },
    goal: fields.goal,
    proteinPerKg,
  };
}

/** Un número para un campo de texto, con coma decimal como el resto de la aplicación (D-030). */
export const toDecimalField = (value: number): string => String(value).replace('.', ',');

/** Los campos iniciales, a partir de lo que ya hubiera guardado en el perfil. */
export function initialPersonalPlanFields(
  body: BodyMetrics | undefined,
  goal: BodyGoal = 'maintain',
  proteinPerKg: number = DEFAULT_PROTEIN_PER_KG[goal],
): PersonalPlanFields {
  return {
    weightKg: body === undefined ? '' : toDecimalField(body.weightKg),
    heightCm: body === undefined ? '' : toDecimalField(body.heightCm),
    birthDate: body?.birthDate ?? '',
    sex: body?.sex ?? 'unspecified',
    activityLevel: body?.activityLevel ?? 'moderate',
    goal,
    proteinPerKg: toDecimalField(proteinPerKg),
  };
}
