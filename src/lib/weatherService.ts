/**
 * Previsión del tiempo de MET Norway (opcional; CLAUDE.md §2.4). Condiciones de uso
 * (docs.api.met.no/doc/TermsOfService, revisadas el 2026-12-01):
 * - User-Agent que identifique la app y un contacto;
 * - respetar Expires y usar If-Modified-Since;
 * - coordenadas con 4 decimales como mucho (aquí, 2: ubicación aproximada);
 * - no pedir datos con la app cerrada (solo se llama al abrir la app o la pantalla del tiempo).
 * Datos con licencia CC BY 4.0: "Datos de MET Norway".
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import Constants from 'expo-constants';
import { DEFAULT_WEATHER_META, getJson, KEYS, loadWeatherPrefs, setJson, type WeatherMeta } from '@/db/settings';
import { listVehicles } from '@/db/vehicles';
import { APP_NAME, OWNER } from '@/lib/legal/owner';
import { scheduleWeatherReminders } from '@/lib/notifications';
import { nextRainEnd, parseForecast, roundCoord, weatherAdvice, type HourWeather, type WeatherAdvice } from '@/lib/rules/weather';

const URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
/** Como mucho una descarga cada 3 horas aunque Expires diga antes */
const MIN_INTERVAL_MS = 3 * 3600_000;

export const userAgent = () => `${APP_NAME}/${Constants.expoConfig?.version ?? '1.0'} ${OWNER.email.trim() || 'github.com/vanteordev'}`;

export async function loadHours(db: SQLiteDatabase): Promise<HourWeather[]> {
  const rows = await db.getAllAsync<{ time: string; precip: number; temp: number | null }>('SELECT time, precip, temp FROM weather ORDER BY time');
  return rows.map((r) => ({ time: r.time, precip: Number(r.precip), temp: r.temp == null ? null : Number(r.temp) }));
}

async function saveHours(db: SQLiteDatabase, hours: HourWeather[], nowMs: number) {
  // Las horas futuras se sustituyen por la previsión nueva; las pasadas se conservan (son "lo que llovió")
  for (const h of hours) {
    await db.runAsync('INSERT INTO weather (time, precip, temp) VALUES (?, ?, ?) ON CONFLICT(time) DO UPDATE SET precip = excluded.precip, temp = excluded.temp', [h.time, h.precip, h.temp]);
  }
  // Solo se guardan los últimos 3 días
  await db.runAsync('DELETE FROM weather WHERE time < ?', [new Date(nowMs - 3 * 86_400_000).toISOString()]);
}

export type WeatherResult = { status: 'ok' | 'cache' | 'off' | 'error'; hours: HourWeather[]; advice: WeatherAdvice[] };

/** Descarga la previsión si toca, guarda las horas y programa los avisos del tiempo */
export async function refreshWeather(db: SQLiteDatabase, force = false, nowMs = Date.now(), fetchImpl: typeof fetch = fetch): Promise<WeatherResult> {
  const prefs = await loadWeatherPrefs(db);
  if (!prefs.enabled || prefs.lat == null || prefs.lon == null) return { status: 'off', hours: [], advice: [] };
  const lat = roundCoord(prefs.lat);
  const lon = roundCoord(prefs.lon);
  const key = `${lat},${lon}`;
  const meta = await getJson<WeatherMeta>(db, KEYS.weatherMeta, DEFAULT_WEATHER_META);
  const sameKey = meta.key === key;
  const fresh = sameKey && meta.fetchedAt != null && (nowMs - meta.fetchedAt < MIN_INTERVAL_MS || (meta.expires != null && nowMs < meta.expires));
  let status: WeatherResult['status'] = 'cache';
  if (force || !fresh) {
    try {
      const headers: Record<string, string> = { 'User-Agent': userAgent(), Accept: 'application/json' };
      if (sameKey && meta.lastModified) headers['If-Modified-Since'] = meta.lastModified;
      const res = await fetchImpl(`${URL}?lat=${lat}&lon=${lon}`, { headers });
      if (res.status === 200) {
        const hours = parseForecast(await res.json());
        if (!sameKey) await db.runAsync('DELETE FROM weather');
        await saveHours(db, hours, nowMs);
        status = 'ok';
      } else if (res.status !== 304) {
        status = 'error';
      }
      const expires = Date.parse(res.headers.get('Expires') ?? '');
      await setJson(db, KEYS.weatherMeta, { fetchedAt: nowMs, expires: Number.isFinite(expires) ? expires : null, lastModified: res.headers.get('Last-Modified') ?? meta.lastModified, key } satisfies WeatherMeta);
    } catch {
      status = 'error';
    }
  }
  const hours = await loadHours(db);
  const vehicles = await listVehicles(db);
  const hasChain = vehicles.some((v) => (v.type === 'moto' || v.type === 'ciclomotor' || v.type === 'quad') && (v.finalDrive ?? (v.cvt ? 'correa' : 'cadena')) === 'cadena');
  const advice = weatherAdvice(hours, nowMs, hasChain, vehicles.length > 0);
  await scheduleWeatherReminders(weatherReminders(hours, nowMs, hasChain), db);
  return { status, hours, advice };
}

/** Avisos del tiempo que se dejan programados con la previsión */
export function weatherReminders(hours: HourWeather[], nowMs: number, hasChain: boolean): { id: string; at: Date; title: string; body: string }[] {
  const out: { id: string; at: Date; title: string; body: string }[] = [];
  if (!hasChain) return out;
  const end = nextRainEnd(hours, nowMs);
  if (end) {
    // Una hora después de que pare, pero no de noche (se pasa a las 9:00)
    const at = new Date(end + 3600_000);
    if (at.getHours() >= 22 || at.getHours() < 9) {
      if (at.getHours() >= 22) at.setDate(at.getDate() + 1);
      at.setHours(9, 0, 0, 0);
    }
    out.push({ id: 'lluvia', at, title: 'Ha llovido en tu zona, según la previsión', body: 'Si has sacado la moto, limpia y engrasa la cadena cuando esté seca.' });
  }
  // Si ya llovió, el consejo se ve en Inicio y no hace falta aviso
  return out;
}
