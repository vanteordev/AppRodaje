import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { ChipGroup, Field, TextField } from '@/components/form';
import { useApp } from '@/context/App';
import { addCustomTask } from '@/db/vehicles';
import { parseDecimal, parseKm } from '@/lib/format';

/** Tarea propia (lo que el plan base no trae: engrasar el embrague, revisar el remolque…) */
export default function NewTask() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { vehiculo } = useLocalSearchParams<{ vehiculo: string }>();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cambio' | 'revision'>('revision');
  const [km, setKm] = useState('');
  const [months, setMonths] = useState('');
  const [tried, setTried] = useState(false);
  const nameError = tried && !name.trim() ? 'Escribe qué hay que hacer.' : null;
  const intervalError = tried && !parseKm(km) && !parseDecimal(months) ? 'Escribe cada cuántos km, cada cuántos meses o los dos.' : null;

  const save = async () => {
    setTried(true);
    if (!name.trim() || (!parseKm(km) && !parseDecimal(months))) return;
    const id = await addCustomTask(db, vehiculo, name.trim(), kind, parseKm(km) || null, parseDecimal(months) || null);
    changed();
    router.replace({ pathname: '/tarea/[id]', params: { id } });
  };

  return (
    <Screen footer={<PrimaryButton label="Guardar tarea" onPress={save} />}>
      <Field label="Qué hay que hacer" required error={nameError}>
        <TextField value={name} onChangeText={setName} placeholder="Revisar el enganche del remolque" hasError={!!nameError} />
      </Field>
      <Field label="Tipo">
        <ChipGroup
          options={[
            { value: 'revision', label: 'Revisar' },
            { value: 'cambio', label: 'Cambiar' },
          ]}
          value={kind}
          onChange={(v) => v && setKind(v)}
        />
      </Field>
      <Field label="Cada (km)" error={intervalError}>
        <TextField value={km} onChangeText={setKm} keyboardType="number-pad" placeholder="10000" />
      </Field>
      <Field label="Cada (meses)" hint="Lo que antes llegue.">
        <TextField value={months} onChangeText={setMonths} keyboardType="decimal-pad" placeholder="12" />
      </Field>
    </Screen>
  );
}
