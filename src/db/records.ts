/**
 * Registros de cada vehículo: km, mantenimientos, gastos, repostajes, ITV, seguro y otras fechas.
 * Los mantenimientos y repostajes con km apuntan también una lectura del cuentakilómetros, con un id
 * derivado ("svc-<id>", "fuel-<id>") para poder quitarla si se borran.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '@/lib/id';
import type { Driver, Expense, ExpenseCategory, FuelFill, Insurance, ItvRecord, ItvResult, Obligation, OdometerReading, Service, Workshop } from '@/lib/types';

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? null : String(v));
const n = (v: unknown) => (v == null ? null : Number(v));

// --- Cuentakilómetros ---

export async function listReadings(db: SQLiteDatabase, vehicleId: string): Promise<OdometerReading[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM odometer WHERE vehicle_id = ? ORDER BY date DESC, km DESC', [vehicleId]);
  return rows.map((r) => ({ id: String(r.id), vehicleId: String(r.vehicle_id), date: String(r.date), km: Number(r.km), source: r.source as OdometerReading['source'] }));
}

export async function listAllReadings(db: SQLiteDatabase): Promise<OdometerReading[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM odometer ORDER BY date DESC, km DESC');
  return rows.map((r) => ({ id: String(r.id), vehicleId: String(r.vehicle_id), date: String(r.date), km: Number(r.km), source: r.source as OdometerReading['source'] }));
}

export async function addReading(db: SQLiteDatabase, vehicleId: string, date: string, km: number, source: OdometerReading['source'] = 'manual', id = newId()) {
  await db.runAsync('INSERT OR REPLACE INTO odometer (id, vehicle_id, date, km, source) VALUES (?, ?, ?, ?, ?)', [id, vehicleId, date, km, source]);
}

export const deleteReading = (db: SQLiteDatabase, id: string) => db.runAsync('DELETE FROM odometer WHERE id = ?', [id]);

// --- Talleres ---

export async function listWorkshops(db: SQLiteDatabase): Promise<Workshop[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM workshops ORDER BY name COLLATE NOCASE');
  return rows.map((r) => ({ id: String(r.id), name: String(r.name), phone: s(r.phone), address: s(r.address), notes: s(r.notes) }));
}

export async function saveWorkshop(db: SQLiteDatabase, w: Omit<Workshop, 'id'> & { id?: string }): Promise<string> {
  const id = w.id ?? newId();
  await db.runAsync('INSERT INTO workshops (id, name, phone, address, notes) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone = excluded.phone, address = excluded.address, notes = excluded.notes', [
    id,
    w.name,
    w.phone,
    w.address,
    w.notes,
  ]);
  return id;
}

export const deleteWorkshop = (db: SQLiteDatabase, id: string) => db.runAsync('DELETE FROM workshops WHERE id = ?', [id]);

// --- Mantenimientos ---

export type ServiceInput = Omit<Service, 'id' | 'taskNames'>;

function rowToService(r: Row): Service {
  const ids = s(r.task_ids);
  const names = s(r.task_names);
  return {
    id: String(r.id),
    vehicleId: String(r.vehicle_id),
    date: String(r.date),
    km: n(r.km),
    workshopId: s(r.workshop_id),
    partsCents: n(r.parts_cents),
    laborCents: n(r.labor_cents),
    totalCents: n(r.total_cents),
    diy: Number(r.diy) === 1,
    notes: s(r.notes),
    taskIds: ids ? ids.split('|') : [],
    taskNames: names ? names.split('|') : [],
  };
}

const SERVICE_SELECT = `
  SELECT s.*,
    (SELECT GROUP_CONCAT(t.id, '|') FROM service_tasks st JOIN tasks t ON t.id = st.task_id WHERE st.service_id = s.id) AS task_ids,
    (SELECT GROUP_CONCAT(t.name, '|') FROM service_tasks st JOIN tasks t ON t.id = st.task_id WHERE st.service_id = s.id) AS task_names
  FROM services s`;

export async function listServices(db: SQLiteDatabase, vehicleId?: string): Promise<Service[]> {
  const rows = await db.getAllAsync<Row>(`${SERVICE_SELECT} ${vehicleId ? 'WHERE s.vehicle_id = ?' : ''} ORDER BY s.date DESC, COALESCE(s.km, 0) DESC`, vehicleId ? [vehicleId] : []);
  return rows.map(rowToService);
}

export async function getService(db: SQLiteDatabase, id: string): Promise<Service | null> {
  const r = await db.getFirstAsync<Row>(`${SERVICE_SELECT} WHERE s.id = ?`, [id]);
  return r ? rowToService(r) : null;
}

export async function saveService(db: SQLiteDatabase, input: ServiceInput & { id?: string }): Promise<string> {
  const id = input.id ?? newId();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO services (id, vehicle_id, date, km, workshop_id, parts_cents, labor_cents, total_cents, diy, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET date = excluded.date, km = excluded.km, workshop_id = excluded.workshop_id, parts_cents = excluded.parts_cents, labor_cents = excluded.labor_cents, total_cents = excluded.total_cents, diy = excluded.diy, notes = excluded.notes`,
      [id, input.vehicleId, input.date, input.km, input.workshopId, input.partsCents, input.laborCents, input.totalCents, input.diy ? 1 : 0, input.notes],
    );
    await db.runAsync('DELETE FROM service_tasks WHERE service_id = ?', [id]);
    for (const t of input.taskIds) await db.runAsync('INSERT OR IGNORE INTO service_tasks (service_id, task_id) VALUES (?, ?)', [id, t]);
    if (input.km != null) await addReading(db, input.vehicleId, input.date, input.km, 'mantenimiento', `svc-${id}`);
    else await deleteReading(db, `svc-${id}`);
  });
  return id;
}

export async function deleteService(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM odometer WHERE id = ?', [`svc-${id}`]);
  await db.runAsync("DELETE FROM files WHERE owner_type = 'service' AND owner_id = ?", [id]);
  await db.runAsync('DELETE FROM services WHERE id = ?', [id]);
}

/** Mantenimientos en que se hizo una tarea */
export async function servicesForTask(db: SQLiteDatabase, taskId: string): Promise<Service[]> {
  const rows = await db.getAllAsync<Row>(`${SERVICE_SELECT} WHERE s.id IN (SELECT service_id FROM service_tasks WHERE task_id = ?) ORDER BY s.date DESC`, [taskId]);
  return rows.map(rowToService);
}

