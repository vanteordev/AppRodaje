import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '@/components/Card';
import EmptyState from '@/components/EmptyState';
import SmallButton from '@/components/SmallButton';
import TabScreen from '@/components/TabScreen';
import { Row, Section } from '@/components/SettingsList';
import { AgendaRow, VehicleCard } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { loadOverview } from '@/db/overview';
import { getSetting, KEYS, loadWeatherPrefs, setSetting } from '@/db/settings';
import { useData } from '@/hooks/useData';
import { backupDue } from '@/lib/backup/format';
import { addDays, MONTHS, todayISO } from '@/lib/dates';
import { upcoming } from '@/lib/overview';
import type { WeatherAdvice } from '@/lib/rules/weather';
import { refreshWeather } from '@/lib/weatherService';
import { COLORS, createStyles, SPACING } from '@/theme';

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

type HomeData = Awaited<ReturnType<typeof loadOverview>> & { advice: WeatherAdvice[]; weatherOn: boolean; showBackup: boolean };

async function loadHome(db: ReturnType<typeof useSQLiteContext>): Promise<HomeData> {
  const today = todayISO();
  const overview = await loadOverview(db, today);
  const weather = await loadWeatherPrefs(db);
  const advice = weather.enabled ? (await refreshWeather(db)).advice : [];
  const [last, snooze] = await Promise.all([getSetting(db, KEYS.lastBackupAt), getSetting(db, KEYS.backupSnoozeUntil)]);
  const first = overview.vehicles.map((v) => v.vehicle.createdAt).sort()[0] ?? null;
  return { ...overview, advice, weatherOn: weather.enabled, showBackup: backupDue(last, first, snooze, new Date()) };
}

/** Inicio: lo que pide atención, el estado de cada vehículo, consejos del tiempo y atajos */
export default function Home() {
  const db = useSQLiteContext();
  const { isPremium } = useApp();
  const { data, reload } = useData(loadHome);
  const [refreshing, setRefreshing] = useState(false);
  const today = todayISO();
  const d = new Date();
  const subtitle = `${WEEKDAYS[d.getDay()][0].toUpperCase()}${WEEKDAYS[d.getDay()].slice(1)}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshWeather(db).catch(() => {});
    reload();
    setRefreshing(false);
  };

  if (!data) return <TabScreen title="Inicio" subtitle={subtitle}>{null}</TabScreen>;
  const vehicles = data.vehicles;
  const name = (id: string | null) => vehicles.find((v) => v.vehicle.id === id)?.vehicle.name;
  const attention = upcoming(data.agenda, today, 30);
  const one = vehicles.length === 1 ? vehicles[0].vehicle.id : undefined;
  const go = (pathname: '/mantenimiento' | '/repostaje' | '/gasto') => router.push({ pathname, params: one ? { vehiculo: one } : {} });
  const assistance = vehicles.filter((v) => v.insurance?.assistancePhone);

  return (
    <TabScreen title="Inicio" subtitle={subtitle} onRefresh={onRefresh} refreshing={refreshing}>
      {!vehicles.length ? (
        <EmptyState icon="car-sport-outline" title="Añade tu primer vehículo" text="Con una foto del permiso de circulación tendrás su plan de mantenimiento y la ITV en un minuto." actionLabel="Añadir vehículo" onAction={() => router.push('/vehiculo/editar')} />
      ) : (
        <>
          <View style={styles.actions}>
            <SmallButton label="Actualizar km" icon="speedometer-outline" onPress={() => router.push('/km')} />
            <SmallButton label="Mantenimiento" icon="construct-outline" onPress={() => go('/mantenimiento')} />
            <SmallButton label="Repostaje" icon="water-outline" onPress={() => go('/repostaje')} />
            <SmallButton label="Gasto" icon="receipt-outline" onPress={() => go('/gasto')} />
          </View>

          {data.advice.map((a) => (
            <Card key={a.key} title={a.title} icon={a.key.startsWith('lluvia') ? 'rainy-outline' : a.key === 'helada' ? 'snow-outline' : 'sunny-outline'} onPress={() => router.push('/tiempo')}>
              <Text style={styles.text}>{a.text}</Text>
            </Card>
          ))}

          <Section title="Pide atención" footer={attention.length ? undefined : 'Nada vencido ni para los próximos 30 días.'}>
            {attention.length ? (
              attention.slice(0, 8).map((a) => <AgendaRow key={a.id} item={a} today={today} vehicleName={vehicles.length > 1 ? name(a.vehicleId) : undefined} onPress={() => router.push(a.route as Href)} />)
            ) : (
              <View style={styles.allGood}>
                <Ionicons name="checkmark-circle" size={22} color={COLORS.success} />
                <Text style={styles.text}>Todo al día</Text>
              </View>
            )}
          </Section>

          <View style={styles.list}>
            {vehicles.map((o) => (
              <VehicleCard key={o.vehicle.id} o={o} today={today} onPress={() => router.push({ pathname: '/vehiculo/[id]', params: { id: o.vehicle.id } })} />
            ))}
          </View>

          {assistance.length > 0 && (
            <Section title="Asistencia en carretera">
              {assistance.map((o) => (
                <Row key={o.vehicle.id} icon="call-outline" label={`Llamar a ${o.insurance?.company ?? 'la asistencia'}`} description={`${o.vehicle.name} · ${o.insurance?.assistancePhone}`} onPress={() => Linking.openURL(`tel:${o.insurance!.assistancePhone!.replace(/\s/g, '')}`)} />
              ))}
            </Section>
          )}

          {data.showBackup && (
            <Card title="Haz una copia de seguridad" icon="cloud-upload-outline" onPress={() => router.push('/copia-seguridad')}>
              <Text style={styles.text}>Tu historial solo está en este móvil. Guarda una copia en Drive, iCloud o donde quieras.</Text>
              <SmallButton
                label="Ahora no"
                onPress={async () => {
                  await setSetting(db, KEYS.backupSnoozeUntil, new Date(`${addDays(today, 3)}T00:00:00`).toISOString());
                  reload();
                }}
              />
            </Card>
          )}

          {!data.weatherOn && vehicles.some((o) => o.vehicle.type === 'moto' || o.vehicle.type === 'ciclomotor') && (
            <Card title="Consejos según el tiempo" icon="rainy-outline" action={isPremium ? undefined : 'Premium'} onPress={() => router.push('/tiempo')}>
              <Text style={styles.text}>Te recordamos engrasar la cadena cuando ha llovido, y te avisamos de heladas y calor.</Text>
            </Card>
          )}
        </>
      )}
    </TabScreen>
  );
}

const styles = createStyles({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  text: { color: COLORS.text, fontSize: 15, lineHeight: 20 },
  list: { gap: SPACING.sm },
  allGood: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.md },
});
