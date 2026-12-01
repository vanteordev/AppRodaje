/**
 * Fechas de calendario (sin hora) en formato ISO "AAAA-MM-DD", en la zona horaria del móvil.
 * Funciones puras → __tests__/dates-test.ts.
 */

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayISO = (now: Date = new Date()) => toISO(now);

/** "2026-03-12" → Date a las 00:00 locales. null si no es una fecha válida. */
export function parseISO(s: string | null | undefined): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getMonth() !== Number(m[2]) - 1) return null;
  return d;
}

export const isValidISO = (s: string | null | undefined) => parseISO(s) != null;

/** Suma meses; si el día no existe en el mes de destino, se queda en el último día (31 ene + 1 = 28/29 feb) */
export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso)!;
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return toISO(target);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso)!;
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** Días de a hasta b (positivo si b es posterior) */
export function daysBetween(a: string, b: string): number {
  const da = parseISO(a)!;
  const db = parseISO(b)!;
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86_400_000);
}

/** Años cumplidos entre dos fechas (como una edad) */
export function fullYears(from: string, to: string): number {
  const a = parseISO(from)!;
  const b = parseISO(to)!;
  let y = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--;
  return y;
}

export const minISO = (...dates: (string | null | undefined)[]) => dates.filter((d): d is string => !!d).sort()[0] ?? null;

/** "12 mar 2026" */
export function formatDate(iso: string | null | undefined): string {
  const d = parseISO(iso);
  if (!d) return '';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "marzo de 2026" */
export function formatMonth(iso: string | null | undefined): string {
  const d = parseISO(iso);
  if (!d) return '';
  return `${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "hoy", "mañana", "en 3 días", "en 2 meses", "hace 5 días"… */
export function relativeDays(days: number): string {
  if (days === 0) return 'hoy';
  if (days === 1) return 'mañana';
  if (days === -1) return 'ayer';
  const abs = Math.abs(days);
  let text: string;
  if (abs < 45) text = `${abs} días`;
  else if (abs < 365 * 2) {
    const m = Math.round(abs / 30.44);
    text = m === 1 ? '1 mes' : `${m} meses`;
  } else text = `${Math.round(abs / 365.25)} años`;
  return days > 0 ? `en ${text}` : `hace ${text}`;
}

/** Fecha escrita por el usuario ("12/03/2026", "12-3-26", "2026-03-12") → ISO, o null */
export function parseUserDate(s: string): string | null {
  const t = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return isValidISO(t) ? t : null;
  const m = /^(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{2}|\d{4})$/.exec(t);
  if (!m) return null;
  let y = Number(m[3]);
  if (y < 100) y += y > 50 ? 1900 : 2000;
  const iso = `${y}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidISO(iso) ? iso : null;
}

/** ISO → "12/03/2026" (para los campos de texto) */
export function toUserDate(iso: string | null | undefined): string {
  const d = parseISO(iso);
  if (!d) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