// --- Gastos ---

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: string }[] = [
  { value: 'reparacion', label: 'Reparación', icon: 'construct-outline' },
  { value: 'mantenimiento', label: 'Mantenimiento', icon: 'build-outline' },
  { value: 'neumaticos', label: 'Neumáticos', icon: 'ellipse-outline' },
  { value: 'seguro', label: 'Seguro', icon: 'shield-checkmark-outline' },
  { value: 'impuesto', label: 'Impuesto', icon: 'business-outline' },
  { value: 'itv', label: 'ITV', icon: 'clipboard-outline' },
  { value: 'combustible', label: 'Combustible', icon: 'water-outline' },
  { value: 'aparcamiento', label: 'Aparcamiento y peajes', icon: 'car-outline' },
  { value: 'lavado', label: 'Lavado', icon: 'sparkles-outline' },
  { value: 'accesorios', label: 'Accesorios', icon: 'bag-handle-outline' },
  { value: 'multas', label: 'Multas', icon: 'alert-circle-outline' },
  { value: 'otros', label: 'Otros', icon: 'ellipsis-horizontal-circle-outline' },
];

export const categoryLabel = (c: string) => EXPENSE_CATEGORIES.find((x) => x.value === c)?.label ?? 'Otros';

export async function listExpenses(db: SQLiteDatabase, vehicleId?: string): Promise<Expense[]> {
  const rows = await db.getAllAsync<Row>(`SELECT * FROM expenses ${vehicleId ? 'WHERE vehicle_id = ?' : ''} ORDER BY date DESC`, vehicleId ? [vehicleId] : []);
  return rows.map((r) => ({ id: String(r.id), vehicleId: String(r.vehicle_id), date: String(r.date), category: r.category as ExpenseCategory, amountCents: Number(r.amount_cents), km: n(r.km), serviceId: s(r.service_id), notes: s(r.notes) }));
}

