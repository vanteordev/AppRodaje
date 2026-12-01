import { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import VehiclePicker from '@/components/VehiclePicker';
import { Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteFuel, listFuel, listReadings, saveFuel } from '@/db/records';
import { listVehicles } from '@/db/vehicles';
import { todayISO } from '@/lib/dates';
import { formatKm, formatMoney, formatNumber, parseDecimal, parseKm, parseMoney } from '@/lib/format';
import { checkReading, kmNow } from '@/lib/rules/odometer';
import type { Vehicle } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Repostaje o recarga: con el depósito lleno se calcula el consumo real */
export default function FuelScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const params = useLocalSearchParams<{ id?: string; vehiculo?: string }>();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(params.vehiculo ?? null);
  const date = useDateField(todayISO());
  const [km, setKm] = useState('');
  const [qty, setQty] = useState('');
  const [total, setTotal] = useState('');
  const [full, setFull] = useState(true);
  const [notes, setNotes] = useState('');
  const [kmHint, setKmHint] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const vs = await listVehicles(db);
      setVehicles(vs);
      if (!vehicleId && vs.length === 1) setVehicleId(vs[0].id);
      if (params.id) {
        const f = (await listFuel(db)).find((x) => x.id === params.id);
        if (f) {
          setVehicleId(f.vehicleId);
          date.setIso(f.date);
          setKm(String(f.km));
          setQty(String(f.quantity).replace('.', ','));
          setTotal(f.totalCents != null ? (f.totalCents / 100).toFixed(2).replace('.', ',') : '');
          setFull(f.full);
          setNotes(f.notes ?? '');
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  useEffect(() => {
    if (!vehicleId) return;
    listReadings(db, vehicleId).then((r) => {
      const now = kmNow(r, todayISO());
      setKmHint(now.estimated != null ? `Ahora: ${formatKm(now.estimated)}` : undefined);
    });
  }, [db, vehicleId]);

  const v = vehicles.find((x) => x.id === vehicleId);
  const electric = v?.fuel === 'electrico';
  const unit = electric ? 'kWh' : 'litros';
  const q = parseDecimal(qty);
  const t = parseMoney(total);

  const save = async () => {
    if (!vehicleId || !date.iso) return Alert.alert('Elige el vehículo y la fecha');
    const k = parseKm(km);
    if (k == null) return setError('Escribe los km del cuentakilómetros: sirven para el consumo.');
    if (!q) return setError(`Escribe los ${unit}.`);
    const readings = (await listReadings(db, vehicleId)).filter((r) => r.id !== `fuel-${params.id}`);
    const check = checkReading(readings, date.iso, k);
    if (!check.ok) return setError(check.error);
    await saveFuel(db, { id: params.id, vehicleId, date: date.iso, km: k, quantity: q, totalCents: t, full, notes: notes.trim() || null });
    changed();
    router.back();
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Guardar repostaje" onPress={save} />
          {params.id && (
            <PrimaryButton
              label="Borrar"
              variant="secondary"
              onPress={async () => {
                await deleteFuel(db, params.id!);
                changed();
                router.back();
              }}
            />
          )}
        </>
      }
    >
      <VehiclePicker vehicles={vehicles} value={vehicleId} onChange={setVehicleId} />
      <DateField label="Fecha" field={date} quick required />
      <Field label="Km" hint={kmHint} required error={error}>
        <TextField value={km} onChangeText={setKm} keyboardType="number-pad" placeholder="Km del cuentakilómetros" hasError={!!error} />
      </Field>
      <View style={styles.two}>
        <View style={{ flex: 1 }}>
          <Field label={electric ? 'kWh' : 'Litros'} required>
            <TextField value={qty} onChangeText={setQty} keyboardType="decimal-pad" placeholder="40,5" />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Importe (€)">
            <TextField value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="65,00" />
          </Field>
        </View>
      </View>
      {q && t ? <Text style={styles.small}>Sale a {formatMoney(Math.round(t / q))} el {electric ? 'kWh' : 'litro'} ({formatNumber(t / 100 / q, 3)} €).</Text> : null}
      <View style={styles.switchLine}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{electric ? 'Carga completa' : 'Depósito lleno'}</Text>
          <Text style={styles.small}>El consumo se calcula entre dos repostajes llenos, contando lo que echas entre medias.</Text>
        </View>
        <Switch value={full} onValueChange={setFull} accessibilityLabel="Depósito lleno" />
      </View>
      <Field label="Notas">
        <TextField value={notes} onChangeText={setNotes} placeholder="Gasolinera, tipo de combustible…" />
      </Field>
    </Screen>
  );
}

const styles = createStyles({
  two: { flexDirection: 'row', gap: SPACING.sm },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  label: { color: COLORS.text, fontSize: 17 },
  switchLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md },
});
