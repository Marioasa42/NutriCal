import { minEnergyGoalFor } from '@/domain/goals/goals';
import type { ActivityLevel, BodyMetrics } from '@/domain/profile/profile';
import type { LocalDate } from '@/domain/time/local-date';
import { grams, kilocalories, type Grams, type Kilocalories } from '@/domain/units/units';
import { invariant } from '@/shared/lib/invariant';

/**
 * Objetivos de calorías y macros calculados a partir del cuerpo y de una meta.
 *
 * Es una SUGERENCIA, nunca un valor impuesto: la pantalla de objetivos la
 * enseña desglosada y la persona decide si la aplica, y después puede seguir
 * editando cada cifra a mano. Todas las constantes de este archivo citan de
 * dónde salen, igual que `reference-intakes.ts` (D-060).
 */

/** Lo que quiere conseguir la persona. Unión de literales: solo valen estas cuatro cadenas. */
export type BodyGoal = 'loseFat' | 'maintain' | 'buildMuscle' | 'gainWeight';

export const BODY_GOALS = [
  'loseFat',
  'maintain',
  'buildMuscle',
  'gainWeight',
] as const satisfies readonly BodyGoal[];

/**
 * Factores de actividad física (PAL) que multiplican el metabolismo basal.
 *
 * Son los cinco escalones habituales de la literatura dietética (1,2 a 1,9),
 * coherentes con los rangos de nivel de actividad física de FAO/WHO/UNU (2004,
 * "Human energy requirements"): sedentario ≈ 1,40-1,69 en su escala, que mide
 * el gasto total y no solo el ejercicio. Son aproximaciones de población, no
 * una medida individual; por eso el resultado es editable.
 *
 * `satisfies Record<ActivityLevel, number>` comprueba que hay exactamente una
 * entrada por nivel sin perder el tipo literal de cada número.
 */
export const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
} as const satisfies Record<ActivityLevel, number>;

/**
 * Cuánto se aparta la energía del gasto de mantenimiento, por meta.
 *
 * - Ganar músculo (+10 %) y subir peso (+20 %): los dos extremos del superávit
 *   "modesto" de 10-20 % sobre mantenimiento que recomiendan Iraki, Fitschen,
 *   Espinar y Helms (2019), "Nutrition Recommendations for Bodybuilders in the
 *   Off-Season: A Narrative Review", Sports 7(7):154. El extremo bajo es el que
 *   proponen para limitar la ganancia de grasa.
 * - Perder grasa (−15 %): un déficit moderado, a propósito por el lado
 *   conservador. Helms, Aragon y Fitschen (2014), "Evidence-based
 *   recommendations for natural bodybuilding contest preparation", JISSN
 *   11:20, recomiendan perder 0,5-1 % del peso por semana para conservar masa
 *   muscular; un 15 % sobre el mantenimiento queda en la parte baja de ese
 *   ritmo para casi cualquier persona. Requisito de salud del proyecto: nada
 *   que empuje a comer cada vez menos, y además nunca baja del suelo de
 *   `minEnergyGoalFor`.
 */
export const ENERGY_ADJUSTMENT = {
  loseFat: 0.85,
  maintain: 1,
  buildMuscle: 1.1,
  gainWeight: 1.2,
} as const satisfies Record<BodyGoal, number>;

/**
 * Proteína por kilo de peso corporal, valor por defecto de cada meta.
 *
 * - 1,6 g/kg: el punto a partir del cual el metaanálisis de Morton et al.
 *   (2018), "A systematic review, meta-analysis and meta-regression of the
 *   effect of protein supplementation on resistance training-induced gains in
 *   muscle mass and strength in healthy adults", Br J Sports Med 52:376-384,
 *   deja de encontrar beneficio adicional en la masa libre de grasa.
 * - 2,2 g/kg en déficit: el extremo superior del intervalo de confianza de ese
 *   mismo trabajo, y por debajo de los 2,3-3,1 g/kg de masa magra de Helms et
 *   al. (2014) para dietas de definición: en déficit, más proteína ayuda a
 *   conservar músculo.
 */
export const DEFAULT_PROTEIN_PER_KG = {
  loseFat: 2.2,
  maintain: 1.6,
  buildMuscle: 1.6,
  gainWeight: 1.6,
} as const satisfies Record<BodyGoal, number>;

/**
 * Límites aceptados para la proteína por kilo. 0,8 g/kg es la referencia
 * poblacional para adultos (EFSA, 2012: PRI de 0,83 g/kg); por encima de
 * 3,0 g/kg ya no hay ningún trabajo de los citados que lo respalde.
 */
export const PROTEIN_PER_KG_RANGE = { min: 0.8, max: 3 } as const;

/**
 * Parte de la energía que va a grasa: 25 %, en el centro del intervalo de
 * referencia de EFSA para adultos (20-35 % de la energía, "Scientific Opinion
 * on Dietary Reference Values for fats", EFSA Journal 2010;8(3):1461).
 */
