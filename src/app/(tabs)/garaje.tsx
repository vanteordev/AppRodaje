import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import EmptyState from '@/components/EmptyState';
import TabScreen from '@/components/TabScreen';
import { Row, Section } from '@/components/SettingsList';
import { LIGHT_TEXT, VehicleCard } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { loadOverview } from '@/db/overview';
import { listVehicles } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { todayISO } from '@/lib/dates';
import { FREE_VEHICLES } from '@/lib/subscription';
import { COLORS, createStyles, SPACING } from '@/theme';

/** Garaje: todos los vehículos con su semáforo, y los vendidos o archivados */
export default function Garage() {
  const { isPremium, openPaywall } = useApp();
  const { data } = useData(async (db) => ({ overview: await loadOverview(db, todayISO()), archived: (await listVehicles(db, true)).filter((v) => v.archived) }));
  const today = todayISO();

  const add = () => {
    if (!isPremium && (data?.overview.vehicles.length ?? 0) >= FREE_VEHICLES) openPaywall('vehiculos');
    else router.push('/vehiculo/editar');
  };

  const addButton = (
    <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Añadir vehículo" hitSlop={10} style={styles.add}>
      <Ionicons name="add" size={26} color={COLORS.primary} />
    </Pressable>
  );

  const vehicles = data?.overview.vehicles ?? [];
  const counts = { rojo: vehicles.filter((v) => v.light === 'rojo').length, ambar: vehicles.filter((v) => v.light === 'ambar').length };
  const subtitle = !vehicles.length ? undefined : counts.rojo ? `${LIGHT_TEXT.rojo} en ${counts.rojo} ${counts.rojo === 1 ? 'vehículo' : 'vehículos'}` : counts.ambar ? `${LIGHT_TEXT.ambar} en ${counts.ambar} ${counts.ambar === 1 ? 'vehículo' : 'vehículos'}` : LIGHT_TEXT.verde;

  return (
    <TabScreen title="Garaje" subtitle={subtitle} right={addButton}>
      {data && !vehicles.length && (
        <EmptyState icon="car-sport-outline" title="Tu garaje está vacío" text="Añade tus coches y motos. Con la foto del permiso de circulación se rellenan solos." actionLabel="Añadir vehículo" onAction={add} />
      )}
      <View style={styles.list}>
        {vehicles.map((o) => (
          <VehicleCard key={o.vehicle.id} o={o} today={today} onPress={() => router.push({ pathname: '/vehiculo/[id]', params: { id: o.vehicle.id } })} />
        ))}
      </View>
      {vehicles.length > 0 && !isPremium && vehicles.length >= FREE_VEHICLES && (
        <Text style={styles.hint}>La versión gratuita incluye {FREE_VEHICLES} vehículo. Con premium puedes añadir todos los que tengas.</Text>
      )}
      {!!data?.archived.length && (
        <Section title="Vendidos o archivados">
          {data.archived.map((v) => (
            <Row key={v.id} icon="archive-outline" label={v.name} description={[v.brand, v.model, v.plate].filter(Boolean).join(' · ')} onPress={() => router.push({ pathname: '/vehiculo/[id]', params: { id: v.id } })} />
          ))}
        </Section>
      )}
    </TabScreen>
  );
}

const styles = createStyles({
  list: { gap: SPACING.sm },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.fill },
  hint: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingHorizontal: SPACING.md },
});
