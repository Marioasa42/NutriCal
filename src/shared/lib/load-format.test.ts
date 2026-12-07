import { describe, expect, it } from 'vitest';

import { kilogramsToGrams, poundsToGrams } from '@/domain/units/units';
import {
  formatDuration,
  formatLoad,
  formatTonnage,
  loadInUnit,
  parseLoad,
  parseWholeNumber,
} from '@/shared/lib/load-format';

describe('cargas en la capa de presentación', () => {
  it('formatea en kilos con coma decimal', () => {
    expect(formatLoad(kilogramsToGrams(102.5), 'metric')).toBe('102,5 kg');
  });

  it('formatea en libras si el perfil lo pide', () => {
    expect(formatLoad(kilogramsToGrams(100), 'imperial')).toBe('220,46 lb');
    expect(loadInUnit(poundsToGrams(225), 'imperial')).toBe(225);
  });

  it('el tonelaje va sin decimales y con separador de miles', () => {
    expect(formatTonnage(kilogramsToGrams(12_450.4), 'metric')).toBe('12.450 kg');
  });

  it('lee lo tecleado en la unidad de la persona y lo guarda en gramos', () => {
    expect(parseLoad('102,5', 'metric')).toBe(102_500);
    expect(parseLoad('45', 'imperial')).toBeCloseTo(20_411.66, 1);
    expect(parseLoad('', 'metric')).toBe(0);
    expect(parseLoad('-5', 'metric')).toBeUndefined();
    expect(parseLoad('mucho', 'metric')).toBeUndefined();
  });

  it('las repeticiones y la RIR son enteros dentro de su rango', () => {
    expect(parseWholeNumber('8', 1, 100)).toBe(8);
    expect(parseWholeNumber('8,5', 1, 100)).toBeUndefined();
    expect(parseWholeNumber('', 0, 10)).toBeUndefined();
    expect(parseWholeNumber('11', 0, 10)).toBeUndefined();
  });

  it('formatea el descanso como minutos y segundos', () => {
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(59.9)).toBe('0:59');
  });
});
