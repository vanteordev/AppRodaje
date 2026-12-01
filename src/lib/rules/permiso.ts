/**
 * Lectura del permiso de circulación a partir del texto reconocido en una foto (OCR en el móvil).
 * El permiso usa los códigos armonizados de la Directiva 1999/37/CE: A matrícula, B primera
 * matriculación, D.1 marca, D.2 tipo/variante/versión, D.3 denominación comercial, E bastidor,
 * J categoría, P.1 cilindrada, P.2 potencia (kW), P.3 combustible.
 * El resultado es una PROPUESTA: el usuario la revisa antes de guardar. Funciones puras →
 * __tests__/permiso-test.ts.
 */
import type { Fuel, ItvCategory, VehicleType } from '@/lib/types';
import { brandFromVin, isValidVin, normalizePlate, normalizeVin, PLATE_PATTERNS } from './vin';

export type PermisoData = {
  plate?: string;
  firstRegistration?: string;
  brand?: string;
  model?: string;
  version?: string;
  vin?: string;
  category?: string;
  itvCategory?: ItvCategory;
  type?: VehicleType;
  cc?: number;
  powerKw?: number;
  fuel?: Fuel;
};

/** Marcas más habituales (para reconocerlas aunque no se lea la etiqueta D.1) */
export const BRANDS = [
  'Abarth', 'Alfa Romeo', 'Aprilia', 'Audi', 'Benelli', 'BMW', 'BYD', 'Citroën', 'Cupra', 'Dacia', 'Derbi', 'DS', 'Ducati', 'Fiat', 'Ford', 'Harley-Davidson', 'Honda', 'Hyundai', 'Jaguar', 'Jeep', 'Kawasaki', 'Kia', 'KTM', 'Kymco',
  'Land Rover', 'Lexus', 'Mazda', 'Mercedes-Benz', 'MG', 'Mini', 'Mitsubishi', 'Montesa', 'Nissan', 'Opel', 'Peugeot', 'Piaggio', 'Polestar', 'Porsche', 'Renault', 'Royal Enfield', 'Seat', 'Škoda', 'Smart', 'Subaru', 'Suzuki', 'SYM',
  'Tesla', 'Toyota', 'Triumph', 'Vespa', 'Volkswagen', 'Volvo', 'Yamaha', 'Zontes',
];

const strip = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();

/** Valor que sigue a una etiqueta ("D.1", "(D.1)", "D1:") en la misma línea o en la siguiente */
function after(lines: string[], code: string): string | null {
  const c = code.replace('.', '\\.?');
  // La etiqueta tiene que ir seguida de un separador ("E WVW…", "(E)", "E:"), no de una letra ("ESPAÑA")
  const re = new RegExp(`(?:^|[\\s(])\\(?${c}\\)?(?=[\\s:.)-]|$)[:\\s.)-]*(.*)$`, 'i');
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (!m) continue;
    const rest = m[1].trim();
    if (rest && !/^[A-Z]\.?\d?\)?$/.test(rest)) return rest;
    const next = lines[i + 1]?.trim();
    if (next) return next;
  }
  return null;
}

function toISO(d: string, m: string, y: string): string | null {
  let year = Number(y);
  if (year < 100) year += year > 50 ? 1900 : 2000;
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const DATE_RE = /\b(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{4}|\d{2})\b/g;

function datesIn(s: string): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(DATE_RE.source, 'g');
  while ((m = re.exec(s))) {
    const iso = toISO(m[1], m[2], m[3]);
    if (iso) out.push(iso);
  }
  return out;
}

export function fuelFromText(s: string): Fuel | undefined {
  const t = strip(s);
  if (/ENCHUF|PHEV|PLUG/.test(t)) return 'enchufable';
  if (/HIBRID|HYBRID|HEV/.test(t)) return 'hibrido';
  if (/ELECTRIC|ELECTRICO|BEV|\bELEC\b/.test(t)) return 'electrico';
  if (/GLP|LPG|AUTOGAS/.test(t)) return 'glp';
  if (/GNC|CNG|GAS NATURAL/.test(t)) return 'gnc';
  if (/GASOIL|GASOLEO|DIESEL/.test(t)) return 'diesel';
  if (/GASOLINA|PETROL/.test(t)) return 'gasolina';
  return undefined;
}

