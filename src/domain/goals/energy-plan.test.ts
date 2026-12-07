import { describe, expect, it } from 'vitest';

import {
  ageOn,
  basalMetabolicRate,
  DEFAULT_PROTEIN_PER_KG,
  suggestEnergyPlan,
} from '@/domain/goals/energy-plan';
import type { BodyMetrics } from '@/domain/profile/profile';
import { localDate } from '@/domain/time/local-date';

const DATE = localDate('2026-12-07');

function body(overrides: Partial<BodyMetrics> = {}): BodyMetrics {
  return {
    heightCm: 180,
    weightKg: 80,
    birthDate: localDate('1996-01-15'),
    sex: 'male',
    activityLevel: 'moderate',
    ...overrides,
  };
}

describe('ageOn', () => {
  it('no cumple años hasta el mismo día del cumpleaños', () => {
    expect(ageOn(localDate('2000-12-08'), DATE)).toBe(25);
    expect(ageOn(localDate('2000-12-07'), DATE)).toBe(26);
    expect(ageOn(localDate('2000-01-01'), DATE)).toBe(26);
  });

  it('el 29 de febrero cumple el 1 de marzo en años no bisiestos', () => {
    expect(ageOn(localDate('2000-02-29'), localDate('2027-02-28'))).toBe(26);
    expect(ageOn(localDate('2000-02-29'), localDate('2027-03-01'))).toBe(27);
  });
});

describe('basalMetabolicRate (Mifflin-St Jeor)', () => {
  it('hombre: 10·peso + 6,25·talla − 5·edad + 5', () => {
    // 800 + 1125 − 150 + 5
    expect(basalMetabolicRate(body(), DATE)).toBe(1780);
  });

  it('mujer: el mismo cálculo con −161', () => {
    expect(basalMetabolicRate(body({ sex: 'female' }), DATE)).toBe(1614);
  });

  it('sin sexo declarado no calcula: la ecuación no tiene término neutro', () => {
    expect(() => basalMetabolicRate(body({ sex: 'unspecified' }), DATE)).toThrow();
  });
});

describe('suggestEnergyPlan', () => {
  it('mantener: basal × actividad, proteína por kilo, 25 % de grasa y el resto en hidratos', () => {
    const plan = suggestEnergyPlan({
      body: body(),
      goal: 'maintain',
      proteinPerKg: 1.6,
      date: DATE,
    });
    // 1780 × 1,55 = 2759 → redondeo a 10 kcal
    expect(plan.maintenance).toBe(2760);
    expect(plan.energy).toBe(2760);
    expect(plan.protein).toBe(128);
    expect(plan.fat).toBe(77);
    // 2760 − 128·4 − 77·9 = 1555 kcal → 389 g
    expect(plan.carbohydrates).toBe(389);
    expect(plan.fiber).toBe(25);
    expect(plan.raisedToFloor).toBe(false);
  });

  it('cada meta aplica su ajuste sobre el mantenimiento', () => {
    const energyFor = (goal: 'loseFat' | 'buildMuscle' | 'gainWeight') =>
      suggestEnergyPlan({ body: body(), goal, proteinPerKg: 1.6, date: DATE }).energy;
    expect(energyFor('loseFat')).toBe(2350);
    expect(energyFor('buildMuscle')).toBe(3030);
    expect(energyFor('gainWeight')).toBe(3310);
  });

  it('perder grasa nunca baja del suelo de seguridad, y lo avisa', () => {
    const small = body({
      sex: 'female',
      weightKg: 45,
      heightCm: 150,
      birthDate: localDate('1986-06-01'),
      activityLevel: 'sedentary',
    });
    const plan = suggestEnergyPlan({
      body: small,
      goal: 'loseFat',
      proteinPerKg: DEFAULT_PROTEIN_PER_KG.loseFat,
      date: DATE,
    });
    expect(plan.energy).toBe(1200);
    expect(plan.raisedToFloor).toBe(true);
  });

  it('los hidratos se quedan en cero, nunca en negativo', () => {
    const heavy = body({ weightKg: 150, heightCm: 150, activityLevel: 'sedentary' });
    const plan = suggestEnergyPlan({ body: heavy, goal: 'loseFat', proteinPerKg: 3, date: DATE });
    expect(plan.carbohydrates).toBeGreaterThanOrEqual(0);
  });

  it('rechaza una proteína por kilo fuera de rango', () => {
    expect(() =>
      suggestEnergyPlan({ body: body(), goal: 'maintain', proteinPerKg: 5, date: DATE }),
    ).toThrow();
  });
});
