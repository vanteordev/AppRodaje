import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { ChipGroup, Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { getInsurance, saveExpense, saveInsurance } from '@/db/records';
import { addMonths, todayISO } from '@/lib/dates';
import { formatMoney, parseMoney } from '@/lib/format';

const COVERAGES = [
  { value: 'terceros', label: 'Terceros' },
  { value: 'ampliado', label: 'Terceros ampliado' },
  { value: 'franquicia', label: 'Todo riesgo con franquicia' },
  { value: 'todo-riesgo', label: 'Todo riesgo' },
] as const;

/** Seguro: compañía, póliza, vencimiento, importe y teléfono de asistencia en carretera */
export default function InsuranceScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { vehiculo } = useLocalSearchParams<{ vehiculo: string }>();
  const [company, setCompany] = useState('');
  const [policy, setPolicy] = useState('');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [coverage, setCoverage] = useState<string | null>(null);
  const expiry = useDateField(null);

  useEffect(() => {
    getInsurance(db, vehiculo).then((i) => {
      if (!i) return;
      setCompany(i.company ?? '');
      setPolicy(i.policy ?? '');
      setAmount(i.amountCents != null ? (i.amountCents / 100).toFixed(2).replace('.', ',') : '');
      setPhone(i.assistancePhone ?? '');
      setCoverage(i.coverage);
      expiry.setIso(i.expiry);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, vehiculo]);

  const save = async (renewed: boolean) => {
    if (expiry.invalid) return;
    const cents = parseMoney(amount);
    let exp = expiry.iso;
    if (renewed && exp) {
      // Renovado: el gasto cuenta en los informes y el vencimiento pasa al año siguiente
      if (cents) await saveExpense(db, { vehicleId: vehiculo, date: todayISO(), category: 'seguro', amountCents: cents, km: null, serviceId: null, notes: company.trim() || 'Seguro' });
      exp = addMonths(exp, 12);
    }
    await saveInsurance(db, { vehicleId: vehiculo, company: company.trim() || null, policy: policy.trim() || null, expiry: exp, amountCents: cents, assistancePhone: phone.trim() || null, coverage });
    changed();
    router.back();
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Guardar" onPress={() => save(false)} />
          {expiry.iso && <PrimaryButton label="Lo he renovado: pasar al año que viene" variant="secondary" onPress={() => save(true)} />}
        </>
      }
    >
      <Field label="Compañía">
        <TextField value={company} onChangeText={setCompany} placeholder="Compañía" />
      </Field>
      <Field label="Número de póliza">
        <TextField value={policy} onChangeText={setPolicy} placeholder="Póliza" />
      </Field>
      <DateField label="Vencimiento" field={expiry} hint="Te avisamos 30 días antes: es buen momento para comparar precios." />
      <Field label="Importe anual (€)" hint={parseMoney(amount) != null ? `${formatMoney(parseMoney(amount))}. Al renovar, se apunta como gasto.` : undefined}>
        <TextField value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
      </Field>
      <Field label="Teléfono de asistencia en carretera" hint="Lo tendrás a un toque desde Inicio. Está en la póliza o en la tarjeta del seguro.">
        <TextField value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="900 000 000" />
      </Field>
      <Field label="Modalidad">
        <ChipGroup options={COVERAGES} value={coverage as (typeof COVERAGES)[number]['value'] | null} onChange={setCoverage} allowDeselect />
      </Field>
    </Screen>
  );
}
