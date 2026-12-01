/**
 * Formato de números, km, dinero y consumo en español. Funciones puras → __tests__/format-test.ts.
 * Se hace a mano (sin Intl) para que salga igual en todos los móviles.
 */

/** 23450 → "23.450" */
export function formatNumber(n: number, decimals = 0): string {
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, dec] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}${grouped}${dec ? `,${dec}` : ''}`;
}

export const formatKm = (km: number | null | undefined) => (km == null ? '—' : `${formatNumber(Math.round(km))} km`);

/** Céntimos → "1.234,56 €" (sin decimales si son ,00 y se pide compacto) */
export function formatMoney(cents: number | null | undefined, compact = false): string {
  if (cents == null) return '—';
  const euros = cents / 100;
  if (compact && Number.isInteger(euros)) return `${formatNumber(euros)} €`;
  return `${formatNumber(euros, 2)} €`;
}

/** Texto del usuario ("12,50", "12.5", "1.234,50") → céntimos, o null */
export function parseMoney(s: string): number | null {
  const t = s.replace(/[€\s]/g, '');
  if (!t) return null;
  let norm = t;
  if (t.includes(',')) norm = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) norm = t.replace(/\./g, '');
  const n = Number(norm);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Texto del usuario ("23.450", "23450 km") → km enteros, o null */
export function parseKm(s: string): number | null {
  const t = s.replace(/km/i, '').replace(/[\s.]/g, '').replace(',', '.');
  if (!t) return null;
  const n = Math.round(Number(t));
  if (!Number.isFinite(n) || n < 0 || n > 3_000_000) return null;
  return n;
}

/** Número decimal del usuario ("45,3") → number, o null */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const kwToCv = (kw: number) => Math.round(kw * 1.35962);

/** "5,8 l/100 km" o "16,2 kWh/100 km" */
export const formatConsumption = (v: number | null, electric = false) => (v == null ? '—' : `${formatNumber(v, 1)} ${electric ? 'kWh' : 'l'}/100 km`);

/** Plural sencillo: plural(3, 'vehículo', 'vehículos') → "3 vehículos" */
export const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** Primera letra en mayúscula */
export const capitalize = (s: string) => (s ? s[0].toLocaleUpperCase('es') + s.slice(1) : s);
