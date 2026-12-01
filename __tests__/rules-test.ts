import { addDays, addMonths, daysBetween, fullYears, parseUserDate, relativeDays, toUserDate } from '@/lib/dates';
import { formatKm, formatMoney, formatNumber, kwToCv, parseKm, parseMoney } from '@/lib/format';
import { firstItvDue, itvStatus, nextAfterPass, periodMonthsAt, theoreticalDue } from '@/lib/rules/itv';
import { estimateLabel } from '@/lib/rules/label';
import { equipmentFor } from '@/lib/rules/legal';
import { intervalText, planFor } from '@/lib/rules/plan';
import { checklistsFor } from '@/lib/rules/checklists';
import { vehicle } from '../test-utils/fixtures';

describe('fechas', () => {
  test('sumar meses respeta el final de mes', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-03-15', 24)).toBe('2028-03-15');
    expect(addMonths('2026-03-15', -3)).toBe('2025-12-15');
  });
  test('días, años y textos relativos', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(fullYears('2018-03-15', '2022-03-14')).toBe(3);
    expect(fullYears('2018-03-15', '2022-03-15')).toBe(4);
    expect(relativeDays(0)).toBe('hoy');
    expect(relativeDays(1)).toBe('mañana');
    expect(relativeDays(-10)).toBe('hace 10 días');
    expect(relativeDays(90)).toBe('en 3 meses');
  });
  test('fechas escritas por el usuario', () => {
    expect(parseUserDate('12/03/2026')).toBe('2026-03-12');
    expect(parseUserDate('1-2-26')).toBe('2026-02-01');
    expect(parseUserDate('31/02/2026')).toBeNull();
    expect(parseUserDate('hola')).toBeNull();
    expect(toUserDate('2026-03-12')).toBe('12/03/2026');
  });
});

describe('formato', () => {
  test('números, km y dinero en español', () => {
    expect(formatNumber(23450)).toBe('23.450');
    expect(formatNumber(5.75, 1)).toBe('5,8');
    expect(formatKm(123456)).toBe('123.456 km');
    expect(formatMoney(123456)).toBe('1.234,56 €');
    expect(formatMoney(5000, true)).toBe('50 €');
  });
  test('leer lo que escribe el usuario', () => {
    expect(parseMoney('12,50')).toBe(1250);
    expect(parseMoney('1.234,5')).toBe(123450);
    expect(parseMoney('1.234')).toBe(123400);
    expect(parseMoney('abc')).toBeNull();
    expect(parseKm('23.450 km')).toBe(23450);
    expect(parseKm('')).toBeNull();
    expect(kwToCv(110)).toBe(150);
  });
});

