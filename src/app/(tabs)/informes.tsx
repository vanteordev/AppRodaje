import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import { BarList, MonthBars } from '@/components/Charts';
import Card from '@/components/Card';
import EmptyState from '@/components/EmptyState';
import PrimaryButton from '@/components/PrimaryButton';
import SmallButton from '@/components/SmallButton';
import { StatGrid, StatTile } from '@/components/StatTile';
import TabScreen from '@/components/TabScreen';
import { ChipGroup } from '@/components/form';
import { useApp } from '@/context/App';
import { categoryLabel, listAllReadings, listExpenses, listFuel, listItv, listServices } from '@/db/records';
import { listVehicles } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatConsumption, formatMoney, formatNumber } from '@/lib/format';
import { shareCsv } from '@/lib/pdf/share';
import { movementsCsv, yearReport, yearsWithData, type ReportInput } from '@/lib/reports';
import { COLORS, createStyles } from '@/theme';

async function load(db: Parameters<Parameters<typeof useData>[0]>[0]) {
  const [vehicles, services, fuel, expenses, itv, readings] = await Promise.all([listVehicles(db, true), listServices(db), listFuel(db), listExpenses(db), listItv(db), listAllReadings(db)]);
  return { vehicles, all: { services, fuel, expenses, itv, readings } as ReportInput };
}

const filterInput = (all: ReportInput, vehicleId: string | null): ReportInput =>
  vehicleId
    ? {
        services: all.services.filter((x) => x.vehicleId === vehicleId),
        fuel: all.fuel.filter((x) => x.vehicleId === vehicleId),
        expenses: all.expenses.filter((x) => x.vehicleId === vehicleId),
        itv: all.itv.filter((x) => x.vehicleId === vehicleId),
        readings: all.readings.filter((x) => x.vehicleId === vehicleId),
      }
    : all;

/** Informes: cuánto cuesta cada vehículo (por categoría y por mes), coste por km y consumo */
export default function Reports() {
  const { isPremium, openPaywall } = useApp();
  const { data } = useData(load);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());

  if (!data) return <TabScreen title="Informes">{null}</TabScreen>;
  if (!data.vehicles.length)
    return (
      <TabScreen title="Informes">
        <EmptyState icon="stats-chart-outline" title="Sin datos todavía" text="Cuando apuntes mantenimientos, repostajes y gastos, aquí verás cuánto te cuesta cada vehículo." />
      </TabScreen>
    );

  const selected = vehicleId ?? (data.vehicles.length === 1 ? data.vehicles[0].id : null);
  const input = filterInput(data.all, selected);
  const years = yearsWithData(input, new Date().getFullYear());
  const r = yearReport(input, year);
  const v = data.vehicles.find((x) => x.id === selected);
  const electric = v?.fuel === 'electrico';

  const exportCsv = async () => {
    try {
      const name = v?.name ?? 'Todos';
      const csv = selected
        ? movementsCsv(input, name, categoryLabel)
        : data.vehicles
            .map((veh, i) => {
              const lines = movementsCsv(filterInput(data.all, veh.id), veh.name, categoryLabel).split('\n');
              return (i === 0 ? lines : lines.slice(1)).join('\n');
            })
            .join('\n');
      await shareCsv(`Rodaje-${name}`, csv);
    } catch {
      Alert.alert('No se ha podido exportar');
    }
  };

  return (
    <TabScreen title="Informes" subtitle={v ? v.name : 'Todos los vehículos'}>
      {data.vehicles.length > 1 && <ChipGroup options={[{ value: 'todos', label: 'Todos' }, ...data.vehicles.map((x) => ({ value: x.id, label: x.name }))]} value={selected ?? 'todos'} onChange={(x) => setVehicleId(!x || x === 'todos' ? null : x)} />}
      <ChipGroup options={years.map((y) => ({ value: String(y), label: String(y) }))} value={String(year)} onChange={(y) => y && setYear(Number(y))} />

      <StatGrid>
        <StatTile label={`gasto ${year}`} value={formatMoney(r.totalCents, true)} />
        <StatTile label="km recorridos" value={r.km != null ? formatNumber(r.km) : null} />
        {isPremium && <StatTile label="por km" value={r.costPerKm != null ? formatMoney(Math.round(r.costPerKm)) : null} />}
      </StatGrid>

      {isPremium ? (
        <>
          {r.byCategory.length > 0 && (
            <Card title="En qué se va el dinero" icon="pie-chart-outline">
              <BarList items={r.byCategory.map((c) => ({ label: categoryLabel(c.category), value: c.cents, text: formatMoney(c.cents, true) }))} />
            </Card>
          )}
          {r.totalCents > 0 && (
            <Card title="Por meses" icon="calendar-outline">
              <MonthBars values={r.byMonth} />
            </Card>
          )}
          {selected && (
            <Card title="Consumo" icon="water-outline">
              <Text style={styles.big}>{formatConsumption(r.consumption, electric)}</Text>
              <Text style={styles.small}>{r.consumption == null ? 'Apunta al menos dos repostajes con el depósito lleno para calcularlo.' : `Media de ${year} entre repostajes con el depósito lleno (${r.fills} repostajes).`}</Text>
            </Card>
          )}
        </>
      ) : (
        <Card title="Informes completos con premium" icon="stats-chart-outline" onPress={() => openPaywall('informes')}>
          <Text style={styles.small}>En qué se va el dinero, gasto por meses, coste por km y consumo real, de cada vehículo y de todos juntos.</Text>
        </Card>
      )}

      <PrimaryButton label="Exportar movimientos (CSV)" variant="secondary" icon="download-outline" onPress={exportCsv} />
      <Text style={styles.small}>El CSV se abre con Excel, Numbers o Google Sheets. Tus datos son tuyos: puedes exportarlos siempre, con o sin premium.</Text>
      {selected && <SmallButton label="Historial en PDF del vehículo" icon="document-text-outline" onPress={() => router.push({ pathname: '/vehiculo/[id]', params: { id: selected } })} />}
    </TabScreen>
  );
}

const styles = createStyles({
  big: { color: COLORS.text, fontSize: 28, fontWeight: '700' },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
