/**
 * Resumen de todos los vehículos: km, estado de cada tarea, ITV, seguro, otras fechas y la agenda de
 * lo próximo. Lo usan Inicio, el Garaje, la ficha del vehículo y los avisos. Función pura →
 * __tests__/overview-test.ts.
 */
import { addDays, daysBetween } from '@/lib/dates';
import { LICENSE_NOTICE_DAYS } from '@/lib/rules/legal';
import { itvStatus, type ItvStatus } from '@/lib/rules/itv';
import { estimateLabel, type EnvLabel } from '@/lib/rules/label';
import { kmNow, type KmNow } from '@/lib/rules/odometer';
import { compareStatus, light, taskStatus, type Light, type TaskStatus } from '@/lib/rules/status';
import type { Driver, Insurance, ItvRecord, Obligation, OdometerReading, StoredFile, Task, Vehicle } from '@/lib/types';

export type AgendaKind = 'tarea' | 'itv' | 'seguro' | 'impuesto' | 'v16' | 'otro' | 'carne' | 'documento';
export type AgendaState = 'vencida' | 'pronto' | 'al-dia';

export type AgendaItem = {
  id: string;
  vehicleId: string | null;
  kind: AgendaKind;
  title: string;
  /** Fecha prevista (por fecha o estimada por km) */
  date: string;
  state: AgendaState;
  /** Texto corto con km o plazo */
  detail?: string;
  /** Avisar con estos días de antelación */
  noticeDays: number;
  /** Pantalla que se abre al tocarlo */
  route: string;
};

export type TaskWithStatus = Task & { status: TaskStatus };

export type VehicleOverview = {
  vehicle: Vehicle;
  km: KmNow;
  tasks: TaskWithStatus[];
  itv: ItvStatus;
  insurance: Insurance | null;
  label: EnvLabel | null;
  light: Light;
  /** Lo más urgente (para la tarjeta del Garaje) */
  next: AgendaItem[];
  counts: { vencidas: number; pronto: number; sinDatos: number };
};

export type OverviewData = {
  vehicles: Vehicle[];
  tasks: Task[];
  readings: OdometerReading[];
  itv: ItvRecord[];
  insurance: Insurance[];
  obligations: Obligation[];
  drivers: Driver[];
  files: StoredFile[];
};

export type Overview = { vehicles: VehicleOverview[]; agenda: AgendaItem[] };

const stateFromDays = (days: number, notice: number): AgendaState => (days < 0 ? 'vencida' : days <= notice ? 'pronto' : 'al-dia');

