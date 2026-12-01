/**
 * Plan de avisos locales (puro → __tests__/reminders-test.ts). El programador (notifications.ts)
 * cancela los anteriores y programa estos cada vez que se abre la app o cambian los datos.
 *
 * iOS permite 64 avisos pendientes por app: se programan los más próximos (como mucho MAX_PENDING).
 */
import type { NotificationPrefs } from '@/db/settings';
import { addDays, daysBetween, formatDate, parseISO, toISO } from '@/lib/dates';
import type { AgendaItem } from '@/lib/overview';
import type { Vehicle } from '@/lib/types';

export const MAX_PENDING = 50;

export type PlannedReminder = { id: string; date: string; hour: number; title: string; body: string; url: string };

const KIND_TITLE: Record<AgendaItem['kind'], string> = {
  tarea: 'Mantenimiento',
  itv: 'ITV',
  seguro: 'Seguro',
  impuesto: 'Impuesto de circulación',
  v16: 'Baliza V16',
  otro: 'Recordatorio',
  carne: 'Carné de conducir',
  documento: 'Documento',
};

export function planReminders(agenda: AgendaItem[], vehicles: Vehicle[], prefs: NotificationPrefs, today: string, lastKmUpdate: string | null): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  const name = (id: string | null) => vehicles.find((v) => v.id === id)?.name ?? '';

  for (const a of agenda) {
    const isTask = a.kind === 'tarea';
    if (isTask && !prefs.maintenance) continue;
    if (!isTask && !prefs.legal) continue;
    const who = name(a.vehicleId);
    const prefix = who ? `${who}: ` : '';
    // Aviso previo
    const before = addDays(a.date, -a.noticeDays);
    if (before > today) {
      out.push({ id: `r-${a.id}-antes`, date: before, hour: prefs.hour, title: `${prefix}${a.title}`, body: isTask ? `Toca en unas ${Math.round(a.noticeDays / 7)} semanas (hacia el ${formatDate(a.date)}).` : `Vence el ${formatDate(a.date)}.`, url: a.route });
    }
    // El día
    if (a.date > today) {
      out.push({ id: `r-${a.id}-dia`, date: a.date, hour: prefs.hour, title: `${prefix}${a.title}`, body: isTask ? 'Toca hoy según el plan de mantenimiento.' : `Vence hoy. ${KIND_TITLE[a.kind]}.`, url: a.route });
    }
  }

  // Recordatorio de km: el próximo día elegido (si esta semana ya se actualizaron, el siguiente periodo)
  if (prefs.km && vehicles.length) {
    let next = nextWeekday(today, prefs.kmWeekday);
    if (lastKmUpdate && daysBetween(lastKmUpdate, next) < prefs.kmEveryDays) next = nextWeekday(addDays(lastKmUpdate, prefs.kmEveryDays), prefs.kmWeekday);
    for (let i = 0; i < 4; i++) {
      out.push({
        id: `r-km-${i}`,
        date: next,
        hour: prefs.hour,
        title: 'Actualiza los km',
        body: vehicles.length === 1 ? `¿Cuántos km marca ${vehicles[0].name}? Así los avisos de mantenimiento son exactos.` : '¿Cuántos km marcan tus vehículos? Así los avisos de mantenimiento son exactos.',
        url: '/km',
      });
      next = addDays(next, prefs.kmEveryDays);
    }
  }

  return out
    .filter((r) => r.date > today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(0, MAX_PENDING);
}

/** Próximo día de la semana (1 = lunes … 7 = domingo), sin contar hoy */
export function nextWeekday(fromISO: string, weekday: number): string {
  const d = parseISO(fromISO)!;
  const current = ((d.getDay() + 6) % 7) + 1;
  let diff = (weekday - current + 7) % 7;
  if (diff === 0) diff = 7;
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff));
}