export async function saveExpense(db: SQLiteDatabase, e: Omit<Expense, 'id'> & { id?: string }): Promise<string> {
  const id = e.id ?? newId();
  await db.runAsync(
    `INSERT INTO expenses (id, vehicle_id, date, category, amount_cents, km, service_id, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET date = excluded.date, category = excluded.category, amount_cents = excluded.amount_cents, km = excluded.km, notes = excluded.notes`,
    [id, e.vehicleId, e.date, e.category, e.amountCents, e.km, e.serviceId, e.notes],
  );
  return id;
}

export async function deleteExpense(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM files WHERE owner_type = 'expense' AND owner_id = ?", [id]);
  await db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
}

// --- Repostajes ---

export async function listFuel(db: SQLiteDatabase, vehicleId?: string): Promise<FuelFill[]> {
  const rows = await db.getAllAsync<Row>(`SELECT * FROM fuel ${vehicleId ? 'WHERE vehicle_id = ?' : ''} ORDER BY date DESC, km DESC`, vehicleId ? [vehicleId] : []);
  return rows.map((r) => ({ id: String(r.id), vehicleId: String(r.vehicle_id), date: String(r.date), km: Number(r.km), quantity: Number(r.quantity), totalCents: n(r.total_cents), full: Number(r.full) === 1, notes: s(r.notes) }));
}