/** Categoría de homologación → grupo de ITV y tipo de vehículo propuesto */
export function categoryInfo(cat: string): { itvCategory: ItvCategory; type: VehicleType } | null {
  const c = cat.toUpperCase().replace(/\s/g, '');
  if (/^M1/.test(c)) return { itvCategory: 'M1', type: 'turismo' };
  if (/^N1/.test(c)) return { itvCategory: 'N1', type: 'furgoneta' };
  if (/^L1/.test(c)) return { itvCategory: 'L1e', type: 'ciclomotor' };
  if (/^L[67]/.test(c)) return { itvCategory: 'L', type: 'quad' };
  if (/^L[2-5]/.test(c)) return { itvCategory: 'L', type: 'moto' };
  return null;
}

export function parsePermiso(rawLines: string[]): PermisoData {
  const lines = rawLines.flatMap((l) => l.split(/\n/)).map((l) => l.trim()).filter(Boolean);
  const all = lines.join('\n');
  const out: PermisoData = {};

  // Bastidor (E): 17 caracteres válidos; primero tras la etiqueta, si no, en cualquier sitio
  // (los VIN acaban casi siempre en el número de serie: se piden al menos 4 cifras al final)
  const eValue = after(lines, 'E');
  const vinCandidates = [...(eValue ? [eValue.replace(/\s/g, ''), ...eValue.split(/\s+/)] : []), ...lines.flatMap((l) => l.split(/\s+/))];
  for (const token of vinCandidates) {
    const v = normalizeVin(token);
    if (v.length === 17 && isValidVin(v) && /\d{4}$/.test(v) && /[A-Z]/.test(v)) {
      out.vin = v;
      break;
    }
  }

  // Matrícula (A)
  const plateText = [after(lines, 'A'), all].filter((s): s is string => !!s);
  for (const t of plateText) {
    for (const re of PLATE_PATTERNS) {
      const m = re.exec(strip(t));
      if (m && !(out.vin && out.vin.includes(m[0].replace(/\W/g, '')))) {
        out.plate = normalizePlate(m[0]);
        break;
      }
    }
    if (out.plate) break;
  }

  // Fecha de primera matriculación (B): la de la etiqueta B o, si no, la más antigua del documento
  const bText = after(lines, 'B');
  const bDates = bText ? datesIn(bText) : [];
  const allDates = datesIn(all).sort();
  if (bDates[0]) out.firstRegistration = bDates[0];
  else if (allDates[0]) out.firstRegistration = allDates[0];

  // Marca (D.1), tipo/versión (D.2), modelo (D.3)
  const d1 = after(lines, 'D.1');
  const d2 = after(lines, 'D.2');
  const d3 = after(lines, 'D.3');
  const brandText = strip(d1 ?? all);
  const brand = BRANDS.find((b) => brandText.includes(strip(b))) ?? (d1 ? d1 : null) ?? (out.vin ? brandFromVin(out.vin) : null);
  if (brand) out.brand = brand;
  if (d3) out.model = d3.replace(/^[^A-Z0-9]+/i, '');
  if (d2) out.version = d2;

  // Categoría (J)
  const jText = after(lines, 'J') ?? '';
  const catMatch = /\b(M1G?|N1G?|L[1-7]E?-?[A-Z0-9]*)\b/i.exec(jText) ?? /\b(M1|N1|L[1-7]e)\b/i.exec(all);
  if (catMatch) {
    out.category = catMatch[1].toUpperCase().replace('E', 'e');
    const info = categoryInfo(catMatch[1]);
    if (info) {
      out.itvCategory = info.itvCategory;
      out.type = info.type;
    }
  }

  // Cilindrada (P.1), potencia (P.2), combustible (P.3)
  const p1 = after(lines, 'P.1');
  const cc = p1 ? /(\d{2,5})/.exec(p1.replace(/[.\s](?=\d{3}\b)/g, '')) : null;
  if (cc) out.cc = Number(cc[1]);
  const p2 = after(lines, 'P.2');
  const kw = p2 ? /(\d{1,4}(?:[.,]\d{1,2})?)/.exec(p2) : null;
  if (kw) out.powerKw = Number(kw[1].replace(',', '.'));
  const p3 = after(lines, 'P.3');
  out.fuel = fuelFromText(p3 ?? '') ?? fuelFromText(all);
  if (!out.fuel) delete out.fuel;
  return out;
}

/** Número de campos reconocidos (para decir "Hemos leído 7 datos") */
export const countFields = (d: PermisoData) => Object.values(d).filter((v) => v != null && v !== '').length;
