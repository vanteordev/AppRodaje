/**
 * Vehículos y su plan de mantenimiento (tareas).
 *
 * La "última vez" de una tarea es la más reciente entre la que escribió el usuario a mano
 * (tasks.last_date / last_km) y el último mantenimiento registrado que la incluye (service_tasks).
 * Así, borrar un mantenimiento devuelve la tarea a su estado anterior sin perder lo escrito a mano.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, nowIso } from '@/lib/id';
import { planFor } from '@/lib/rules/plan';
import type { Task, Vehicle } from '@/lib/types';

type Row = Record<string, unknown>;

const s = (v: unknown) => (v == null ? null : String(v));
const n = (v: unknown) => (v == null ? null : Number(v));
const b = (v: unknown) => Number(v) === 1;

export function rowToVehicle(r: Row): Vehicle {
  return {
    id: String(r.id),
    type: r.type as Vehicle['type'],
    itvCategory: r.itv_category as Vehicle['itvCategory'],
    name: String(r.name),
    color: s(r.color),
    photo: s(r.photo),
    plate: s(r.plate),
    brand: s(r.brand),
    model: s(r.model),
    version: s(r.version),
    vin: s(r.vin),
    firstRegistration: s(r.first_registration),
    fuel: r.fuel as Vehicle['fuel'],
    cc: n(r.cc),
    powerKw: n(r.power_kw),
    automatic: b(r.automatic),
    timing: (r.timing as Vehicle['timing']) ?? 'nose',
    finalDrive: (r.final_drive as Vehicle['finalDrive']) ?? null,
    twoStroke: b(r.two_stroke),
    cvt: b(r.cvt),
    severeUse: b(r.severe_use),
    specialUse: (r.special_use as Vehicle['specialUse']) ?? 'ninguno',
    historic: b(r.historic),
    purchaseDate: s(r.purchase_date),
    purchaseKm: n(r.purchase_km),
    tyreFront: s(r.tyre_front),
    tyreRear: s(r.tyre_rear),
    pressureFront: s(r.pressure_front),
    pressureRear: s(r.pressure_rear),
    evRangeKm: n(r.ev_range_km),
    labelOverride: s(r.label_override),
    itvNextOverride: s(r.itv_next_override),
    archived: b(r.archived),
    sort: Number(r.sort ?? 0),
    notes: s(r.notes),
    createdAt: String(r.created_at),
  };
}

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt' | 'archived' | 'sort'>;

const COLS: [keyof VehicleInput, string][] = [
  ['type', 'type'], ['itvCategory', 'itv_category'], ['name', 'name'], ['color', 'color'], ['photo', 'photo'], ['plate', 'plate'], ['brand', 'brand'], ['model', 'model'], ['version', 'version'], ['vin', 'vin'],
  ['firstRegistration', 'first_registration'], ['fuel', 'fuel'], ['cc', 'cc'], ['powerKw', 'power_kw'], ['automatic', 'automatic'], ['timing', 'timing'], ['finalDrive', 'final_drive'], ['twoStroke', 'two_stroke'], ['cvt', 'cvt'],
  ['severeUse', 'severe_use'], ['specialUse', 'special_use'], ['historic', 'historic'], ['purchaseDate', 'purchase_date'], ['purchaseKm', 'purchase_km'], ['tyreFront', 'tyre_front'], ['tyreRear', 'tyre_rear'],
  ['pressureFront', 'pressure_front'], ['pressureRear', 'pressure_rear'], ['evRangeKm', 'ev_range_km'], ['labelOverride', 'label_override'], ['itvNextOverride', 'itv_next_override'], ['notes', 'notes'],
];

const toSql = (v: unknown) => (typeof v === 'boolean' ? (v ? 1 : 0) : v === undefined ? null : (v as string | number | null));

export async function listVehicles(db: SQLiteDatabase, includeArchived = false): Promise<Vehicle[]> {
  const rows = await db.getAllAsync<Row>(`SELECT * FROM vehicles ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY archived, sort, created_at`);
  return rows.map(rowToVehicle);
}

export async function getVehicle(db: SQLiteDatabase, id: string): Promise<Vehicle | null> {
  const r = await db.getFirstAsync<Row>('SELECT * FROM vehicles WHERE id = ?', [id]);
  return r ? rowToVehicle(r) : null;
}

export async function countVehicles(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM vehicles WHERE archived = 0');
  return Number(r?.n ?? 0);
}

/**
 * Crea el vehículo, su plan de mantenimiento y la primera lectura de km.
 * `lastFullService`: si se le hizo una revisión completa, todas las tareas parten de esa fecha y km.
 */
