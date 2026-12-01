import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import FileStrip from '@/components/FileStrip';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { ChipGroup, Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteItv, listItv, saveItv } from '@/db/records';
import { getVehicle } from '@/db/vehicles';
import { addMonths, formatDate, todayISO } from '@/lib/dates';
import { parseMoney } from '@/lib/format';
import { ITV_REINSPECTION_MONTHS, itvStatus, nextAfterPass } from '@/lib/rules/itv';
import type { ItvResult, Vehicle } from '@/lib/types';
import { COLORS, createStyles } from '@/theme';

/** Apuntar el resultado de una ITV. La siguiente se calcula (o se escribe la de la tarjeta). */
export default function ItvScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const params = useLocalSearchParams<{ vehiculo: string; id?: string }>();
  const [id, setId] = useState(params.id);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [previousDue, setPreviousDue] = useState<string | null>(null);
  const [result, setResult] = useState<ItvResult>('favorable');
  const [station, setStation] = useState('');
  const [defects, setDefects] = useState('');
  const [cost, setCost] = useState('');
  const date = useDateField(todayISO());
  const next = useDateField(null);

  useEffect(() => {
    (async () => {
      const v = await getVehicle(db, params.vehiculo);
      setVehicle(v);
      const records = await listItv(db, params.vehiculo);
      const others = records.filter((r) => r.id !== params.id);
      if (v) {
        const s = itvStatus({ ...v, itvNextOverride: v.itvNextOverride }, others, todayISO());
        if ('due' in s) setPreviousDue(s.due);
      }
      const r = records.find((x) => x.id === params.id);
      if (r) {
        setResult(r.result);
        setStation(r.station ?? '');
        setDefects(r.defects ?? '');
        setCost(r.costCents != null ? (r.costCents / 100).toFixed(2).replace('.', ',') : '');
        date.setIso(r.date);
        next.setIso(r.nextDue);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const computed = vehicle && date.iso && result === 'favorable' ? nextAfterPass(vehicle, date.iso, previousDue) : null;

  const save = async () => {
    if (!vehicle || !date.iso || next.invalid) return;
    const nextDue = result === 'favorable' ? (next.iso ?? computed) : null;
    const newId = await saveItv(db, { id, vehicleId: vehicle.id, date: date.iso, result, station: station.trim() || null, defects: defects.trim() || null, costCents: parseMoney(cost), nextDue });
    changed();
    if (!id) {
      setId(newId);
      Alert.alert('ITV guardada', result === 'favorable' ? `Próxima: ${formatDate(nextDue)}. Si quieres, añade la foto del informe.` : `Tienes hasta el ${formatDate(addMonths(date.iso, ITV_REINSPECTION_MONTHS))} para volver. Te lo recordaremos.`);
    } else router.back();
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label={id ? 'Guardar' : 'Guardar resultado'} onPress={save} />
          {id && (
            <PrimaryButton
              label="Borrar"
              variant="secondary"
              onPress={async () => {
                await deleteItv(db, id);
                changed();
                router.back();
              }}
            />
          )}
        </>
      }
    >
      <DateField label="Fecha de la inspección" field={date} quick required />
      <Field label="Resultado">
        <ChipGroup
          options={[
            { value: 'favorable', label: 'Favorable' },
            { value: 'desfavorable', label: 'Desfavorable' },
            { value: 'negativa', label: 'Negativa' },
          ]}
          value={result}
          onChange={(v) => v && setResult(v)}
        />
      </Field>
      {result === 'favorable' ? (
        <>
          {computed && <Text style={styles.text}>Próxima calculada: {formatDate(computed)}.</Text>}
          {previousDue && date.iso && date.iso < previousDue && <Text style={styles.small}>Como la has pasado antes de que venciera ({formatDate(previousDue)}), dentro de los 30 días previos la siguiente se cuenta desde el vencimiento.</Text>}
          <DateField label="Próxima ITV según la tarjeta (opcional)" field={next} hint="Si la estación puso otra fecha, escríbela: manda sobre el cálculo." />
        </>
      ) : (
        <Notice variant="danger">
          {result === 'negativa'
            ? `Con una ITV negativa el vehículo no puede circular: hay que repararlo y llevarlo por otros medios. Tienes ${ITV_REINSPECTION_MONTHS} meses para volver.`
            : `Con una ITV desfavorable solo puedes circular para ir al taller y volver a la estación. Tienes ${ITV_REINSPECTION_MONTHS} meses para volver.`}
        </Notice>
      )}
      <Field label="Estación">
        <TextField value={station} onChangeText={setStation} placeholder="Estación de ITV" />
      </Field>
      <Field label="Defectos anotados">
        <TextField value={defects} onChangeText={setDefects} placeholder="Defectos leves o graves del informe" multiline style={{ minHeight: 70, paddingTop: 10 }} />
      </Field>
      <Field label="Coste (€)">
        <TextField value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="0,00" />
      </Field>
      {id && <FileStrip ownerType="itv" ownerId={id} title="Informe y pegatina" />}
    </Screen>
  );
}

const styles = createStyles({
  text: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
