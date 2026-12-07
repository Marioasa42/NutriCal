import { describe, expect, it } from 'vitest';

import { localDate } from '@/domain/time/local-date';
import {
  initialPersonalPlanFields,
  parsePersonalPlan,
  type PersonalPlanFields,
} from '@/features/goals/personal-plan-form';

const TODAY = localDate('2026-12-07');

function fields(overrides: Partial<PersonalPlanFields> = {}): PersonalPlanFields {
  return {
    weightKg: '72,5',
    heightCm: '175',
    birthDate: '1995-04-10',
    sex: 'female',
    activityLevel: 'light',
    goal: 'buildMuscle',
    proteinPerKg: '1,8',
    ...overrides,
  };
}

describe('parsePersonalPlan', () => {
  it('acepta coma decimal y devuelve el cuerpo listo para guardar', () => {
    const result = parsePersonalPlan(fields(), TODAY);
    expect(result).toEqual({
      kind: 'valid',
      body: {
        weightKg: 72.5,
        heightCm: 175,
        birthDate: '1995-04-10',
        sex: 'female',
        activityLevel: 'light',
      },
      goal: 'buildMuscle',
      proteinPerKg: 1.8,
    });
  });

  it('exige sexo declarado, porque la fórmula no tiene término neutro', () => {
    const result = parsePersonalPlan(fields({ sex: 'unspecified' }), TODAY);
    expect(result).toEqual({ kind: 'invalid', errors: ['sex'] });
  });

  it('no sugiere un plan a menores de edad', () => {
    const result = parsePersonalPlan(fields({ birthDate: '2009-12-08' }), TODAY);
    expect(result).toEqual({ kind: 'invalid', errors: ['underage'] });
    // El día que cumple 18 ya sí.
    expect(parsePersonalPlan(fields({ birthDate: '2008-12-07' }), TODAY).kind).toBe('valid');
  });

  it('rechaza fechas futuras, erratas de peso y talla, y proteína fuera de rango', () => {
    const result = parsePersonalPlan(
      fields({ birthDate: '2027-01-01', weightKg: '725', heightCm: '', proteinPerKg: '4' }),
      TODAY,
    );
    expect(result).toEqual({
      kind: 'invalid',
      errors: ['weight', 'height', 'birthDate', 'proteinPerKg'],
    });
  });
});

describe('initialPersonalPlanFields', () => {
  it('sin cuerpo guardado, deja los campos vacíos y la proteína de la meta', () => {
    const initial = initialPersonalPlanFields(undefined, 'loseFat');
    expect(initial.weightKg).toBe('');
    expect(initial.sex).toBe('unspecified');
    expect(initial.proteinPerKg).toBe('2,2');
  });
});
