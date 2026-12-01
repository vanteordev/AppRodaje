import { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { router, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import EmptyState from '@/components/EmptyState';
import TabScreen from '@/components/TabScreen';
import { Row, Section } from '@/components/SettingsList';
import { ChipGroup } from '@/components/form';
import { categoryLabel, listExpenses, listFuel, listItv, listServices } from '@/db/records';
import { listVehicles } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatDate, formatMonth } from '@/lib/dates';
import { formatKm, formatMoney, formatNumber } from '@/lib/format';
import type { IconName } from '@/components/SettingsList';
import { COLORS, createStyles } from '@/theme';

type Kind = 'todo' | 'mantenimiento' | 'repostaje' | 'gasto' | 'itv';
type Item = { key: string; kind: Exclude<Kind, 'todo'>; date: string; vehicleId: string; icon: IconName; title: string; sub: string; cents: number; href: Href };

async function load(db: Parameters<Parameters<typeof useData>[0]>[0]) {
  const [vehicles, services, fuel, expenses, itv] = await Promise.all([listVehicles(db, true), listServices(db), listFuel(db), listExpenses(db), listItv(db)]);
  const unit = (vid: string) => (vehicles.find((v) => v.id === vid)?.fuel === 'electrico' ? 'kWh' : 'l');
  const items: Item[] = [
    ...services.map((s) => ({ key: `s${s.id}`, kind: 'mantenimiento' as const, date: s.date, vehicleId: s.vehicleId, icon: 'construct-outline' as IconName, cents: s.totalCents ?? 0, title: s.taskNames.join(', ') || s.notes || 'Mantenimiento', sub: [s.km != null ? formatKm(s.km) : null, s.totalCents != null ? formatMoney(s.totalCents) : null].filter(Boolean).join(' · '), href: { pathname: '/mantenimiento', params: { id: s.id, vehiculo: s.vehicleId } } as Href })),
    ...fuel.map((f) => ({ key: `f${f.id}`, kind: 'repostaje' as const, date: f.date, vehicleId: f.vehicleId, icon: 'water-outline' as IconName, cents: f.totalCents ?? 0, title: `Repostaje de ${formatNumber(f.quantity, 1)} ${unit(f.vehicleId)}`, sub: [formatKm(f.km), f.totalCents != null ? formatMoney(f.totalCents) : null].filter(Boolean).join(' · '), href: { pathname: '/repostaje', params: { id: f.id, vehiculo: f.vehicleId } } as Href })),
    ...expenses.map((e) => ({ key: `e${e.id}`, kind: 'gasto' as const, date: e.date, vehicleId: e.vehicleId, icon: 'receipt-outline' as IconName, cents: e.amountCents, title: [categoryLabel(e.category), e.notes].filter(Boolean).join(': '), sub: formatMoney(e.amountCents), href: { pathname: '/gasto', params: { id: e.id, vehiculo: e.vehicleId } } as Href })),
    ...itv.map((i) => ({ key: `i${i.id}`, kind: 'itv' as const, date: i.date, vehicleId: i.vehicleId, icon: 'clipboard-outline' as IconName, cents: i.costCents ?? 0, title: `ITV ${i.result}`, sub: [i.station, i.costCents != null ? formatMoney(i.costCents) : null].filter(Boolean).join(' · '), href: { pathname: '/itv', params: { id: i.id, vehiculo: i.vehicleId } } as Href })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { vehicles, items };
}

/** Historial: todos los mantenimientos, repostajes, gastos e ITV, por meses y con filtros */
export default function History() {
  const { data } = useData(load);
  const [kind, setKind] = useState<Kind>('todo');
  const [vehicle, setVehicle] = useState<string>('todos');

  const add = () => {
    const one = data?.vehicles.filter((v) => !v.archived);
    const params = one?.length === 1 ? { vehiculo: one[0].id } : vehicle !== 'todos' ? { vehiculo: vehicle } : {};
    Alert.alert('Añadir', undefined, [
      { text: 'Mantenimiento o reparación', onPress: () => router.push({ pathname: '/mantenimiento', params }) },
      { text: 'Repostaje o recarga', onPress: () => router.push({ pathname: '/repostaje', params }) },
      { text: 'Otro gasto', onPress: () => router.push({ pathname: '/gasto', params }) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const right = (
    <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Añadir" hitSlop={10} style={styles.add}>
      <Ionicons name="add" size={26} color={COLORS.primary} />
    </Pressable>
  );

  if (!data) return <TabScreen title="Historial">{null}</TabScreen>;
  const name = (id: string) => data.vehicles.find((v) => v.id === id)?.name ?? '';
  const items = data.items.filter((i) => (kind === 'todo' || i.kind === kind) && (vehicle === 'todos' || i.vehicleId === vehicle));
  const months = new Map<string, Item[]>();
  for (const i of items) {
    const k = i.date.slice(0, 7);
    months.set(k, [...(months.get(k) ?? []), i]);
  }

  return (
    <TabScreen title="Historial" right={data.vehicles.length ? right : undefined}>
      {data.vehicles.length > 1 && <ChipGroup options={[{ value: 'todos', label: 'Todos' }, ...data.vehicles.map((v) => ({ value: v.id, label: v.name }))]} value={vehicle} onChange={(v) => setVehicle(v ?? 'todos')} />}
      <ChipGroup
        options={[
          { value: 'todo', label: 'Todo' },
          { value: 'mantenimiento', label: 'Taller' },
          { value: 'repostaje', label: 'Repostajes' },
          { value: 'gasto', label: 'Gastos' },
          { value: 'itv', label: 'ITV' },
        ]}
        value={kind}
        onChange={(v) => setKind(v ?? 'todo')}
      />
      {!items.length && <EmptyState icon="time-outline" title="Nada por aquí todavía" text="Apunta los mantenimientos, repostajes y gastos para tener el historial completo y saber cuánto te cuesta cada vehículo." actionLabel={data.vehicles.length ? 'Añadir' : undefined} onAction={data.vehicles.length ? add : undefined} />}
      {[...months.entries()].map(([m, list]) => {
        const total = list.reduce((a, i) => a + i.cents, 0);
        return (
          <Section key={m} title={`${formatMonth(`${m}-01`)}${total ? ` · ${formatMoney(total)}` : ''}`}>
            {list.map((i) => (
              <Row key={i.key} icon={i.icon} label={i.title} description={[formatDate(i.date), data.vehicles.length > 1 ? name(i.vehicleId) : null, i.sub].filter(Boolean).join(' · ')} onPress={() => router.push(i.href)} />
            ))}
          </Section>
        );
      })}
      {items.length > 0 && <Text style={styles.small}>Toca un registro para verlo, cambiarlo o añadir la factura.</Text>}
    </TabScreen>
  );
}

const styles = createStyles({
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.fill },
  small: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center' },
});
