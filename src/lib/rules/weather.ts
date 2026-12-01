/**
 * Consejos según el tiempo (opcional, CLAUDE.md §2.4). Datos de MET Norway (Locationforecast 2.0,
 * licencia CC BY 4.0): solo da previsión, así que "ha llovido" significa "según la previsión que se
 * descargó, ha llovido en las últimas horas". Funciones puras → __tests__/weather-test.ts.
 */

export type HourWeather = { time: string; precip: number; temp: number | null };

/** Umbrales */
export const RAIN_MM = 0.5;
export const FROST_C = 0;
export const HEAT_C = 35;

/** Respuesta de Locationforecast "compact" → horas (la precipitación de next_1_hours o, si no, next_6_hours repartida) */
export function parseForecast(json: unknown): HourWeather[] {
  const series = (json as { properties?: { timeseries?: unknown[] } })?.properties?.timeseries;
  if (!Array.isArray(series)) return [];
  const out: HourWeather[] = [];
  for (const raw of series) {
    const s = raw as {
      time?: string;
      data?: {
        instant?: { details?: { air_temperature?: number } };
        next_1_hours?: { details?: { precipitation_amount?: number } };
        next_6_hours?: { details?: { precipitation_amount?: number } };
      };
    };
    if (!s.time || !s.data) continue;
    const p1 = s.data.next_1_hours?.details?.precipitation_amount;
    const p6 = s.data.next_6_hours?.details?.precipitation_amount;
    const precip = p1 ?? (p6 != null ? p6 / 6 : 0);
    out.push({ time: s.time, precip, temp: s.data.instant?.details?.air_temperature ?? null });
  }
  return out;
}

/** Lluvia total (mm) entre dos instantes */
export function rainBetween(hours: HourWeather[], fromMs: number, toMs: number): number {
  return hours.filter((h) => {
    const t = Date.parse(h.time);
    return t >= fromMs && t < toMs;
  }).reduce((a, h) => a + h.precip, 0);
}

/** Final de la próxima racha de lluvia dentro de las próximas 24 h (para avisar después) */
export function nextRainEnd(hours: HourWeather[], nowMs: number): number | null {
  const next = hours.filter((h) => Date.parse(h.time) >= nowMs && Date.parse(h.time) < nowMs + 24 * 3600_000).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  let inRain = false;
  let rainMm = 0;
  for (const h of next) {
    if (h.precip >= 0.1) {
      inRain = true;
      rainMm += h.precip;
    } else if (inRain) {
      return rainMm >= RAIN_MM ? Date.parse(h.time) : null;
    }
  }
  return null;
}

export type WeatherAdvice = { key: 'lluvia-pasada' | 'lluvia-prevista' | 'helada' | 'calor'; title: string; text: string };

/** Consejos de hoy. `hasChain` = hay alguna moto con cadena. */
export function weatherAdvice(hours: HourWeather[], nowMs: number, hasChain: boolean, hasVehicles = true): WeatherAdvice[] {
  const out: WeatherAdvice[] = [];
  const past = rainBetween(hours, nowMs - 24 * 3600_000, nowMs);
  const coming = rainBetween(hours, nowMs, nowMs + 24 * 3600_000);
  if (hasChain && past >= RAIN_MM) {
    out.push({ key: 'lluvia-pasada', title: 'Ha llovido en tu zona', text: 'Si has sacado la moto, limpia y engrasa la cadena cuando esté seca. El agua arrastra la grasa y la cadena se oxida.' });
  } else if (hasChain && coming >= RAIN_MM) {
    out.push({ key: 'lluvia-prevista', title: 'Se espera lluvia', text: 'Si sales en moto, engrasa la cadena al volver, cuando esté seca.' });
  }
  if (!hasVehicles) return out;
  const next48 = hours.filter((h) => {
    const t = Date.parse(h.time);
    return t >= nowMs && t < nowMs + 48 * 3600_000;
  });
  const temps = next48.map((h) => h.temp).filter((t): t is number => t != null);
  if (temps.length && Math.min(...temps) <= FROST_C) {
    out.push({ key: 'helada', title: 'Se esperan heladas', text: 'El frío se nota en la batería y en la presión de los neumáticos (baja con la temperatura). Si el coche duerme en la calle, revisa el anticongelante y el líquido del limpiaparabrisas.' });
  }
  if (temps.length && Math.max(...temps) >= HEAT_C) {
    out.push({ key: 'calor', title: 'Mucho calor', text: 'Revisa la presión de los neumáticos en frío y el nivel del refrigerante antes de un viaje largo.' });
  }
  return out;
}

