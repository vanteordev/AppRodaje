/**
 * Avisos LOCALES programados en el propio móvil (sin servidor). Se reprograman enteros al abrir la
 * app y al cambiar datos (rescheduleAll). Todos se pueden apagar en Ajustes, Avisos.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { loadOverview } from '@/db/overview';
import { listAllReadings } from '@/db/records';
import { loadNotificationPrefs, loadWeatherPrefs } from '@/db/settings';
import { listVehicles } from '@/db/vehicles';
import { parseISO, todayISO } from '@/lib/dates';
import { planReminders, type PlannedReminder } from '@/lib/reminders';

const CHANNEL = 'avisos';

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Mantenimiento, ITV y recordatorios', importance: AndroidImportance.DEFAULT }).catch(() => {});
  }
}

export async function notificationsGranted(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function requestNotifications(): Promise<boolean> {
  try {
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

async function cancelPrefix(prefix: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) if (String(n.identifier).startsWith(prefix)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
}

async function schedule(r: PlannedReminder, minute = 0) {
  const d = parseISO(r.date)!;
  d.setHours(r.hour, minute, 0, 0);
  if (d.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: r.id,
    content: { title: r.title, body: r.body, data: { url: r.url } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d, channelId: CHANNEL },
  });
}

/** Vuelve a programar todos los avisos de mantenimiento, fechas y km */
export async function rescheduleAll(db: SQLiteDatabase) {
  try {
    if (!(await notificationsGranted())) return;
    const today = todayISO();
    const [overview, prefs, vehicles, readings] = await Promise.all([loadOverview(db, today), loadNotificationPrefs(db), listVehicles(db), listAllReadings(db)]);
    const lastManual = readings.filter((r) => r.source === 'manual' || r.source === 'foto' || r.source === 'repostaje').map((r) => r.date).sort().pop() ?? null;
    const plan = planReminders(overview.agenda, vehicles, prefs, today, lastManual);
    await cancelPrefix('r-');
    for (const r of plan) await schedule(r);
  } catch {
    // Sin permiso o sin soporte: la app funciona igual
  }
}

/** Avisos del tiempo (los programa weather.ts con la previsión descargada) */
export async function scheduleWeatherReminders(items: { id: string; at: Date; title: string; body: string }[], db: SQLiteDatabase) {
  try {
    await cancelPrefix('w-');
    const [prefs, weather] = await Promise.all([loadNotificationPrefs(db), loadWeatherPrefs(db)]);
    if (!prefs.weather || !weather.enabled || !(await notificationsGranted())) return;
    for (const it of items) {
      if (it.at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `w-${it.id}`,
        content: { title: it.title, body: it.body, data: { url: '/tiempo' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.at, channelId: CHANNEL },
      });
    }
  } catch {
    // nada
  }
}
