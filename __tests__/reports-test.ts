import { DEFAULT_NOTIFICATIONS } from '@/db/settings';
import { legalDoc, legalToMarkdown } from '@/lib/legal/documents';
import { FAQ, searchFaq } from '@/lib/help/faq';
import { historyHtml } from '@/lib/pdf/html';
import { nextWeekday, planReminders } from '@/lib/reminders';
import { kmInYear, movementsCsv, yearReport, yearsWithData, type ReportInput } from '@/lib/reports';
import type { AgendaItem } from '@/lib/overview';
import { vehicle } from '../test-utils/fixtures';

const input: ReportInput = {
  services: [{ id: 's1', vehicleId: 'v1', date: '2026-03-10', km: 30000, workshopId: null, partsCents: null, laborCents: null, totalCents: 15000, diy: false, notes: 'Aceite <5W30>', taskIds: [], taskNames: ['Aceite y filtro'] }],
  expenses: [{ id: 'e1', vehicleId: 'v1', date: '2026-05-01', category: 'seguro', amountCents: 40000, km: null, serviceId: null, notes: 'Mutua; anual' }],
  fuel: [
    { id: 'f1', vehicleId: 'v1', date: '2026-02-01', km: 29000, quantity: 40, totalCents: 6000, full: true, notes: null },
    { id: 'f2', vehicleId: 'v1', date: '2026-02-20', km: 29800, quantity: 48, totalCents: 7200, full: true, notes: null },
  ],
  itv: [{ id: 'i1', vehicleId: 'v1', date: '2025-03-01', result: 'favorable', station: null, defects: null, costCents: 4500, nextDue: null }],
  readings: [
    { id: 'r0', vehicleId: 'v1', date: '2025-12-20', km: 28000, source: 'manual' },
    { id: 'r1', vehicleId: 'v1', date: '2026-06-01', km: 33000, source: 'manual' },
  ],
};

describe('informes', () => {
  test('gasto del año por categoría y por mes', () => {
    const r = yearReport(input, 2026);
    expect(r.totalCents).toBe(15000 + 40000 + 6000 + 7200);
    expect(r.byCategory[0]).toEqual({ category: 'seguro', cents: 40000 });
    expect(r.byMonth[1]).toBe(13200);
    expect(r.km).toBe(5000);
    expect(r.costPerKm).toBeCloseTo(68200 / 5000);
    expect(r.consumption).toBeCloseTo(6);
    expect(yearsWithData(input, 2026)).toEqual([2026, 2025]);
    expect(kmInYear(input.readings, 2024)).toBeNull();
  });

  test('CSV con punto y coma y comillas cuando hace falta', () => {
    const csv = movementsCsv(input, 'El Golf', (c) => c);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Fecha;Vehículo;Tipo;Concepto;Km;Importe (€)');
    expect(csv).toContain('"Mutua; anual"');
    expect(csv).toContain('150,00');
    expect(lines[1].startsWith('2026-05-01')).toBe(true);
  });

  test('PDF del historial: escapa el texto y no inventa datos', () => {
    const html = historyHtml({
      vehicle: vehicle(),
      km: 33000,
      itvStatus: { kind: 'vigente', due: '2027-03-15', days: 100, estimated: false, source: 'ultima', text: '' },
      itv: input.itv,
      services: input.services,
      tasks: [],
      workshopName: () => null,
    });
    expect(html).toContain('Aceite &lt;5W30&gt;');
    expect(html).toContain('33.000 km');
    expect(html).toContain('15 mar 2027');
    expect(html).not.toContain('<5W30>');
  });
});

describe('avisos programados', () => {
  const agenda: AgendaItem[] = [
    { id: 'itv-v1', vehicleId: 'v1', kind: 'itv', title: 'ITV', date: '2027-03-15', state: 'al-dia', noticeDays: 30, route: '/papeles/v1' },
    { id: 'tarea-t1', vehicleId: 'v1', kind: 'tarea', title: 'Aceite', date: '2026-12-10', state: 'pronto', noticeDays: 14, route: '/tarea/t1' },
    { id: 'tarea-t2', vehicleId: 'v1', kind: 'tarea', title: 'Frenos', date: '2026-11-01', state: 'vencida', noticeDays: 14, route: '/tarea/t2' },
  ];

  test('aviso previo y el día; nada en el pasado', () => {
    const plan = planReminders(agenda, [vehicle()], { ...DEFAULT_NOTIFICATIONS, km: false }, '2026-12-01', null);
    expect(plan.map((p) => p.id)).toEqual(['r-tarea-t1-dia', 'r-itv-v1-antes', 'r-itv-v1-dia']);
    expect(plan.find((p) => p.id === 'r-itv-v1-antes')?.date).toBe('2027-02-13');
    expect(plan[0].title).toBe('El Golf: Aceite');
  });

  test('se pueden apagar por tipo', () => {
    const plan = planReminders(agenda, [vehicle()], { ...DEFAULT_NOTIFICATIONS, km: false, maintenance: false }, '2026-12-01', null);
    expect(plan.every((p) => p.id.startsWith('r-itv'))).toBe(true);
  });

  test('recordatorio de km el día elegido, saltando si ya se actualizaron', () => {
    // 2026-12-01 es martes; domingo = 7
    expect(nextWeekday('2026-12-01', 7)).toBe('2026-12-06');
    const plan = planReminders([], [vehicle()], { ...DEFAULT_NOTIFICATIONS, kmWeekday: 7 }, '2026-12-01', null);
    expect(plan.map((p) => p.date)).toEqual(['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']);
    const updated = planReminders([], [vehicle()], { ...DEFAULT_NOTIFICATIONS, kmWeekday: 7 }, '2026-12-01', '2026-12-01');
    expect(updated[0].date).toBe('2026-12-13');
  });
});

describe('textos legales y ayuda', () => {
  test('privacidad y condiciones de Rodaje', () => {
    const p = legalDoc('privacidad');
    const text = legalToMarkdown(p);
    expect(text).toContain('MET Norway');
    expect(text).toContain('Rodaje');
    expect(text).not.toContain('AdMob');
    expect(text).not.toContain('Aligera');
    expect(legalToMarkdown(legalDoc('condiciones'))).toContain('orientativa');
  });
  test('buscador de la ayuda', () => {
    expect(searchFaq('').length).toBe(FAQ.length);
    expect(searchFaq('cadena tiempo')[0].items[0].q).toMatch(/cadena/);
    expect(searchFaq('xyzxyz')).toEqual([]);
  });
});
