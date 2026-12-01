import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import FileStrip from '@/components/FileStrip';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import VehiclePicker from '@/components/VehiclePicker';
import { ChipGroup, Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteExpense, EXPENSE_CATEGORIES, listExpenses, saveExpense } from '@/db/records';
import { listVehicles } from '@/db/vehicles';
import { todayISO } from '@/lib/dates';
import { formatMoney, parseKm, parseMoney } from '@/lib/format';
import type { ExpenseCategory, Vehicle } from '@/lib/types';

/** Gasto: seguro, impuesto, neumáticos, aparcamiento, lavado, multas… (los mantenimientos y repostajes van aparte) */
export default function ExpenseScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const params = useLocalSearchParams<{ id?: string; vehiculo?: string }>();
  const [id, setId] = useState(params.id);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(params.vehiculo ?? null);
  const [category, setCategory] = useState<ExpenseCategory>('reparacion');
  const [amount, setAmount] = useState('');
  const [km, setKm] = useState('');
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);
  const date = useDateField(todayISO());

  useEffect(() => {
    (async () => {
      const vs = await listVehicles(db);
      setVehicles(vs);
      if (!vehicleId && vs.length === 1) setVehicleId(vs[0].id);
      if (params.id) {
        const e = (await listExpenses(db)).find((x) => x.id === params.id);
        if (e) {
          setVehicleId(e.vehicleId);
          setCategory(e.category);
          setAmount((e.amountCents / 100).toFixed(2).replace('.', ','));
          setKm(e.km?.toString() ?? '');
          setNotes(e.notes ?? '');
          date.setIso(e.date);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const cents = parseMoney(amount);
  const amountError = tried && cents == null ? 'Escribe el importe.' : null;

  const save = async () => {
    setTried(true);
    if (!vehicleId || !date.iso) return Alert.alert('Elige el vehículo y la fecha');
    if (cents == null) return;
    const newId = await saveExpense(db, { id, vehicleId, date: date.iso, category, amountCents: cents, km: parseKm(km), serviceId: null, notes: notes.trim() || null });
    changed();
    if (!id) {
      setId(newId);
      Alert.alert('Gasto guardado', 'Si quieres, añade ahora la foto del tique o la factura.');
    } else router.back();
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label={id ? 'Guardar' : 'Guardar gasto'} onPress={save} />
          {id && (
            <PrimaryButton
              label="Borrar"
              variant="secondary"
              onPress={async () => {
                await deleteExpense(db, id);
                changed();
                router.back();
              }}
            />
          )}
        </>
      }
    >
      <VehiclePicker vehicles={vehicles} value={vehicleId} onChange={setVehicleId} />
      <Field label="Tipo de gasto" hint="Los mantenimientos y repostajes se apuntan en su sitio para que cuenten en el plan y en el consumo.">
        <ChipGroup options={EXPENSE_CATEGORIES.filter((c) => c.value !== 'mantenimiento' && c.value !== 'combustible')} value={category} onChange={(v) => v && setCategory(v)} />
      </Field>
      <Field label="Importe (€)" required error={amountError} hint={cents != null ? formatMoney(cents) : undefined}>
        <TextField value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" hasError={!!amountError} />
      </Field>
      <DateField label="Fecha" field={date} quick required />
      <Field label="Km (opcional)">
        <TextField value={km} onChangeText={setKm} keyboardType="number-pad" placeholder="km" />
      </Field>
      <Field label="Concepto">
        <TextField value={notes} onChangeText={setNotes} placeholder="Qué fue" />
      </Field>
      {id && <FileStrip ownerType="expense" ownerId={id} title="Tique o factura" />}
    </Screen>
  );
}
