import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { ChipGroup, Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteObligation, listObligations, saveExpense, saveObligation } from '@/db/records';
import { addMonths, todayISO } from '@/lib/dates';
import { parseMoney } from '@/lib/format';
import type { Obligation } from '@/lib/types';

const KINDS = [
  { value: 'impuesto', label: 'Impuesto de circulación' },
  { value: 'v16', label: 'Revisar la baliza V16' },
  { value: 'otro', label: 'Otra' },
] as const;

const PERIODS = [
  { value: '0', label: 'Una vez' },
  { value: '6', label: 'Cada 6 meses' },
  { value: '12', label: 'Cada año' },
  { value: '24', label: 'Cada 2 años' },
] as const;

/** Fecha propia del vehículo: impuesto de circulación, revisar la V16, tarjeta de aparcamiento… */
export default function DateScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const params = useLocalSearchParams<{ vehiculo: string; id?: string; tipo?: string }>();
  const [kind, setKind] = useState<Obligation['kind']>((params.tipo as Obligation['kind']) ?? 'otro');
  const [name, setName] = useState(params.tipo === 'impuesto' ? 'Impuesto de circulación' : '');
  const [period, setPeriod] = useState<'0' | '6' | '12' | '24'>(params.tipo === 'impuesto' ? '12' : '0');
  const [amount, setAmount] = useState('');
  const due = useDateField(null);

  useEffect(() => {
    if (!params.id) return;
    listObligations(db, params.vehiculo).then((all) => {
      const o = all.find((x) => x.id === params.id);
      if (!o) return;
      setKind(o.kind);
      setName(o.name);
      setPeriod((String(o.periodMonths ?? 0) as '0') ?? '0');
      setAmount(o.amountCents != null ? (o.amountCents / 100).toFixed(2).replace('.', ',') : '');
      due.setIso(o.dueDate);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const pickKind = (k: Obligation['kind']) => {
    setKind(k);
    if (k === 'impuesto') {
      setName('Impuesto de circulación');
      setPeriod('12');
    } else if (k === 'v16') {
      setName('Revisar la baliza V16 (pilas o carga)');
      setPeriod('6');
    }
  };

  const save = async (paid = false) => {
    if (!name.trim() || !due.iso) return;
    const months = Number(period) || null;
    const cents = parseMoney(amount);
    let dueDate = due.iso;
    if (paid) {
      if (cents && kind === 'impuesto') await saveExpense(db, { vehicleId: params.vehiculo, date: todayISO(), category: 'impuesto', amountCents: cents, km: null, serviceId: null, notes: name.trim() });
      if (months) dueDate = addMonths(dueDate, months);
    }
    await saveObligation(db, { id: params.id, vehicleId: params.vehiculo, kind, name: name.trim(), dueDate, periodMonths: months, amountCents: cents });
    changed();
    router.back();
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Guardar" onPress={() => save(false)} />
          {params.id && Number(period) > 0 && <PrimaryButton label="Hecho: pasar a la próxima" variant="secondary" onPress={() => save(true)} />}
          {params.id && (
            <PrimaryButton
              label="Borrar"
              variant="secondary"
              onPress={async () => {
                await deleteObligation(db, params.id!);
                changed();
                router.back();
              }}
            />
          )}
        </>
      }
    >
      <Field label="Tipo">
        <ChipGroup options={KINDS} value={kind} onChange={(v) => v && pickKind(v)} />
      </Field>
      <Field label="Nombre" required>
        <TextField value={name} onChangeText={setName} placeholder="Qué hay que hacer" />
      </Field>
      <DateField label="Fecha" field={due} required hint={kind === 'impuesto' ? 'El periodo de pago lo fija tu ayuntamiento. Pon el primer día del plazo.' : undefined} />
      <Field label="Se repite">
        <ChipGroup options={PERIODS} value={period} onChange={(v) => v && setPeriod(v)} />
      </Field>
      {kind === 'impuesto' && (
        <Field label="Importe (€)" hint="Al marcarlo como hecho se apunta como gasto.">
          <TextField value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
        </Field>
      )}
    </Screen>
  );
}