export const FAT_ENERGY_SHARE = 0.25;

/** Fibra: ingesta adecuada de EFSA para adultos (25 g/día, EFSA Journal 2010;8(3):1462). */
export const FIBER_ADEQUATE_INTAKE = 25;

/** Factores de Atwater: kilocalorías por gramo. */
const KCAL_PER_GRAM = { protein: 4, carbohydrates: 4, fat: 9 } as const;

export interface EnergyPlan {
  /** Metabolismo basal según Mifflin-St Jeor. */
  readonly basalMetabolicRate: Kilocalories;
  /** Gasto total estimado: basal × factor de actividad. */
  readonly maintenance: Kilocalories;
  readonly energy: Kilocalories;
  readonly protein: Grams;
  readonly carbohydrates: Grams;
  readonly fat: Grams;
  readonly fiber: Grams;
  /** `true` si la meta pedía menos energía que el suelo de seguridad y se subió hasta él. */
  readonly raisedToFloor: boolean;
}

/** Años cumplidos en una fecha. Se calcula con cadenas `YYYY-MM-DD` para no tocar husos horarios. */
export function ageOn(birthDate: LocalDate, date: LocalDate): number {
  const [birthYear, birthMonth, birthDay] = birthDate.split('-').map(Number);
  const [year, month, day] = date.split('-').map(Number);
  invariant(
    birthYear !== undefined &&
      birthMonth !== undefined &&
      birthDay !== undefined &&
      year !== undefined &&
      month !== undefined &&
      day !== undefined,
    'ageOn: fecha mal formada',
  );
  const hadBirthday = month > birthMonth || (month === birthMonth && day >= birthDay);
  return year - birthYear - (hadBirthday ? 0 : 1);
}

/**
 * Metabolismo basal de Mifflin-St Jeor (1990), "A new predictive equation for
 * resting energy expenditure in healthy individuals", Am J Clin Nutr
 * 51(2):241-247. Es la ecuación que la Academy of Nutrition and Dietetics
 * consideró más precisa en su revisión de 2005 (Frankenfield et al.).
 *
 * Solo admite sexo declarado: la ecuación tiene un término distinto para cada
 * uno y no hay forma honesta de promediarlo. Por eso `canSuggestGoals` lo exige.
 */
export function basalMetabolicRate(body: BodyMetrics, date: LocalDate): Kilocalories {
  invariant(body.sex !== 'unspecified', 'Mifflin-St Jeor necesita el sexo declarado');
  const age = ageOn(body.birthDate, date);
  const base = 10 * body.weightKg + 6.25 * body.heightCm - 5 * age;
  return kilocalories(Math.max(0, base + (body.sex === 'male' ? 5 : -161)));
}

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

/**
 * El plan completo: energía según la meta, proteína por kilo, grasa como
 * porcentaje de la energía y el resto en hidratos de carbono.
 *
 * El orden importa: primero se fija la proteína (la que tiene respaldo por
 * kilo), después la grasa (por porcentaje) y los hidratos de carbono reciben
 * lo que sobra. Si con una proteína muy alta y poca energía no sobrara nada,
 * los hidratos de carbono quedan en cero en vez de en negativo.
 */
export function suggestEnergyPlan(options: {
  body: BodyMetrics;
  goal: BodyGoal;
  proteinPerKg: number;
  date: LocalDate;
}): EnergyPlan {
  const { body, goal, proteinPerKg, date } = options;
  invariant(
    proteinPerKg >= PROTEIN_PER_KG_RANGE.min && proteinPerKg <= PROTEIN_PER_KG_RANGE.max,
    `suggestEnergyPlan: proteína por kilo fuera de rango (${proteinPerKg})`,
  );

  const basal = basalMetabolicRate(body, date);
  const maintenance = basal * ACTIVITY_FACTORS[body.activityLevel];
  const wanted = roundTo(maintenance * ENERGY_ADJUSTMENT[goal], 10);
  const floor = minEnergyGoalFor(body.sex);
  const energy = Math.max(wanted, floor);

  const protein = Math.round(body.weightKg * proteinPerKg);
  const fat = Math.round((energy * FAT_ENERGY_SHARE) / KCAL_PER_GRAM.fat);
  const remaining = energy - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat;
  const carbohydrates = Math.max(0, Math.round(remaining / KCAL_PER_GRAM.carbohydrates));

  return {
    basalMetabolicRate: kilocalories(Math.round(basal)),
    maintenance: kilocalories(roundTo(maintenance, 10)),
    energy: kilocalories(energy),
    protein: grams(protein),
    carbohydrates: grams(carbohydrates),
    fat: grams(fat),
    fiber: grams(FIBER_ADEQUATE_INTAKE),
    raisedToFloor: wanted < floor,
  };
}