/** Redondea una coordenada para no enviar la ubicación exacta (2 decimales: unos 1 km) */
export const roundCoord = (n: number) => Math.round(n * 100) / 100;

/** Capitales de provincia (y Ceuta y Melilla) para elegir la zona sin dar la ubicación */
export const PROVINCES: { name: string; lat: number; lon: number }[] = [
  { name: 'A Coruña', lat: 43.36, lon: -8.41 }, { name: 'Albacete', lat: 38.99, lon: -1.86 }, { name: 'Alicante', lat: 38.35, lon: -0.48 }, { name: 'Almería', lat: 36.84, lon: -2.46 },
  { name: 'Ávila', lat: 40.66, lon: -4.7 }, { name: 'Badajoz', lat: 38.88, lon: -6.97 }, { name: 'Barcelona', lat: 41.39, lon: 2.17 }, { name: 'Bilbao', lat: 43.26, lon: -2.93 },
  { name: 'Burgos', lat: 42.34, lon: -3.7 }, { name: 'Cáceres', lat: 39.47, lon: -6.37 }, { name: 'Cádiz', lat: 36.53, lon: -6.29 }, { name: 'Castellón de la Plana', lat: 39.99, lon: -0.05 },
  { name: 'Ceuta', lat: 35.89, lon: -5.32 }, { name: 'Ciudad Real', lat: 38.99, lon: -3.93 }, { name: 'Córdoba', lat: 37.89, lon: -4.78 }, { name: 'Cuenca', lat: 40.07, lon: -2.13 },
  { name: 'Donostia / San Sebastián', lat: 43.32, lon: -1.98 }, { name: 'Girona', lat: 41.98, lon: 2.82 }, { name: 'Granada', lat: 37.18, lon: -3.6 }, { name: 'Guadalajara', lat: 40.63, lon: -3.17 },
  { name: 'Huelva', lat: 37.26, lon: -6.95 }, { name: 'Huesca', lat: 42.14, lon: -0.41 }, { name: 'Jaén', lat: 37.78, lon: -3.79 }, { name: 'Las Palmas de Gran Canaria', lat: 28.12, lon: -15.44 },
  { name: 'León', lat: 42.6, lon: -5.57 }, { name: 'Lleida', lat: 41.62, lon: 0.62 }, { name: 'Logroño', lat: 42.47, lon: -2.45 }, { name: 'Lugo', lat: 43.01, lon: -7.56 },
  { name: 'Madrid', lat: 40.42, lon: -3.7 }, { name: 'Málaga', lat: 36.72, lon: -4.42 }, { name: 'Melilla', lat: 35.29, lon: -2.94 }, { name: 'Murcia', lat: 37.99, lon: -1.13 },
  { name: 'Ourense', lat: 42.34, lon: -7.86 }, { name: 'Oviedo', lat: 43.36, lon: -5.85 }, { name: 'Palencia', lat: 42.01, lon: -4.53 }, { name: 'Palma', lat: 39.57, lon: 2.65 },
  { name: 'Pamplona', lat: 42.82, lon: -1.64 }, { name: 'Pontevedra', lat: 42.43, lon: -8.64 }, { name: 'Salamanca', lat: 40.97, lon: -5.66 }, { name: 'Santa Cruz de Tenerife', lat: 28.46, lon: -16.25 },
  { name: 'Santander', lat: 43.46, lon: -3.8 }, { name: 'Segovia', lat: 40.95, lon: -4.12 }, { name: 'Sevilla', lat: 37.39, lon: -5.98 }, { name: 'Soria', lat: 41.76, lon: -2.47 },
  { name: 'Tarragona', lat: 41.12, lon: 1.25 }, { name: 'Teruel', lat: 40.34, lon: -1.11 }, { name: 'Toledo', lat: 39.86, lon: -4.03 }, { name: 'Valencia', lat: 39.47, lon: -0.38 },
  { name: 'Valladolid', lat: 41.65, lon: -4.72 }, { name: 'Vitoria-Gasteiz', lat: 42.85, lon: -2.67 }, { name: 'Zamora', lat: 41.5, lon: -5.75 }, { name: 'Zaragoza', lat: 41.65, lon: -0.89 },
];