describe('ITV (RD 920/2017)', () => {
  const car = vehicle({ firstRegistration: '2018-03-15' });

  test('turismo: exento 4 años, cada 2 hasta los 10, después cada año', () => {
    expect(firstItvDue(car)).toBe('2022-03-15');
    expect(periodMonthsAt(car, '2020-01-01')).toBeNull();
    expect(periodMonthsAt(car, '2022-03-15')).toBe(24);
    expect(periodMonthsAt(car, '2028-03-15')).toBe(12);
  });

  test('pasarla en los 30 días previos no hace perder días', () => {
    expect(nextAfterPass(car, '2022-03-01', '2022-03-15')).toBe('2024-03-15');
    // Con más de 30 días de antelación se cuenta desde el día de la inspección
    expect(nextAfterPass(car, '2022-01-10', '2022-03-15')).toBe('2024-01-10');
    // Pasada tarde: desde el día en que se pasa
    expect(nextAfterPass(car, '2022-04-20', '2022-03-15')).toBe('2024-04-20');
  });

  test('furgoneta N1: cada 6 meses con más de 10 años', () => {
    const van = vehicle({ type: 'furgoneta', itvCategory: 'N1', firstRegistration: '2014-05-01' });
    expect(firstItvDue(van)).toBe('2016-05-01');
    expect(periodMonthsAt(van, '2019-05-01')).toBe(24);
    expect(periodMonthsAt(van, '2021-05-01')).toBe(12);
    expect(periodMonthsAt(van, '2025-05-01')).toBe(6);
  });

  test('ciclomotor a los 3 años y moto a los 4, cada 2 años', () => {
    expect(firstItvDue(vehicle({ type: 'ciclomotor', itvCategory: 'L1e', firstRegistration: '2023-06-01' }))).toBe('2026-06-01');
    const moto = vehicle({ type: 'moto', itvCategory: 'L', firstRegistration: '2010-06-01' });
    expect(periodMonthsAt(moto, '2026-06-01')).toBe(24);
  });

  test('taxi y autoescuela', () => {
    const taxi = vehicle({ specialUse: 'taxi', firstRegistration: '2024-01-10' });
    expect(firstItvDue(taxi)).toBe('2025-01-10');
    expect(periodMonthsAt(taxi, '2030-01-10')).toBe(6);
    const school = vehicle({ specialUse: 'autoescuela', firstRegistration: '2024-01-10' });
    expect(firstItvDue(school)).toBe('2026-01-10');
    expect(periodMonthsAt(school, '2027-01-10')).toBe(12);
  });

  test('históricos', () => {
    expect(periodMonthsAt(vehicle({ historic: true, type: 'moto', itvCategory: 'L', firstRegistration: '1985-01-01' }), '2026-12-01')).toBe(48);
    expect(periodMonthsAt(vehicle({ historic: true, firstRegistration: '1990-01-01' }), '2026-12-01')).toBe(24);
    expect(periodMonthsAt(vehicle({ historic: true, firstRegistration: '1960-01-01' }), '2026-12-01')).toBeNull();
    expect(itvStatus(vehicle({ historic: true, firstRegistration: '1960-01-01' }), [], '2026-12-01').kind).toBe('exento');
  });

  test('calendario teórico sin registros', () => {
    const old = vehicle({ firstRegistration: '2010-06-01' });
    expect(theoreticalDue(old, '2026-12-01')).toBe('2027-06-01');
    const s = itvStatus(old, [], '2026-12-01');
    expect(s.kind).toBe('vigente');
    if (s.kind === 'vigente') expect(s.estimated).toBe(true);
  });

  test('estado con la última ITV, la fecha de la pegatina o una desfavorable', () => {
    expect(itvStatus(car, [{ date: '2024-03-01', result: 'favorable', nextDue: '2026-03-15' }], '2026-03-01')).toMatchObject({ kind: 'pronto', due: '2026-03-15', days: 14 });
    expect(itvStatus({ ...car, itvNextOverride: '2026-12-20' }, [], '2026-12-01')).toMatchObject({ kind: 'pronto', source: 'manual' });
    expect(itvStatus(car, [{ date: '2026-11-01', result: 'desfavorable', nextDue: null }], '2026-12-01')).toMatchObject({ kind: 'reinspeccion', due: '2027-01-01' });
    expect(itvStatus(vehicle({ firstRegistration: null }), [], '2026-12-01').kind).toBe('sin-datos');
  });
});

