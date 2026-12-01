import { consumption } from '@/lib/rules/fuel';
import { checkReading, dailyRate, dateForKm, kmNow, odometerCandidates } from '@/lib/rules/odometer';
import { dueText, light, taskStatus } from '@/lib/rules/status';

const readings = [
  { date: '2026-10-01', km: 20000 },
  { date: '2026-11-01', km: 21550 },
];

describe('kilómetros', () => {
  test('ritmo y estimación de hoy', () => {
    expect(dailyRate(readings, '2026-11-11')).toBeCloseTo(50, 5);
    const now = kmNow(readings, '2026-11-11');
    expect(now.real?.km).toBe(21550);
    expect(now.estimated).toBe(22050);
    expect(now.age).toBe(10);
  });

  test('sin ritmo, la estimación es la última lectura', () => {
    expect(kmNow([{ date: '2026-11-01', km: 100 }], '2026-12-01').estimated).toBe(100);
    expect(kmNow([], '2026-12-01').estimated).toBeNull();
    // Lecturas demasiado juntas no dan ritmo
    expect(dailyRate([{ date: '2026-11-01', km: 100 }, { date: '2026-11-03', km: 300 }], '2026-11-05')).toBeNull();
  });

  test('comprobar lecturas', () => {
    expect(checkReading(readings, '2026-11-20', 21000)).toMatchObject({ ok: false });
    expect(checkReading(readings, '2026-10-15', 22000)).toMatchObject({ ok: false });
    expect(checkReading(readings, '2026-11-20', 22000)).toEqual({ ok: true });
    expect(checkReading(readings, '2026-11-02', 30000)).toMatchObject({ ok: true, warning: expect.any(String) });
  });

  test('fecha prevista para unos km', () => {
    const now = kmNow(readings, '2026-11-11');
    expect(dateForKm(now, 22550, '2026-11-11')).toBe('2026-11-21');
    expect(dateForKm(now, 1000, '2026-11-11')).toBe('2026-11-11');
  });

  test('candidatos del cuentakilómetros leídos en una foto', () => {
    const lines = ['TRIP A 123.4', 'ODO 23.618 km', '12:45', '21°C'];
    expect(odometerCandidates(lines, 23500, 23000)[0]).toBe(23618);
    expect(odometerCandidates(['045 678'], 45000, null)[0]).toBe(45678);
    expect(odometerCandidates([], null, null)).toEqual([]);
  });
});

describe('estado de las tareas', () => {
  const km = kmNow(readings, '2026-11-11'); // 22.050 estimados

  test('al día, pronto y vencida por km o por fecha', () => {
    expect(taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: '2026-06-01', lastKm: 15000, active: true }, km, '2026-11-11').state).toBe('al-dia');
    expect(taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: '2026-06-01', lastKm: 8000, active: true }, km, '2026-11-11').state).toBe('pronto');
    expect(taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: '2026-06-01', lastKm: 5000, active: true }, km, '2026-11-11').state).toBe('vencida');
    expect(taskStatus({ intervalKm: null, intervalMonths: 24, lastDate: '2024-11-01', lastKm: null, active: true }, km, '2026-11-11').state).toBe('vencida');
    expect(taskStatus({ intervalKm: null, intervalMonths: 24, lastDate: '2024-11-25', lastKm: null, active: true }, km, '2026-11-11').state).toBe('pronto');
  });

  test('sin datos y con la fecha de compra como punto de partida', () => {
    expect(taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: null, lastKm: null, active: true }, km, '2026-11-11').state).toBe('sin-datos');
    const s = taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: null, lastKm: null, active: true }, km, '2026-11-11', { date: '2026-10-01', km: 20000 });
    expect(s.state).toBe('al-dia');
    expect(s.dueKm).toBe(35000);
  });

  test('textos y semáforo', () => {
    const s = taskStatus({ intervalKm: 15000, intervalMonths: 12, lastDate: '2026-06-01', lastKm: 5000, active: true }, km, '2026-11-11');
    expect(dueText(s, '2026-11-11')).toMatch(/^Te has pasado 2\.050 km/);
    expect(light(['al-dia', 'pronto'])).toBe('ambar');
    expect(light(['al-dia', 'vencida'])).toBe('rojo');
    expect(light(['sin-datos'])).toBe('gris');
    expect(light(['al-dia'])).toBe('verde');
  });

  test('intervalo de medio mes (presión de la moto)', () => {
    const s = taskStatus({ intervalKm: null, intervalMonths: 0.5, lastDate: '2026-11-01', lastKm: null, active: true }, km, '2026-11-11');
    expect(s.dueDate).toBe('2026-11-16');
  });
});

describe('consumo (depósito lleno)', () => {
  test('entre dos llenos, con un repostaje parcial en medio', () => {
    const c = consumption([
      { date: '2026-10-01', km: 10000, quantity: 40, totalCents: 6000, full: true },
      { date: '2026-10-10', km: 10300, quantity: 10, totalCents: 1500, full: false },
      { date: '2026-10-20', km: 10800, quantity: 30, totalCents: 4500, full: true },
    ]);
    expect(c.average).toBeCloseTo(5, 5);
    expect(c.segments).toHaveLength(1);
    expect(c.costPerKm).toBeCloseTo(7.5, 5);
  });
  test('sin dos llenos no hay consumo', () => {
    expect(consumption([{ date: '2026-10-01', km: 10000, quantity: 40, totalCents: 6000, full: true }]).average).toBeNull();
  });
});