export function buildOverview(data: OverviewData, today: string): Overview {
  const agenda: AgendaItem[] = [];
  const vehicles: VehicleOverview[] = [];

  for (const v of data.vehicles) {
    const readings = data.readings.filter((r) => r.vehicleId === v.id);
    const km = kmNow(readings, today);
    const baseline = { date: v.purchaseDate ?? (readings.length ? [...readings].sort((a, b) => (a.date < b.date ? -1 : 1))[0].date : null), km: v.purchaseKm ?? (readings.length ? Math.min(...readings.map((r) => r.km)) : null) };
    const tasks: TaskWithStatus[] = data.tasks
      .filter((t) => t.vehicleId === v.id && t.active)
      .map((t) => ({ ...t, status: taskStatus(t, km, today, t.lastDate || t.lastKm != null ? undefined : baseline) }))
      .sort((a, b) => compareStatus(a.status, b.status));
    const vItems: AgendaItem[] = [];

    for (const t of tasks) {
      if (t.status.state === 'sin-datos' || !t.status.expected) continue;
      const detail = t.status.kmLeft != null ? (t.status.kmLeft <= 0 ? `pasada ${Math.abs(t.status.kmLeft)} km` : `faltan ${t.status.kmLeft} km`) : undefined;
      vItems.push({ id: `tarea-${t.id}`, vehicleId: v.id, kind: 'tarea', title: t.name, date: t.status.expected, state: t.status.state === 'al-dia' ? 'al-dia' : t.status.state, detail, noticeDays: 14, route: `/tarea/${t.id}` });
    }

    const records = data.itv.filter((r) => r.vehicleId === v.id);
    const itv = itvStatus(v, records, today);
    if (itv.kind === 'reinspeccion') {
      vItems.push({ id: `itv-${v.id}`, vehicleId: v.id, kind: 'itv', title: 'Volver a pasar la ITV', date: itv.due, state: stateFromDays(itv.days, 30), noticeDays: 30, route: `/papeles/${v.id}` });
    } else if (itv.kind === 'vigente' || itv.kind === 'pronto' || itv.kind === 'vencida') {
      vItems.push({ id: `itv-${v.id}`, vehicleId: v.id, kind: 'itv', title: itv.estimated ? 'ITV (fecha estimada)' : 'ITV', date: itv.due, state: stateFromDays(itv.days, 30), noticeDays: 30, route: `/papeles/${v.id}` });
    }

    const ins = data.insurance.find((i) => i.vehicleId === v.id) ?? null;
    if (ins?.expiry) vItems.push({ id: `seguro-${v.id}`, vehicleId: v.id, kind: 'seguro', title: 'Renovación del seguro', date: ins.expiry, state: stateFromDays(daysBetween(today, ins.expiry), 30), noticeDays: 30, route: `/papeles/${v.id}` });

    for (const o of data.obligations.filter((x) => x.vehicleId === v.id && x.dueDate)) {
      const notice = o.kind === 'impuesto' ? 15 : 14;
      vItems.push({ id: `obl-${o.id}`, vehicleId: v.id, kind: o.kind === 'impuesto' ? 'impuesto' : o.kind === 'v16' ? 'v16' : 'otro', title: o.name, date: o.dueDate!, state: stateFromDays(daysBetween(today, o.dueDate!), notice), noticeDays: notice, route: `/papeles/${v.id}` });
    }

    for (const f of data.files.filter((x) => x.ownerType === 'vehicle' && x.ownerId === v.id && x.expiry)) {
      vItems.push({ id: `doc-${f.id}`, vehicleId: v.id, kind: 'documento', title: `Caduca: ${f.title ?? 'documento'}`, date: f.expiry!, state: stateFromDays(daysBetween(today, f.expiry!), 30), noticeDays: 30, route: `/documentos/${v.id}` });
    }

    vItems.sort((a, b) => (a.date < b.date ? -1 : 1));
    agenda.push(...vItems);
    const states = tasks.map((t) => t.status.state);
    const extra = vItems.filter((i) => i.kind !== 'tarea').map((i) => (i.state === 'al-dia' ? ('al-dia' as const) : i.state));
    vehicles.push({
      vehicle: v,
      km,
      tasks,
      itv,
      insurance: ins,
      label: (v.labelOverride as EnvLabel | null) ?? estimateLabel(v),
      light: light([...states, ...extra]),
      next: vItems.filter((i) => i.state !== 'al-dia').concat(vItems.filter((i) => i.state === 'al-dia')).slice(0, 3),
      counts: { vencidas: states.filter((x) => x === 'vencida').length, pronto: states.filter((x) => x === 'pronto').length, sinDatos: states.filter((x) => x === 'sin-datos').length },
    });
  }

  for (const d of data.drivers.filter((x) => x.expiry)) {
    agenda.push({ id: `carne-${d.id}`, vehicleId: null, kind: 'carne', title: `Carné de ${d.name}`, date: d.expiry!, state: stateFromDays(daysBetween(today, d.expiry!), LICENSE_NOTICE_DAYS), noticeDays: LICENSE_NOTICE_DAYS, route: '/conductores' });
  }

  agenda.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { vehicles, agenda };
}

/** Lo que pide atención: vencido, pronto, o en los próximos `days` días */
export function upcoming(agenda: AgendaItem[], today: string, days = 30): AgendaItem[] {
  const limit = addDays(today, days);
  return agenda.filter((a) => a.state !== 'al-dia' || a.date <= limit);
}