export async function saveFuel(db: SQLiteDatabase, f: Omit<FuelFill, 'id'> & { id?: string }): Promise<string> {
  const id = f.id ?? newId();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO fuel (id, vehicle_id, date, km, quantity, total_cents, full, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET date = excluded.date, km = excluded.km, quantity = excluded.quantity, total_cents = excluded.total_cents, full = excluded.full, notes = excluded.notes`,
      [id, f.vehicleId, f.date, f.km, f.quantity, f.totalCents, f.full ? 1 : 0, f.notes],
    );
    await addReading(db, f.vehicleId, f.date, f.km, 'repostaje', `fuel-${id}`);
  });
  return id;
}

export async function deleteFuel(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM odometer WHERE id = ?', [`fuel-${id}`]);
  await db.runAsync('DELETE FROM fuel WHERE id = ?', [id]);
}

// --- ITV ---

export async function listItv(db: SQLiteDatabase, vehicleId?: string): Promise<ItvRecord[]> {
  const rows = await db.getAllAsync<Row>(`SELECT * FROM itv ${vehicleId ? 'WHERE vehicle_id = ?' : ''} ORDER BY date DESC`, vehicleId ? [vehicleId] : []);
  return rows.map((r) => ({ id: String(r.id), vehicleId: String(r.vehicle_id), date: String(r.date), result: r.result as ItvResult, station: s(r.station), defects: s(r.defects), costCents: n(r.cost_cents), nextDue: s(r.next_due) }));
}

export async function saveItv(db: SQLiteDatabase, r: Omit<ItvRecord, 'id'> & { id?: string }): Promise<string> {
  const id = r.id ?? newId();
  await db.runAsync(
    `INSERT INTO itv (id, vehicle_id, date, result, station, defects, cost_cents, next_due) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET date = excluded.date, result = excluded.result, station = excluded.station, defects = excluded.defects, cost_cents = excluded.cost_cents, next_due = excluded.next_due`,
    [id, r.vehicleId, r.date, r.result, r.station, r.defects, r.costCents, r.nextDue],
  );
  // La fecha escrita a mano de la próxima ITV deja de mandar: ahora manda este registro
  await db.runAsync('UPDATE vehicles SET itv_next_override = NULL WHERE id = ?', [r.vehicleId]);
  return id;
}

export async function deleteItv(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM files WHERE owner_type = 'itv' AND owner_id = ?", [id]);
  await db.runAsync('DELETE FROM itv WHERE id = ?', [id]);
}

// --- Seguro ---

export async function getInsurance(db: SQLiteDatabase, vehicleId: string): Promise<Insurance | null> {
  const r = await db.getFirstAsync<Row>('SELECT * FROM insurance WHERE vehicle_id = ?', [vehicleId]);
  if (!r) return null;
  return { vehicleId, company: s(r.company), policy: s(r.policy), expiry: s(r.expiry), amountCents: n(r.amount_cents), assistancePhone: s(r.assistance_phone), coverage: s(r.coverage) };
}

export async function listInsurance(db: SQLiteDatabase): Promise<Insurance[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM insurance');
  return rows.map((r) => ({ vehicleId: String(r.vehicle_id), company: s(r.company), policy: s(r.policy), expiry: s(r.expiry), amountCents: n(r.amount_cents), assistancePhone: s(r.assistance_phone), coverage: s(r.coverage) }));
}

export async function saveInsurance(db: SQLiteDatabase, i: Insurance) {
  await db.runAsync(
    `INSERT INTO insurance (vehicle_id, company, policy, expiry, amount_cents, assistance_phone, coverage) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(vehicle_id) DO UPDATE SET company = excluded.company, policy = excluded.policy, expiry = excluded.expiry, amount_cents = excluded.amount_cents, assistance_phone = excluded.assistance_phone, coverage = excluded.coverage`,
    [i.vehicleId, i.company, i.policy, i.expiry, i.amountCents, i.assistancePhone, i.coverage],
  );
}

// --- Otras fechas (impuesto, V16…) ---

export async function listObligations(db: SQLiteDatabase, vehicleId?: string): Promise<Obligation[]> {
  const rows = await db.getAllAsync<Row>(`SELECT * FROM obligations ${vehicleId ? 'WHERE vehicle_id = ?' : ''} ORDER BY due_date`, vehicleId ? [vehicleId] : []);
  return rows.map((r) => ({ id: String(r.id), vehicleId: s(r.vehicle_id), kind: r.kind as Obligation['kind'], name: String(r.name), dueDate: s(r.due_date), periodMonths: n(r.period_months), amountCents: n(r.amount_cents) }));
}

export async function saveObligation(db: SQLiteDatabase, o: Omit<Obligation, 'id'> & { id?: string }): Promise<string> {
  const id = o.id ?? newId();
  await db.runAsync(
    `INSERT INTO obligations (id, vehicle_id, kind, name, due_date, period_months, amount_cents) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, name = excluded.name, due_date = excluded.due_date, period_months = excluded.period_months, amount_cents = excluded.amount_cents`,
    [id, o.vehicleId, o.kind, o.name, o.dueDate, o.periodMonths, o.amountCents],
  );
  return id;
}

export const deleteObligation = (db: SQLiteDatabase, id: string) => db.runAsync('DELETE FROM obligations WHERE id = ?', [id]);

// --- Conductores y carnés ---

export async function listDrivers(db: SQLiteDatabase): Promise<Driver[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM drivers ORDER BY name COLLATE NOCASE');
  return rows.map((r) => ({ id: String(r.id), name: String(r.name), licenses: String(r.licenses), expiry: s(r.expiry), notes: s(r.notes) }));
}

export async function saveDriver(db: SQLiteDatabase, d: Omit<Driver, 'id'> & { id?: string }): Promise<string> {
  const id = d.id ?? newId();
  await db.runAsync('INSERT INTO drivers (id, name, licenses, expiry, notes) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, licenses = excluded.licenses, expiry = excluded.expiry, notes = excluded.notes', [
    id,
    d.name,
    d.licenses,
    d.expiry,
    d.notes,
  ]);
  return id;
}

export const deleteDriver = (db: SQLiteDatabase, id: string) => db.runAsync('DELETE FROM drivers WHERE id = ?', [id]);
