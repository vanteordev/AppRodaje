import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { Section, SwitchRow } from '@/components/SettingsList';
import { ChipGroup, Field } from '@/components/form';
import { DEFAULT_NOTIFICATIONS, loadNotificationPrefs, saveNotificationPrefs, type NotificationPrefs } from '@/db/settings';
import { notificationsGranted, requestNotifications, rescheduleAll } from '@/lib/notifications';
import { openAppSettings } from '@/lib/system';
import { COLORS, createStyles } from '@/theme';

const WEEKDAYS = [
  { value: '1', label: 'Lunes' },
  { value: '2', label: 'Martes' },
  { value: '3', label: 'Miércoles' },
  { value: '4', label: 'Jueves' },
  { value: '5', label: 'Viernes' },
  { value: '6', label: 'Sábado' },
  { value: '7', label: 'Domingo' },
] as const;

/** Qué avisos se reciben, a qué hora y cada cuánto se recuerda actualizar los km */
export default function NotificationsScreen() {
  const db = useSQLiteContext();
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATIONS);
  const [granted, setGranted] = useState<boolean | null>(null);

  useEffect(() => {
    loadNotificationPrefs(db).then(setPrefs);
    notificationsGranted().then(setGranted);
  }, [db]);

  const update = async (p: Partial<NotificationPrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    await saveNotificationPrefs(db, next);
    rescheduleAll(db);
  };

  return (
    <Screen>
      {granted === false && (
        <>
          <Notice variant="warning">Los avisos están desactivados para la app. Sin ellos no podemos recordarte la ITV ni el mantenimiento.</Notice>
          <PrimaryButton
            label="Activar los avisos"
            onPress={async () => {
              const ok = await requestNotifications();
              setGranted(ok);
              if (ok) rescheduleAll(db);
              else openAppSettings();
            }}
          />
        </>
      )}
      <Section footer="Los avisos se programan en tu móvil. Te avisamos con tiempo (30 días antes la ITV y el seguro, 3 meses antes el carné) y el día que vence.">
        <SwitchRow icon="construct-outline" label="Mantenimiento" description="Cuando una tarea está cerca y el día que toca" value={prefs.maintenance} onValueChange={(v) => update({ maintenance: v })} />
        <SwitchRow icon="clipboard-outline" label="ITV, seguro, impuesto y carné" value={prefs.legal} onValueChange={(v) => update({ legal: v })} />
        <SwitchRow icon="speedometer-outline" label="Actualizar los km" value={prefs.km} onValueChange={(v) => update({ km: v })} />
        <SwitchRow icon="rainy-outline" label="Consejos según el tiempo" description="Si están activados en Ajustes, Tiempo" value={prefs.weather} onValueChange={(v) => update({ weather: v })} />
      </Section>
      {prefs.km && (
        <>
          <Field label="Recordar los km">
            <ChipGroup
              options={[
                { value: '7', label: 'Cada semana' },
                { value: '14', label: 'Cada 2 semanas' },
                { value: '30', label: 'Cada mes' },
              ]}
              value={String(prefs.kmEveryDays) as '7'}
              onChange={(v) => v && update({ kmEveryDays: Number(v) })}
            />
          </Field>
          <Field label="Qué día">
            <ChipGroup options={WEEKDAYS} value={String(prefs.kmWeekday) as '1'} onChange={(v) => v && update({ kmWeekday: Number(v) })} />
          </Field>
        </>
      )}
      <Field label="Hora de los avisos">
        <ChipGroup
          options={[
            { value: '9', label: '9:00' },
            { value: '10', label: '10:00' },
            { value: '13', label: '13:00' },
            { value: '19', label: '19:00' },
            { value: '21', label: '21:00' },
          ]}
          value={String(prefs.hour) as '9'}
          onChange={(v) => v && update({ hour: Number(v) })}
        />
      </Field>
      <Text style={styles.small}>Si ya has actualizado los km esa semana, no te lo recordamos.</Text>
    </Screen>
  );
}

const styles = createStyles({
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
