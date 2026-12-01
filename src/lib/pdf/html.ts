/**
 * Historial del vehículo en PDF ("para vender"): datos, ITV, mantenimientos con km y coste, gastos del
 * año y, si se quiere, las fotos de las facturas. HTML puro → __tests__/reports-test.ts; el PDF y el
 * menú Compartir están en share.ts. Todo se genera en el móvil.
 */
import { formatDate } from '@/lib/dates';
import { formatKm, formatMoney, formatNumber, kwToCv } from '@/lib/format';
import { APP_NAME } from '@/lib/legal/owner';
import type { ItvStatus } from '@/lib/rules/itv';
import { intervalText } from '@/lib/rules/plan';
import type { YearReport } from '@/lib/reports';
import type { ItvRecord, Service, Task, Vehicle } from '@/lib/types';

export function esc(s: string | number | null | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const COLOR = '#2457C5';

const page = (title: string, body: string) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  @page { margin: 28px; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #1A1A1A; font-size: 11px; margin: 0; }
  header { border-bottom: 4px solid ${COLOR}; padding-bottom: 10px; margin-bottom: 14px; display: flex; gap: 14px; align-items: center; }
  header img { width: 90px; height: 68px; object-fit: cover; border-radius: 8px; }
  h1 { font-size: 20px; margin: 0; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #555; margin: 18px 0 6px; }
  .sub { color: #666; font-size: 11px; }
  .grid { display: flex; flex-wrap: wrap; gap: 6px; }
  .tile { flex: 1 0 22%; border: 1px solid #E3E6EA; border-radius: 6px; padding: 8px; text-align: center; }
  .tile b { display: block; font-size: 15px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; color: #666; font-weight: 600; border-bottom: 2px solid #E3E6EA; padding: 4px 5px; }
  td { padding: 4px 5px; border-bottom: 1px solid #E3E6EA; vertical-align: top; }
  td.r, th.r { text-align: right; }
  .ok { color: #248A3D; font-weight: 600; } .bad { color: #E5302F; font-weight: 600; }
  .invoice { page-break-inside: avoid; margin: 10px 0; } .invoice img { max-width: 100%; max-height: 640px; border: 1px solid #E3E6EA; }
  footer { margin-top: 18px; color: #999; font-size: 9px; text-align: center; }
</style></head><body>${body}<footer>Generado con ${APP_NAME} el ${esc(formatDate(new Date().toISOString().slice(0, 10)))} a partir de los datos introducidos por su propietario.</footer></body></html>`;

const tile = (label: string, value: string) => `<div class="tile"><b>${esc(value)}</b>${esc(label)}</div>`;

export type HistoryPdfInput = {
  vehicle: Vehicle;
  km: number | null;
  photoBase64?: string | null;
  itvStatus: ItvStatus;
  itv: ItvRecord[];
  services: Service[];
  tasks: Task[];
  report?: YearReport | null;
  /** Facturas: título + imagen en base64 (jpg) */
  invoices?: { title: string; base64: string }[];
  workshopName: (id: string | null) => string | null;
};

const FUEL: Record<string, string> = { gasolina: 'Gasolina', diesel: 'Diésel', hibrido: 'Híbrido', enchufable: 'Híbrido enchufable', electrico: 'Eléctrico', glp: 'GLP', gnc: 'GNC' };

export function historyHtml(i: HistoryPdfInput): string {
  const v = i.vehicle;
  const title = `Historial de ${v.name}`;
  const parts: string[] = [];
  const desc = [v.brand, v.model, v.version].filter(Boolean).join(' ');
  parts.push(
    `<header>${i.photoBase64 ? `<img src="data:image/jpeg;base64,${i.photoBase64}"/>` : ''}<div><h1>${esc(v.name)}</h1><div class="sub">${esc(desc)}${v.plate ? ` · ${esc(v.plate)}` : ''}</div></div></header>`,
  );
  const data: [string, string][] = [
    ['Primera matriculación', formatDate(v.firstRegistration)],
    ['Bastidor', v.vin ?? ''],
    ['Combustible', FUEL[v.fuel] ?? v.fuel],
    ['Cilindrada', v.cc ? `${formatNumber(v.cc)} cm³` : ''],
    ['Potencia', v.powerKw ? `${formatNumber(v.powerKw, 0)} kW (${kwToCv(v.powerKw)} CV)` : ''],
    ['Kilómetros', formatKm(i.km)],
  ].filter(([, val]) => !!val) as [string, string][];
  parts.push(`<table>${data.map(([k, val]) => `<tr><td>${esc(k)}</td><td class="r">${esc(val)}</td></tr>`).join('')}</table>`);

  parts.push('<h2>ITV</h2>');
  if ('due' in i.itvStatus && i.itvStatus.kind !== 'reinspeccion') parts.push(`<p>Próxima ITV: <b>${esc(formatDate(i.itvStatus.due))}</b>${i.itvStatus.estimated ? ' (estimada)' : ''}</p>`);
  if (i.itv.length) {
    parts.push('<table><tr><th>Fecha</th><th>Resultado</th><th>Estación</th></tr>');
    for (const r of i.itv) parts.push(`<tr><td>${esc(formatDate(r.date))}</td><td class="${r.result === 'favorable' ? 'ok' : 'bad'}">${esc(r.result)}</td><td>${esc(r.station)}</td></tr>`);
    parts.push('</table>');
  } else parts.push('<p class="sub">Sin inspecciones registradas.</p>');

  parts.push(`<h2>Mantenimientos (${i.services.length})</h2>`);
  if (i.services.length) {
    parts.push('<table><tr><th>Fecha</th><th class="r">Km</th><th>Qué se hizo</th><th>Dónde</th><th class="r">Coste</th></tr>');
    for (const s of i.services) {
      const what = [s.taskNames.join(', '), s.notes].filter(Boolean).join('. ');
      const where = s.diy ? 'Por el propietario' : (i.workshopName(s.workshopId) ?? '');
      parts.push(`<tr><td>${esc(formatDate(s.date))}</td><td class="r">${esc(s.km != null ? formatNumber(s.km) : '')}</td><td>${esc(what)}</td><td>${esc(where)}</td><td class="r">${esc(s.totalCents != null ? formatMoney(s.totalCents) : '')}</td></tr>`);
    }
    parts.push('</table>');
  } else parts.push('<p class="sub">Sin mantenimientos registrados.</p>');

  const done = i.tasks.filter((t) => t.active && t.lastDate);
  if (done.length) {
    parts.push('<h2>Estado del plan de mantenimiento</h2><table><tr><th>Tarea</th><th>Intervalo</th><th>Última vez</th></tr>');
    for (const t of done) parts.push(`<tr><td>${esc(t.name)}</td><td>${esc(intervalText(t.intervalKm, t.intervalMonths))}</td><td>${esc(formatDate(t.lastDate))}${t.lastKm != null ? ` · ${esc(formatKm(t.lastKm))}` : ''}</td></tr>`);
    parts.push('</table>');
  }

  if (i.report && i.report.totalCents > 0) {
    parts.push(`<h2>Gastos de ${i.report.year}</h2><div class="grid">${tile('en total', formatMoney(i.report.totalCents))}${i.report.km ? tile('km recorridos', formatNumber(i.report.km)) : ''}${i.report.costPerKm ? tile('por km', formatMoney(Math.round(i.report.costPerKm))) : ''}</div>`);
  }

  if (i.invoices?.length) {
    parts.push('<h2>Facturas</h2>');
    for (const inv of i.invoices) parts.push(`<div class="invoice"><div class="sub">${esc(inv.title)}</div><img src="data:image/jpeg;base64,${inv.base64}"/></div>`);
  }
  return page(title, parts.join('\n'));
}