export async function createVehicle(db: SQLiteDatabase, input: VehicleInput, opts: { km?: number | null; today: string; lastFullService?: { date: string; km: number | null } | null }): Promise<string> {
  const id = newId();
  const sort = Number((await db.getFirstAsync<{ m: number | null }>('SELECT MAX(sort) AS m FROM vehicles'))?.m ?? -1) + 1;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO vehicles (id, ${COLS.map((c) => c[1]).join(', ')}, archived, sort, created_at) VALUES (?, ${COLS.map(() => '?').join(', ')}, 0, ?, ?)`,
      [id, ...COLS.map(([k]) => toSql(input[k])), sort, nowIso()],
    );
    await syncPlan(db, id, input, opts.lastFullService ?? null);
    if (opts.km != null) await db.runAsync('INSERT INTO odometer (id, vehicle_id, date, km, source) VALUES (?, ?, ?, ?, ?)', [newId(), id, opts.today, opts.km, 'alta']);
  });
  return id;
}

export async function updateVehicle(db: SQLiteDatabase, id: string, input: VehicleInput) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(`UPDATE vehicles SET ${COLS.map((c) => `${c[1]} = ?`).join(', ')} WHERE id = ?`, [...COLS.map(([k]) => toSql(input[k])), id]);
    await syncPlan(db, id, input, null);
  });
}

export async function setVehicleField(db: SQLiteDatabase, id: string, column: 'itv_next_override' | 'label_override' | 'photo' | 'archived' | 'sort', value: string | number | null) {
  await db.runAsync(`UPDATE vehicles SET ${column} = ? WHERE id = ?`, [value, id]);
}

export async function deleteVehicle(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM files WHERE owner_type = 'vehicle' AND owner_id = ?", [id]);
  await db.runAsync('DELETE FROM vehicles WHERE id = ?', [id]);
}

/**
 * Pone el plan al día con los datos del vehículo:
 * - añade las tareas de la plantilla que falten;
 * - desactiva las de plantilla que ya no aplican (salvo que el usuario las haya tocado);
 * - actualiza nombre e intervalos de las de plantilla que el usuario no ha cambiado.
 */
export async function syncPlan(db: SQLiteDatabase, vehicleId: string, v: Parameters<typeof planFor>[0], lastFull: { date: string; km: number | null } | null) {
  const templates = planFor(v);
  const existing = await db.getAllAsync<Row>('SELECT * FROM tasks WHERE vehicle_id = ?', [vehicleId]);
  const byKey = new Map(existing.map((r) => [String(r.key), r]));
  for (const t of templates) {
    const row = byKey.get(t.key);
    if (!row) {
      await db.runAsync('INSERT INTO tasks (id, vehicle_id, key, name, kind, interval_km, interval_months, active, custom, last_date, last_km) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)', [
        newId(),
        vehicleId,
        t.key,
        t.name,
        t.kind,
        t.km,
        t.months,
        t.off ? 0 : 1,
        lastFull?.date ?? null,
        lastFull?.km ?? null,
      ]);
    } else if (!b(row.custom)) {
      await db.runAsync('UPDATE tasks SET name = ?, kind = ?, interval_km = ?, interval_months = ?, active = 1 WHERE id = ?', [t.name, t.kind, t.km, t.months, String(row.id)]);
    }
  }
  const keys = new Set(templates.map((t) => t.key));
  for (const r of existing) {
    if (!keys.has(String(r.key)) && !b(r.custom) && !String(r.key).startsWith('propia-')) await db.runAsync('UPDATE tasks SET active = 0 WHERE id = ?', [String(r.id)]);
  }
}

// --- Tareas ---

function rowToTask(r: Row): Task {
  const manualDate = s(r.last_date);
  const manualKm = n(r.last_km);
  const svcDate = s(r.svc_date);
  const svcKm = n(r.svc_km);
  // La más reciente entre lo escrito a mano y el último mantenimiento
  const useSvc = svcDate != null && (manualDate == null || svcDate >= manualDate);
  return {
    id: String(r.id),
    vehicleId: String(r.vehicle_id),
    key: String(r.key),
    name: String(r.name),
    kind: r.kind as Task['kind'],
    intervalKm: n(r.interval_km),
    intervalMonths: n(r.interval_months),
    active: b(r.active),
    custom: b(r.custom),
    lastDate: useSvc ? svcDate : manualDate,
    lastKm: useSvc ? svcKm : manualKm,
    notes: s(r.notes),
  };
}

const TASK_SELECT = `
  SELECT t.*,
    (SELECT s.date FROM services s JOIN service_tasks st ON st.service_id = s.id WHERE st.task_id = t.id ORDER BY s.date DESC, COALESCE(s.km, 0) DESC LIMIT 1) AS svc_date,
    (SELECT s.km FROM services s JOIN service_tasks st ON st.service_id = s.id WHERE st.task_id = t.id ORDER BY s.date DESC, COALESCE(s.km, 0) DESC LIMIT 1) AS svc_km
  FROM tasks t`;

export async function listTasks(db: SQLiteDatabase, vehicleId: string, onlyActive = false): Promise<Task[]> {
  const rows = await db.getAllAsync<Row>(`${TASK_SELECT} WHERE t.vehicle_id = ? ${onlyActive ? 'AND t.active = 1' : ''} ORDER BY t.rowid`, [vehicleId]);
  return rows.map(rowToTask);
}

export async function listAllActiveTasks(db: SQLiteDatabase): Promise<Task[]> {
  const rows = await db.getAllAsync<Row>(`${TASK_SELECT} JOIN vehicles v ON v.id = t.vehicle_id WHERE t.active = 1 AND v.archived = 0 ORDER BY t.rowid`);
  return rows.map(rowToTask);
}

export async function getTask(db: SQLiteDatabase, id: string): Promise<Task | null> {
  const r = await db.getFirstAsync<Row>(`${TASK_SELECT} WHERE t.id = ?`, [id]);
  return r ? rowToTask(r) : null;
}

/** Cambia el intervalo (pasa a ser "según mi manual": ya no lo toca la plantilla) */
export async function updateTaskInterval(db: SQLiteDatabase, id: string, km: number | null, months: number | null) {
  await db.runAsync('UPDATE tasks SET interval_km = ?, interval_months = ?, custom = 1 WHERE id = ?', [km, months, id]);
}

export async function setTaskActive(db: SQLiteDatabase, id: string, active: boolean) {
  await db.runAsync('UPDATE tasks SET active = ?, custom = 1 WHERE id = ?', [active ? 1 : 0, id]);
}

/** "La última vez fue…" escrito a mano */
export async function setTaskLast(db: SQLiteDatabase, id: string, date: string | null, km: number | null) {
  await db.runAsync('UPDATE tasks SET last_date = ?, last_km = ? WHERE id = ?', [date, km, id]);
}

export async function setTaskNotes(db: SQLiteDatabase, id: string, notes: string | null) {
  await db.runAsync('UPDATE tasks SET notes = ? WHERE id = ?', [notes, id]);
}

/** Marca todas las tareas activas como hechas en una fecha y km (revisión completa) */
export async function setAllTasksLast(db: SQLiteDatabase, vehicleId: string, date: string, km: number | null) {
  await db.runAsync('UPDATE tasks SET last_date = ?, last_km = ? WHERE vehicle_id = ? AND active = 1', [date, km, vehicleId]);
}

export async function addCustomTask(db: SQLiteDatabase, vehicleId: string, name: string, kind: Task['kind'], km: number | null, months: number | null): Promise<string> {
  const id = newId();
  await db.runAsync('INSERT INTO tasks (id, vehicle_id, key, name, kind, interval_km, interval_months, active, custom) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)', [id, vehicleId, `propia-${id}`, name, kind, km, months]);
  return id;
}

export async function deleteTask(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM tasks WHERE id = ?', [id]);
}

/** Vuelve al intervalo de la plantilla */
export async function resetTask(db: SQLiteDatabase, task: Task, v: Parameters<typeof planFor>[0]) {
  const t = planFor(v).find((x) => x.key === task.key);
  if (!t) return;
  await db.runAsync('UPDATE tasks SET interval_km = ?, interval_months = ?, custom = 0, active = 1 WHERE id = ?', [t.km, t.months, task.id]);
}
