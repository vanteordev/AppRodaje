/**
 * Número de bastidor (VIN, ISO 3779) y matrícula española. Funciones puras → __tests__/permiso-test.ts.
 */

/** 17 caracteres, sin I, O ni Q */
export const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

/** Limpia y corrige confusiones típicas del OCR (O→0, I→1, Q→0) */
export function normalizeVin(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/I/g, '1')
    .replace(/Q/g, '0');
}

export const isValidVin = (s: string) => VIN_RE.test(s);

/**
 * Marca a partir del fabricante del bastidor (WMI, 3 primeros caracteres). Lista corta de las marcas
 * más vendidas en España; si no está, se deja vacío.
 */
const WMI: [string, string][] = [
  ['WVW', 'Volkswagen'], ['WV1', 'Volkswagen'], ['WV2', 'Volkswagen'], ['WAU', 'Audi'], ['TRU', 'Audi'], ['WBA', 'BMW'], ['WBS', 'BMW'], ['WB1', 'BMW'], ['WBY', 'BMW'],
  ['WDD', 'Mercedes-Benz'], ['WDB', 'Mercedes-Benz'], ['W1K', 'Mercedes-Benz'], ['W1N', 'Mercedes-Benz'], ['WME', 'Smart'], ['WF0', 'Ford'], ['WP0', 'Porsche'], ['W0L', 'Opel'], ['W0V', 'Opel'],
  ['VSS', 'Seat'], ['VS6', 'Ford'], ['VSK', 'Nissan'], ['VNK', 'Toyota'], ['VF1', 'Renault'], ['VF3', 'Peugeot'], ['VF7', 'Citroën'], ['VR3', 'Peugeot'], ['VR7', 'Citroën'], ['VR1', 'DS'],
  ['UU1', 'Dacia'], ['TMB', 'Škoda'], ['TMA', 'Hyundai'], ['KMH', 'Hyundai'], ['U5Y', 'Kia'], ['KNA', 'Kia'], ['KNE', 'Kia'], ['SJN', 'Nissan'], ['JN1', 'Nissan'], ['SB1', 'Toyota'], ['JTD', 'Toyota'], ['JTM', 'Toyota'],
  ['ZFA', 'Fiat'], ['ZAR', 'Alfa Romeo'], ['ZFF', 'Ferrari'], ['JMZ', 'Mazda'], ['JHM', 'Honda'], ['SHH', 'Honda'], ['JSA', 'Suzuki'], ['TSM', 'Suzuki'], ['JMB', 'Mitsubishi'], ['YV1', 'Volvo'], ['LRW', 'Tesla'], ['5YJ', 'Tesla'], ['XP7', 'Tesla'], ['SAL', 'Land Rover'], ['SAJ', 'Jaguar'], ['WMW', 'Mini'], ['LJ1', 'MG'], ['LSJ', 'MG'], ['LGX', 'BYD'],
  ['JYA', 'Yamaha'], ['JH2', 'Honda'], ['JS1', 'Suzuki'], ['JKA', 'Kawasaki'], ['ZDM', 'Ducati'], ['ZD4', 'Aprilia'], ['ZAP', 'Piaggio'], ['VBK', 'KTM'], ['SMT', 'Triumph'], ['WB1', 'BMW'], ['VTH', 'Derbi'], ['VTL', 'Yamaha'], ['ZDC', 'Honda'], ['VTM', 'Montesa'], ['VTT', 'Suzuki'], ['LBM', 'Zontes'], ['RFB', 'Kymco'], ['RFG', 'SYM'],
];

export function brandFromVin(vin: string): string | null {
  const w = vin.slice(0, 3).toUpperCase();
  return WMI.find(([k]) => k === w)?.[1] ?? null;
}

/**
 * Matrícula española: actual (1234 BCD), de ciclomotor (C 1234 BCD), provincial antigua (M 1234 AB,
 * B-1234-XY), histórica o especial (se acepta tal cual si tiene letras y números).
 */
export const PLATE_PATTERNS = [/\b(\d{4})\s?-?\s?([BCDFGHJKLMNPRSTVWXYZ]{3})\b/, /\bC\s?-?\s?(\d{4})\s?-?\s?([BCDFGHJKLMNPRSTVWXYZ]{3})\b/, /\b([A-Z]{1,2})\s?-?\s?(\d{4})\s?-?\s?([A-Z]{1,2})\b/];

/** Normaliza una matrícula escrita a mano: "1234-bcd" → "1234 BCD" */
export function normalizePlate(s: string): string {
  const t = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let m = /^C(\d{4})([A-Z]{3})$/.exec(t);
  if (m) return `C ${m[1]} ${m[2]}`;
  m = /^(\d{4})([A-Z]{3})$/.exec(t);
  if (m) return `${m[1]} ${m[2]}`;
  m = /^([A-Z]{1,2})(\d{4})([A-Z]{1,2})$/.exec(t);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  return s.trim().toUpperCase();
}
