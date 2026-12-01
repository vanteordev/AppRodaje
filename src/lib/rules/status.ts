/**
 * Estado de cada tarea del plan (al día, pronto, vencida o sin datos) y de cada vehículo.
 * Funciones puras → __tests__/status-test.ts.
 *
 * Una tarea vence por km o por tiempo, lo que antes llegue. Para los km se usa la estimación de hoy
 * (ritmo de uso), y se calcula también la fecha aproximada en que se llegará a esos km.
 */
import { addDays, addMonths, daysBetween } from '@/lib/dates';
import type { Task } from '@/lib/types';
import { dateForKm, type KmNow } from './odometer';

export type TaskState = 'vencida' | 'pronto' | 'al-dia' | 'sin-datos';

export type TaskStatus = {
  state: TaskState;
  dueKm: number | null;
  dueDate: string | null;
  /** km que faltan (negativo si se ha pasado) con la estimación de hoy */
  kmLeft: number | null;
  /** días que faltan por fecha */
  daysLeft: number | null;
  /** Fecha prevista (la primera entre la de tiempo y la estimada por km) */
  expected: string | null;
  /** El vencimiento se basa en km estimados (no en una lectura real de hoy) */
  byEstimate: boolean;
};

/** Días antes en que una tarea pasa a "pronto" */
export const SOON_DAYS = 30;
/** Fracción del intervalo de km en que una tarea pasa a "pronto" */
export const SOON_FRACTION = 0.1;

/** Suma un intervalo en meses (admite fracciones: 0,5 meses = 15 días) */
export function addInterval(iso: string, months: number): string {
  if (Number.isInteger(months)) return addMonths(iso, months);
  return addDays(iso, Math.round(months * 30.44));
}

/**
 * `baseline` se usa cuando no se sabe cuándo se hizo la tarea por última vez (fecha y km de compra o
 * de alta). Si tampoco hay eso, queda "sin datos".
 */
export function taskStatus(task: Pick<Task, 'intervalKm' | 'intervalMonths' | 'lastDate' | 'lastKm' | 'active'>, km: KmNow, today: string, baseline?: { date: string | null; km: number | null }): TaskStatus {
  const lastDate = task.lastDate ?? baseline?.date ?? null;
  const lastKm = task.lastKm ?? (task.lastDate ? null : (baseline?.km ?? null));
  const empty: TaskStatus = { state: 'sin-datos', dueKm: null, dueDate: null, kmLeft: null, daysLeft: null, expected: null, byEstimate: false };
  if (!task.intervalKm && !task.intervalMonths) return empty;

  const dueKm = task.intervalKm && lastKm != null ? lastKm + task.intervalKm : null;
  const dueDate = task.intervalMonths && lastDate ? addInterval(lastDate, task.intervalMonths) : null;
  if (dueKm == null && dueDate == null) return empty;

  const kmLeft = dueKm != null && km.estimated != null ? dueKm - km.estimated : null;
  const daysLeft = dueDate ? daysBetween(today, dueDate) : null;
  const kmDate = dueKm != null ? dateForKm(km, dueKm, today) : null;
  const expected = [dueDate, kmDate].filter((d): d is string => !!d).sort()[0] ?? null;

  const kmOver = kmLeft != null && kmLeft <= 0;
  const dateOver = daysLeft != null && daysLeft < 0;
  const kmSoon = kmLeft != null && task.intervalKm != null && kmLeft <= Math.max(100, task.intervalKm * SOON_FRACTION);
  const expectedSoon = expected != null && daysBetween(today, expected) <= SOON_DAYS;
  const dateSoon = daysLeft != null && daysLeft <= SOON_DAYS;

  const state: TaskState = kmOver || dateOver ? 'vencida' : kmSoon || dateSoon || expectedSoon ? 'pronto' : 'al-dia';
  const byEstimate = km.real != null && km.estimated !== km.real.km && (kmOver || kmSoon) && !(dateOver || dateSoon);
  return { state, dueKm, dueDate, kmLeft, daysLeft, expected, byEstimate };
}

const ORDER: Record<TaskState, number> = { vencida: 0, pronto: 1, 'sin-datos': 2, 'al-dia': 3 };

export const compareStatus = (a: TaskStatus, b: TaskStatus) => ORDER[a.state] - ORDER[b.state] || (a.expected ?? '9999').localeCompare(b.expected ?? '9999');

export type Light = 'rojo' | 'ambar' | 'verde' | 'gris';

/** Semáforo de un conjunto de estados (vehículo) */
export function light(states: TaskState[]): Light {
  if (states.includes('vencida')) return 'rojo';
  if (states.includes('pronto')) return 'ambar';
  if (states.length && states.every((s) => s === 'sin-datos')) return 'gris';
  return 'verde';
}

/** "Faltan 1.200 km", "Te has pasado 300 km", "En 3 semanas"… para la ficha */
export function dueText(s: TaskStatus, today: string): string {
  const fmt = (n: number) => Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (s.state === 'sin-datos') return 'Dinos cuándo se hizo por última vez';
  const parts: string[] = [];
  if (s.kmLeft != null) parts.push(s.kmLeft <= 0 ? `Te has pasado ${fmt(s.kmLeft)} km` : `Faltan ${fmt(s.kmLeft)} km`);
  if (s.daysLeft != null) {
    const d = s.daysLeft;
    parts.push(d < 0 ? `venció hace ${fmtDays(-d)}` : d === 0 ? 'vence hoy' : `vence en ${fmtDays(d)}`);
  } else if (s.expected && s.kmLeft != null && s.kmLeft > 0) {
    const d = daysBetween(today, s.expected);
    parts.push(`hacia ${d <= 1 ? 'mañana' : `dentro de ${fmtDays(d)}`}`);
  }
  const text = parts.join(' · ');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

function fmtDays(d: number): string {
  if (d < 14) return d === 1 ? '1 día' : `${d} días`;
  if (d < 60) return `${Math.round(d / 7)} semanas`;
  if (d < 730) return `${Math.round(d / 30.44)} meses`;
  return `${Math.round(d / 365.25)} años`;
}
