import type { DisplayPreferences } from '@/domain/profile/profile';
import {
  gramsToKilograms,
  gramsToPounds,
  kilogramsToGrams,
  poundsToGrams,
  type Grams,
} from '@/domain/units/units';
import { parseDecimal } from '@/shared/lib/parse-decimal';

/**
 * Cargas del gimnasio en la capa de presentación (decisión 1 del proyecto):
 * dentro, gramos; fuera, kilos o libras según el perfil.
 */
export type MassUnit = DisplayPreferences['massUnit'];

export const loadUnitLabel = (unit: MassUnit): string => (unit === 'imperial' ? 'lb' : 'kg');

/** Un número en la unidad de la persona, sin la etiqueta: para rellenar un campo. */
export function loadInUnit(value: Grams, unit: MassUnit): number {
  const raw = unit === 'imperial' ? gramsToPounds(value) : gramsToKilograms(value);
  // Dos decimales bastan: 102,5 kg o 225,97 lb. Más es ruido de coma flotante.
  return Math.round(raw * 100) / 100;
}

export function formatLoad(value: Grams, unit: MassUnit, locale = 'es-ES'): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
    loadInUnit(value, unit),
  );
  return `${number} ${loadUnitLabel(unit)}`;
}

/** Tonelaje: sin decimales, con separador de miles (12.450 kg). */
export function formatTonnage(value: Grams, unit: MassUnit, locale = 'es-ES'): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    loadInUnit(value, unit),
  );
  return `${number} ${loadUnitLabel(unit)}`;
}

/**
 * Lee una carga tecleada. Vacío o "0" es una carga de cero (ejercicio con el
 * propio peso), no un error; negativo o texto sí lo son (`undefined`).
 */
export function parseLoad(text: string, unit: MassUnit): Grams | undefined {
  if (text.trim() === '') {
    return kilogramsToGrams(0);
  }
  const value = parseDecimal(text);
  if (!Number.isFinite(value) || value < 0 || value > 1000) {
    return undefined;
  }
  return unit === 'imperial' ? poundsToGrams(value) : kilogramsToGrams(value);
}

/** Un número entero positivo tecleado, o `undefined`. */
export function parseWholeNumber(text: string, min: number, max: number): number | undefined {
  const value = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : undefined;
}

/** "2:05" para 125 segundos. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}