describe('distintivo ambiental (estimación)', () => {
  test('por combustible y fecha', () => {
    expect(estimateLabel(vehicle({ fuel: 'electrico' }))).toBe('0');
    expect(estimateLabel(vehicle({ fuel: 'enchufable', evRangeKm: 50 }))).toBe('0');
    expect(estimateLabel(vehicle({ fuel: 'enchufable', evRangeKm: 30 }))).toBe('ECO');
    expect(estimateLabel(vehicle({ fuel: 'hibrido' }))).toBe('ECO');
    expect(estimateLabel(vehicle({ fuel: 'gasolina', firstRegistration: '2006-01-01' }))).toBe('C');
    expect(estimateLabel(vehicle({ fuel: 'gasolina', firstRegistration: '2003-05-01' }))).toBe('B');
    expect(estimateLabel(vehicle({ fuel: 'gasolina', firstRegistration: '1999-05-01' }))).toBe('sin');
    expect(estimateLabel(vehicle({ fuel: 'diesel', firstRegistration: '2015-09-01' }))).toBe('C');
    expect(estimateLabel(vehicle({ fuel: 'diesel', firstRegistration: '2012-01-01' }))).toBe('B');
    expect(estimateLabel(vehicle({ type: 'moto', firstRegistration: '2008-01-01' }))).toBe('C');
    expect(estimateLabel(vehicle({ firstRegistration: null }))).toBeNull();
  });
});

describe('plan base de mantenimiento', () => {
  const keys = (p: ReturnType<typeof planFor>) => p.map((t) => t.key);

  test('coche diésel con correa', () => {
    const p = planFor(vehicle({ fuel: 'diesel', timing: 'correa' }));
    expect(keys(p)).toEqual(expect.arrayContaining(['aceite', 'distribucion', 'filtro-combustible', 'liquido-frenos', 'neumaticos', 'presion']));
    expect(keys(p)).not.toContain('bujias');
    expect(p.find((t) => t.key === 'filtro-combustible')?.km).toBe(30000);
    expect(p.find((t) => t.key === 'distribucion')?.warning).toBeTruthy();
  });

  test('coche eléctrico: sin aceite ni distribución', () => {
    const k = keys(planFor(vehicle({ fuel: 'electrico', timing: 'nose' })));
    expect(k).not.toContain('aceite');
    expect(k).not.toContain('distribucion');
    expect(k).toContain('revision-general');
  });

  test('cadena de distribución: sin tarea de correa', () => {
    expect(keys(planFor(vehicle({ timing: 'cadena' })))).not.toContain('distribucion');
  });

  test('moto de cadena y scooter con variador', () => {
    const moto = planFor(vehicle({ type: 'moto', itvCategory: 'L', finalDrive: 'cadena' }));
    expect(keys(moto)).toEqual(expect.arrayContaining(['cadena-engrase', 'cadena-tension', 'kit-transmision', 'valvulas', 'horquilla']));
    expect(moto.find((t) => t.key === 'cadena-engrase')?.weather).toBe('lluvia');
    const scooter = planFor(vehicle({ type: 'moto', itvCategory: 'L', finalDrive: 'correa', cvt: true }));
    expect(keys(scooter)).toContain('variador');
    expect(keys(scooter)).not.toContain('cadena-engrase');
  });

  test('uso exigente divide por dos los km del aceite', () => {
    expect(planFor(vehicle({ severeUse: true })).find((t) => t.key === 'aceite')?.km).toBe(7500);
    expect(planFor(vehicle({ severeUse: true })).find((t) => t.key === 'liquido-frenos')?.months).toBe(24);
  });

  test('texto del intervalo', () => {
    expect(intervalText(15000, 12)).toBe('Cada 15.000 km o cada año, lo que antes llegue');
    expect(intervalText(null, 24)).toBe('Cada 2 años');
    expect(intervalText(500, null)).toBe('Cada 500 km');
    expect(intervalText(null, 0.5)).toBe('Cada 15 días');
  });
});

describe('equipamiento y listas', () => {
  test('V16 en coches, casco en motos', () => {
    expect(equipmentFor('turismo').map((e) => e.key)).toContain('v16');
    expect(equipmentFor('moto').map((e) => e.key)).not.toContain('v16');
    expect(equipmentFor('moto').map((e) => e.key)).toContain('casco');
  });
  test('listas según los vehículos', () => {
    expect(checklistsFor(true, false).map((c) => c.key)).not.toContain('moto-invernaje');
    expect(checklistsFor(false, true).map((c) => c.key)).toContain('moto-invernaje');
  });
});
