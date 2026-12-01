/**
 * Informes de gastos por vehículo y año. Funciones puras → __tests__/reports-test.ts.
 * Suma: mantenimientos (coste total), gastos, repostajes (importe) y ITV (coste).
 */
import { consumption } from '@/lib/rules/fuel';
import type { Expense, ExpenseCategory, FuelFill, ItvRecord, OdometerReading, Service } from '@/lib/types';

export type CostLine = { category: ExpenseCategory; cents: number };

export type YearReport = {
  year: number;
  totalCents: number;
  byCategory: CostLine[];
  byMonth: number[];
  km: number | null;
  costPerKm: number | null;
  consumption: number | null;
  services: number;
  fills: number;
};

export type ReportInput = { services: Service[]; expenses: Expense[]; fuel: FuelFill[]; itv: ItvRecord[]; readings: OdometerReading[] };

const inYear = (date: string, year: number) => date.startsWith(`${year}-`);

/** km recorridos en el año: de la última lectura del año anterior (o la primera del año) a la última del año */
export function kmInYear(readings: Pick<OdometerReading, 'date' | 'km'>[], year: number): number | null {
  const sorted = [...readings].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.km - b.km));
  const before = sorted.filter((r) => r.date < `${year}-01-01`).pop();
  const during = sorted.filter((r) => inYear(r.date, year));
  if (!during.length) return null;
  const start = before?.km ?? during[0].km;
  const end = during[during.length - 1].km;
  return end > start ? end - start : null;
}

export function yearReport(input: ReportInput, year: number): YearReport {
  const add = new Map<ExpenseCategory, number>();
  const byMonth = Array(12).fill(0) as number[];
  const put = (cat: ExpenseCategory, date: string, cents: number | null | undefined) => {
    if (!cents) return;
    add.set(cat, (add.get(cat) ?? 0) + cents);
    byMonth[Number(date.slice(5, 7)) - 1] += cents;
  };
  const services = input.services.filter((s) => inYear(s.date, year));
  for (const s of services) put('mantenimiento', s.date, s.totalCents ?? ((s.partsCents ?? 0) + (s.laborCents ?? 0) || null));
  for (const e of input.expenses.filter((x) => inYear(x.date, year))) put(e.category, e.date, e.amountCents);
  const fills = input.fuel.filter((f) => inYear(f.date, year));
  for (const f of fills) put('combustible', f.date, f.totalCents);
  for (const i of input.itv.filter((x) => inYear(x.date, year))) put('itv', i.date, i.costCents);

  const total = [...add.values()].reduce((a, b) => a + b, 0);
  const km = kmInYear(input.readings, year);
  return {
    year,
    totalCents: total,
    byCategory: [...add.entries()].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents),
    byMonth,
    km,
    costPerKm: km && total ? total / km : null,
    consumption: consumption(fills).average,
    services: services.length,
    fills: fills.length,
  };
}

/** Años con algún dato (de más reciente a más antiguo) */
export function yearsWithData(input: ReportInput, currentYear: number): number[] {
  const ys = new Set<number>([currentYear]);
  for (const d of [...input.services, ...input.expenses, ...input.fuel, ...input.itv, ...input.readings]) ys.add(Number(d.date.slice(0, 4)));
  return [...ys].sort((a, b) => b - a);
}

/** CSV con todos los movimientos (separador ";" para que Excel en español lo abra bien) */
export function movementsCsv(input: ReportInput, vehicleName: string, categoryLabel: (c: string) => string): string {
  const rows: string[][] = [['Fecha', 'Vehículo', 'Tipo', 'Concepto', 'Km', 'Importe (€)']];
  const money = (c: number | null) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
  const q = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  for (const s of input.services) rows.push([s.date, vehicleName, 'Mantenimiento', s.taskNames.join(', ') || (s.notes ?? ''), s.km?.toString() ?? '', money(s.totalCents)]);
  for (const e of input.expenses) rows.push([e.date, vehicleName, categoryLabel(e.category), e.notes ?? '', e.km?.toString() ?? '', money(e.amountCents)]);
  for (const f of input.fuel) rows.push([f.date, vehicleName, 'Repostaje', `${f.quantity.toString().replace('.', ',')}${f.full ? ' (lleno)' : ''}`, f.km.toString(), money(f.totalCents)]);
  for (const i of input.itv) rows.push([i.date, vehicleName, 'ITV', i.result, '', money(i.costCents)]);
  const [head, ...body] = rows;
  body.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  return [head, ...body].map((r) => r.map(q).join(';')).join('\n');
}
