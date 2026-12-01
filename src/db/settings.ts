import type { SQLiteDatabase } from 'expo-sqlite';

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string | null) {
  if (value == null) await db.runAsync('DELETE FROM settings WHERE key = ?', [key]);
  else await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

export async function getJson<T extends object>(db: SQLiteDatabase, key: string, fallback: T): Promise<T> {
  const raw = await getSetting(db, key);
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as T) };
  } catch {
    return fallback;
  }
}

export const setJson = (db: SQLiteDatabase, key: string, value: unknown) => setSetting(db, key, JSON.stringify(value));

/** Claves de ajustes (todas en un sitio) */
export const KEYS = {
  onboarded: 'onboarded',
  termsAccepted: 'terms_accepted',
  notificationsAsked: 'notifications_asked',
  notifications: 'notifications',
  weather: 'weather',
  weatherMeta: 'weather_meta',
  premium: 'dev_premium',
  lastBackupAt: 'last_backup_at',
  backupSnoozeUntil: 'backup_snooze_until',
  checklists: 'checklists',
  equipment: 'equipment',
  adviceSeen: 'advice_seen',
} as const;

/** Ajustes que son de ESTE móvil y no viajan en la copia de seguridad */
export const DEVICE_SETTINGS: string[] = [KEYS.lastBackupAt, KEYS.backupSnoozeUntil, KEYS.premium, KEYS.weatherMeta, KEYS.notificationsAsked];

// --- Avisos ---

export type NotificationPrefs = {
  /** Mantenimiento (pronto y vencido) */
  maintenance: boolean;
  /** ITV, seguro, impuesto, carné y documentos */
  legal: boolean;
  /** Recordatorio de actualizar los km */
  km: boolean;
  /** Cada cuántos días se recuerda actualizar los km (7, 14 o 30) */
  kmEveryDays: number;
  /** Día de la semana del recordatorio (1 = lunes … 7 = domingo) */
  kmWeekday: number;
  /** Consejos según el tiempo (si el tiempo está activado) */
  weather: boolean;
  /** Hora de los avisos (0–23) */
  hour: number;
};

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = { maintenance: true, legal: true, km: true, kmEveryDays: 7, kmWeekday: 7, weather: true, hour: 10 };

export const loadNotificationPrefs = (db: SQLiteDatabase) => getJson(db, KEYS.notifications, DEFAULT_NOTIFICATIONS);
export const saveNotificationPrefs = (db: SQLiteDatabase, p: NotificationPrefs) => setJson(db, KEYS.notifications, p);

// --- Tiempo ---

export type WeatherPrefs = {
  enabled: boolean;
  /** Nombre del lugar elegido ("Palencia" o "Tu ubicación aproximada") */
  place: string | null;
  lat: number | null;
  lon: number | null;
};

export const DEFAULT_WEATHER: WeatherPrefs = { enabled: false, place: null, lat: null, lon: null };

export const loadWeatherPrefs = (db: SQLiteDatabase) => getJson(db, KEYS.weather, DEFAULT_WEATHER);
export const saveWeatherPrefs = (db: SQLiteDatabase, p: WeatherPrefs) => setJson(db, KEYS.weather, p);

/** Cuándo se descargó la previsión y hasta cuándo vale (cabeceras Expires y Last-Modified) */
export type WeatherMeta = { fetchedAt: number | null; expires: number | null; lastModified: string | null; key: string | null };
export const DEFAULT_WEATHER_META: WeatherMeta = { fetchedAt: null, expires: null, lastModified: null, key: null };

// --- Listas de comprobación y equipamiento (marcados) ---

export type ChecklistState = Record<string, { checked: string[]; updatedAt: string }>;
export const loadChecklists = (db: SQLiteDatabase) => getJson<ChecklistState>(db, KEYS.checklists, {});
export const saveChecklists = (db: SQLiteDatabase, s: ChecklistState) => setJson(db, KEYS.checklists, s);

/** Equipamiento comprobado por vehículo: { [vehicleId]: { v16: '2026-12-01', … } } */
export type EquipmentState = Record<string, Record<string, string>>;
export const loadEquipment = (db: SQLiteDatabase) => getJson<EquipmentState>(db, KEYS.equipment, {});
export const saveEquipment = (db: SQLiteDatabase, s: EquipmentState) => setJson(db, KEYS.equipment, s);
