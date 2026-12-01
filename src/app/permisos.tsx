import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { ChipGroup, Field } from '@/components/form';
import { KEYS, loadNotificationPrefs, saveNotificationPrefs, setSetting } from '@/db/settings';
import { requestNotifications, rescheduleAll } from '@/lib/notifications';
import { COLORS, createStyles, SPACING } from '@/theme';

const DAYS = [
  { value: '1', label: 'Lunes' },
  { value: '5', label: 'Viernes' },
  { value: '6', label: 'Sábado' },
  { value: '7', label: 'Domingo' },
] as const;

/** Permiso de avisos explicado antes de pedirlo, y día del recordatorio de km */
export default function Permissions() {
  const db = useSQLiteContext();
  const [day, setDay] = useState<'1' | '5' | '6' | '7'>('7');
  const [busy, setBusy] = useState(false);

  const finish = async (ask: boolean) => {
    setBusy(true);
    const prefs = await loadNotificationPrefs(db);
    await saveNotificationPrefs(db, { ...prefs, kmWeekday: Number(day) });
    await setSetting(db, KEYS.notificationsAsked, '1');
    await setSetting(db, KEYS.onboarded, '1');
    if (ask && (await requestNotifications())) await rescheduleAll(db);
    setBusy(false);
    router.replace('/(tabs)/inicio');
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Activar los avisos" icon="notifications-outline" onPress={() => finish(true)} loading={busy} />
          <PrimaryButton label="Ahora no" variant="secondary" onPress={() => finish(false)} />
        </>
      }
    >
      <View style={styles.icon}>
        <Ionicons name="notifications-outline" size={56} color={COLORS.primary} />
      </View>
      <Text style={styles.title}>Te avisamos cuando toque</Text>
      <Text style={styles.text}>Mantenimiento, ITV, seguro, impuesto y caducidad del carné, con tiempo para organizarte. Los avisos se programan en tu móvil: no hay servidores ni publicidad.</Text>
      <Field label="Día para recordarte actualizar los km" hint="Un aviso a la semana. Si ya los has actualizado, no te avisamos.">
        <ChipGroup options={DAYS} value={day} onChange={(v) => v && setDay(v)} />
      </Field>
    </Screen>
  );
}

const styles = createStyles({
  icon: { width: 110, height: 110, borderRadius: 55, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: SPACING.lg },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  text: { color: COLORS.textMuted, fontSize: 17, lineHeight: 24, textAlign: 'center' },
});
