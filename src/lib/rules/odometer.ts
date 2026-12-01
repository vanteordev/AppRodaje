/**
 * Kilómetros: ritmo de uso, estimación de los km de hoy y comprobación de lecturas nuevas.
 * Funciones puras → __tests__/odometer-test.ts.
 */
import { addDays, daysBetween, formatDate } from '@/lib/dates';
import { formatKm } from '@/lib/format';

export type Reading = { date: string; km: number };

/** Días hacia atrás que se miran para calcular el ritmo */
export const RATE_WINDOW_DAYS = 180;
/** Como mucho se estima esta cantidad de días desde la última lectura */
const MAX_ESTIMATE_DAYS = 120;

/** Última lectura (la de fecha más reciente y, en el mismo día, la de más km) */
export function lastReading(readings: Reading[]): Reading | null {
  if (!readings.length) return null;
  return [...readings].sort((a, b) => (a.date === b.date ? b.km - a.km : a.date < b.date ? 1 : -1))[0];
}

/**
 * km al día según las lecturas de los últimos 180 días (de la primera a la última dentro de la
 * ventana). Hacen falta al menos 7 días entre ellas. null si no hay datos suficientes.
 */
export function dailyRate(readings: Reading[], today: string): number | null {
  const last = lastReading(readings);
  if (!last) return null;
  const from = addDays(last.date, -RATE_WINDOW_DAYS);
  const inWindow = readings.filter((r) => r.date >= from && r.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (inWindow.length < 2) {
    // Con todo el historial si hay pocas lecturas recientes
    const all = [...readings].sort((a, b) => (a.date < b.date ? -1 : 1));
    if (all.length < 2) return null;
    return rateBetween(all[0], all[all.length - 1]);
  }
  return rateBetween(inWindow[0], inWindow[inWindow.length - 1]);
}

function rateBetween(a: Reading, b: Reading): number | null {
  const days = daysBetween(a.date, b.date);
  if (days < 7 || b.km < a.km) return null;
  return (b.km - a.km) / days;
}

export type KmNow = {
  /** Última lectura real */
  real: Reading | null;
  /** km estimados hoy (= real si es de hoy o no hay ritmo) */
  estimated: number | null;
  rate: number | null;
  /** Días desde la última lectura */
  age: number | null;
};

export function kmNow(readings: Reading[], today: string): KmNow {
  const real = lastReading(readings);
  if (!real) return { real: null, estimated: null, rate: null, age: null };
  const rate = dailyRate(readings, today);
  const age = Math.max(0, daysBetween(real.date, today));
  const estimated = rate == null ? real.km : Math.round(real.km + rate * Math.min(age, MAX_ESTIMATE_DAYS));
  return { real, estimated, rate, age };
}

export type ReadingCheck = { ok: true; warning?: string } | { ok: false; error: string };

/**
 * Comprueba una lectura nueva frente a las que ya hay:
 * - no puede ser menor que una lectura anterior (salvo corrección explícita);
 * - avisa si parece demasiado alta para el tiempo pasado (más de 1.500 km al día).
 */
export function checkReading(readings: Reading[], date: string, km: number): ReadingCheck {
  if (!Number.isFinite(km) || km < 0) return { ok: false, error: 'Escribe los km que marca el cuentakilómetros.' };
  const before = readings.filter((r) => r.date <= date).sort((a, b) => b.km - a.km)[0];
  const after = readings.filter((r) => r.date > date).sort((a, b) => a.km - b.km)[0];
  if (before && km < before.km) return { ok: false, error: `Es menos de lo que marcaba el ${formatDate(before.date)} (${formatKm(before.km)}).` };
  if (after && km > after.km) return { ok: false, error: `Es más de lo que marcaba más tarde, el ${formatDate(after.date)} (${formatKm(after.km)}).` };
  if (before) {
    const days = Math.max(1, daysBetween(before.date, date));
    if ((km - before.km) / days > 1500) return { ok: true, warning: 'Son muchos km para tan pocos días. Comprueba que no sobra ninguna cifra.' };
  }
  return { ok: true };
}

/** Fecha estimada en que se llegará a `targetKm` con el ritmo actual (null si no hay ritmo) */
export function dateForKm(now: KmNow, targetKm: number, today: string): string | null {
  if (now.estimated == null || !now.rate || now.rate <= 0) return null;
  const remaining = targetKm - now.estimated;
  if (remaining <= 0) return today;
  const days = Math.ceil(remaining / now.rate);
  if (days > 3650) return null;
  return addDays(today, days);
}

/**
 * Candidatos a lectura del cuentakilómetros a partir del texto reconocido en una foto (OCR):
 * números de 1 a 7 cifras (con o sin puntos de miles), sin decimales (los parciales suelen llevar
 * decimal), ordenados por lo probables que son según la última lectura y la estimación.
 */
export function odometerCandidates(lines: string[], expected: number | null, minKm: number | null): number[] {
  const found = new Map<number, number>();
  for (const line of lines) {
    const clean = line.replace(/[oO]/g, '0').replace(/[lI|]/g, '1');
    const re = /(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})+|\d{1,7})(?![\d]|[.,]\d)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(clean))) {
      const n = Number(m[1].replace(/[.\s]/g, ''));
      if (!Number.isFinite(n) || n < 10 || n > 2_000_000) continue;
      // Más puntos si está en una línea con "km" o es el número más largo
      let score = m[1].replace(/\D/g, '').length;
      if (/km/i.test(line)) score += 3;
      if (minKm != null && n < minKm) score -= 20;
      if (expected != null) {
        const diff = Math.abs(n - expected) / Math.max(1000, expected);
        score += diff < 0.05 ? 10 : diff < 0.2 ? 5 : diff < 1 ? 1 : -5;
      }
      found.set(n, Math.max(found.get(n) ?? -Infinity, score));
    }
  }
  return [...found.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([n]) => n).slice(0, 5);
}
