import { buildOverview } from '@/lib/overview';
import { loadOverviewData } from '@/db/overview';
import { addReading, deleteService, listReadings, saveFuel, saveItv, saveService } from '@/db/records';
import { createVehicle, getTask, listTasks, setTaskLast, updateVehicle } from '@/db/vehicles';
import { exportTables, importTables } from '@/lib/backup/files';
import { buildBackup, parseBackup, backupDue } from '@/lib/backup/format';
import { DATABASE_VERSION } from '@/db/database';
import { createTestDb, type TestDb } from '../test-utils/sqlite';
import { vehicleInput } from '../test-utils/fixtures';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});

describe('vehículos y plan', () => {
  test('al crear un vehículo se generan sus tareas y la primera lectura', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 40000, today: '2026-12-01' });
    const tasks = await listTasks(db, id);
    expect(tasks.map((t) => t.key)).toEqual(expect.arrayContaining(['aceite', 'distribucion', 'liquido-frenos']));
    expect(await listReadings(db, id)).toMatchObject([{ km: 40000, date: '2026-12-01', source: 'alta' }]);
  });

  test('revisión completa: todas las tareas parten de esa fecha', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 40000, today: '2026-12-01', lastFullService: { date: '2026-06-01', km: 35000 } });
    const tasks = await listTasks(db, id);
    expect(tasks.every((t) => t.lastDate === '2026-06-01' && t.lastKm === 35000)).toBe(true);
  });

  test('cambiar a eléctrico desactiva el aceite y respeta lo que cambió el usuario', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-12-01' });
    await updateVehicle(db, id, vehicleInput({ fuel: 'electrico' }));
    const tasks = await listTasks(db, id);
    expect(tasks.find((t) => t.key === 'aceite')?.active).toBe(false);
    expect(tasks.find((t) => t.key === 'revision-general')?.active).toBe(true);
  });

  test('un mantenimiento pone al día sus tareas y al borrarlo vuelven a como estaban', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 40000, today: '2026-12-01' });
    const oil = (await listTasks(db, id)).find((t) => t.key === 'aceite')!;
    await setTaskLast(db, oil.id, '2025-01-01', 30000);
    const sid = await saveService(db, { vehicleId: id, date: '2026-11-20', km: 39800, workshopId: null, partsCents: null, laborCents: null, totalCents: 12000, diy: false, notes: null, taskIds: [oil.id] });
    expect(await getTask(db, oil.id)).toMatchObject({ lastDate: '2026-11-20', lastKm: 39800 });
    expect((await listReadings(db, id)).some((r) => r.id === `svc-${sid}`)).toBe(true);
    await deleteService(db, sid);
    expect(await getTask(db, oil.id)).toMatchObject({ lastDate: '2025-01-01', lastKm: 30000 });
    expect((await listReadings(db, id)).some((r) => r.id === `svc-${sid}`)).toBe(false);
  });

  test('resumen: estado de las tareas, ITV y agenda', async () => {
    const id = await createVehicle(db, vehicleInput({ firstRegistration: '2018-03-15' }), { km: 40000, today: '2026-10-01' });
    await addReading(db, id, '2026-11-01', 41500);
    const oil = (await listTasks(db, id)).find((t) => t.key === 'aceite')!;
    await setTaskLast(db, oil.id, '2025-12-01', 27000);
    await saveItv(db, { vehicleId: id, date: '2024-03-01', result: 'favorable', station: null, defects: null, costCents: 4500, nextDue: '2026-03-15' });
    const o = buildOverview(await loadOverviewData(db), '2026-12-01');
    const v = o.vehicles[0];
    expect(v.km.estimated).toBe(42952);
    expect(v.tasks.find((t) => t.key === 'aceite')?.status.state).toBe('vencida');
    expect(v.itv.kind).toBe('vencida');
    expect(v.light).toBe('rojo');
    expect(o.agenda.find((a) => a.kind === 'itv')).toMatchObject({ date: '2026-03-15', state: 'vencida', route: `/papeles/${id}` });
  });

  test('un repostaje apunta también los km', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-11-01' });
    const fid = await saveFuel(db, { vehicleId: id, date: '2026-11-10', km: 1500, quantity: 40, totalCents: 6000, full: true, notes: null });
    expect((await listReadings(db, id)).find((r) => r.id === `fuel-${fid}`)?.km).toBe(1500);
  });
});

describe('copia de seguridad', () => {
  test('exportar e importar conserva todo', async () => {
    const id = await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-11-01' });
    await saveItv(db, { vehicleId: id, date: '2024-03-01', result: 'favorable', station: 'Palencia', defects: null, costCents: 4500, nextDue: '2026-03-15' });
    await db.runAsync("INSERT INTO settings (key, value) VALUES ('last_backup_at', 'x'), ('notifications', '{}')");
    const tables = await exportTables(db);
    expect(tables.settings?.map((r) => r.key)).toEqual(['notifications']);
    const file = buildBackup(tables, { 'files/a.jpg': 'QUJD' }, DATABASE_VERSION, new Date('2026-12-01T10:00:00Z'));
    expect(file.summary).toMatchObject({ vehicles: 1, files: 1, vehicleNames: ['El Golf'] });

    const parsed = parseBackup(JSON.stringify(file), DATABASE_VERSION);
    expect(parsed.ok).toBe(true);
    const other = await createTestDb();
    await createVehicle(other, vehicleInput({ name: 'Otro' }), { km: 5, today: '2026-11-01' });
    if (parsed.ok) await importTables(other, parsed.backup);
    expect(other.count('vehicles')).toBe(1);
    expect(other.count('tasks')).toBe(db.count('tasks'));
    expect(other.count('itv')).toBe(1);
  });

  test('archivos que no son copias o de versiones más nuevas', () => {
    expect(parseBackup('no json', 1)).toEqual({ ok: false, reason: 'corrupt' });
    expect(parseBackup('{"format":"otra"}', 1)).toEqual({ ok: false, reason: 'not-backup' });
    expect(parseBackup(JSON.stringify({ format: 'rodaje-backup', formatVersion: 1, dbVersion: 99, tables: {} }), 1)).toEqual({ ok: false, reason: 'newer' });
  });

  test('recordatorio de copia a los 15 días', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    expect(backupDue(null, null, null, now)).toBe(false);
    expect(backupDue('2026-11-10T10:00:00Z', null, null, now)).toBe(true);
    expect(backupDue('2026-11-25T10:00:00Z', null, null, now)).toBe(false);
    expect(backupDue('2026-11-10T10:00:00Z', null, '2026-12-03T00:00:00Z', now)).toBe(false);
  });
});
