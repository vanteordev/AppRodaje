import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { Field, SectionTitle, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { getInsurance, saveInsurance, saveItv } from '@/db/records';
import { getVehicle, listTasks, setTaskLast, setVehicleField } from '@/db/vehicles';
import { parseUserDate, toUserDate } from '@/lib/dates';
import { parseKm } from '@/lib/format';
import { itvRuleText, nextAfterPass } from '@/lib/rules/itv';
import { intervalText } from '@/lib/rules/plan';
import type { Task, Vehicle } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

type Last = { date: string; km: string };

/**
 * Puesta al día tras dar de alta un vehículo: cuándo se hizo cada tarea por última vez, la última ITV
 * y el seguro. Todo es opcional: lo que no se sepa se puede completar después.
 */
export default function CatchUp() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { id, primero } = useLocalSearchParams<{ id: string; primero?: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [last, setLast] = useState<Record<string, Last>>({});
  const lastItv = useDateField(null);
  const nextItv = useDateField(null);
  const insExpiry = useDateField(null);
  const [insPhone, setInsPhone] = useState('');
  const [insCompany, setInsCompany] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const v = await getVehicle(db, id);
      const t = await listTasks(db, id, true);
      setVehicle(v);
      setTasks(t);
      setLast(Object.fromEntries(t.map((x) => [x.id, { date: toUserDate(x.lastDate), km: x.lastKm?.toString() ?? '' }])));
    })();
  }, [db, id]);

  const save = async () => {
    if (!vehicle) return;
    setSaving(true);
    try {
      for (const t of tasks) {
        const l = last[t.id];
        if (!l) continue;
        const date = parseUserDate(l.date);
        const km = parseKm(l.km);
        if (date !== t.lastDate || km !== t.lastKm) await setTaskLast(db, t.id, date, km);
      }
      if (lastItv.iso) await saveItv(db, { vehicleId: vehicle.id, date: lastItv.iso, result: 'favorable', station: null, defects: null, costCents: null, nextDue: nextItv.iso ?? nextAfterPass(vehicle, lastItv.iso, null) });
      else if (nextItv.iso) await setVehicleField(db, vehicle.id, 'itv_next_override', nextItv.iso);
      if (insExpiry.iso || insPhone.trim() || insCompany.trim()) {
        const prev = await getInsurance(db, vehicle.id);
        await saveInsurance(db, { vehicleId: vehicle.id, company: insCompany.trim() || prev?.company || null, policy: prev?.policy ?? null, expiry: insExpiry.iso ?? prev?.expiry ?? null, amountCents: prev?.amountCents ?? null, assistancePhone: insPhone.trim() || prev?.assistancePhone || null, coverage: prev?.coverage ?? null });
      }
      changed();
      if (primero) router.replace('/permisos');
      else router.replace({ pathname: '/vehiculo/[id]', params: { id: vehicle.id } });
    } finally {
      setSaving(false);
    }
  };

  if (!vehicle) return null;
  return (
    <Screen footer={<PrimaryButton label="Guardar y seguir" onPress={save} loading={saving} />}>
      <Text style={styles.title}>Pon al día {vehicle.name}</Text>
      <Text style={styles.text}>Rellena lo que sepas. Con eso calculamos qué toca y cuándo. Lo que no sepas, déjalo en blanco: podrás completarlo después desde la ficha.</Text>

      <SectionTitle>ITV</SectionTitle>
      <Notice>{itvRuleText(vehicle)}</Notice>
      <DateField label="Fecha de la última ITV favorable" field={lastItv} />
      <DateField label="Próxima ITV según la tarjeta o la pegatina" field={nextItv} hint="Si la sabes, manda sobre el cálculo." />

      <SectionTitle>Seguro</SectionTitle>
      <Field label="Compañía">
        <TextField value={insCompany} onChangeText={setInsCompany} placeholder="Compañía" />
      </Field>
      <DateField label="Vencimiento de la póliza" field={insExpiry} />
      <Field label="Teléfono de asistencia en carretera" hint="Lo tendrás a un toque desde Inicio.">
        <TextField value={insPhone} onChangeText={setInsPhone} keyboardType="phone-pad" placeholder="900 000 000" />
      </Field>

      <SectionTitle>¿Cuándo se hizo por última vez?</SectionTitle>
      {tasks.map((t) => (
        <View key={t.id} style={styles.task}>
          <Text style={styles.taskName}>{t.name}</Text>
          <Text style={styles.taskInterval}>{intervalText(t.intervalKm, t.intervalMonths)}</Text>
          <View style={styles.two}>
            <TextField
              value={last[t.id]?.date ?? ''}
              onChangeText={(v) => setLast((x) => ({ ...x, [t.id]: { ...x[t.id], date: v } }))}
              placeholder="dd/mm/aaaa"
              keyboardType="numbers-and-punctuation"
              style={[styles.input, styles.flex]}
              accessibilityLabel={`${t.name}: fecha`}
            />
            {t.intervalKm != null && (
              <TextField
                value={last[t.id]?.km ?? ''}
                onChangeText={(v) => setLast((x) => ({ ...x, [t.id]: { ...x[t.id], km: v } }))}
                placeholder="km"
                keyboardType="number-pad"
                style={[styles.input, styles.flex]}
                accessibilityLabel={`${t.name}: km`}
              />
            )}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = createStyles({
  title: { color: COLORS.text, fontSize: 22, fontWeight: '700' },
  text: { color: COLORS.textMuted, fontSize: 15, lineHeight: 21 },
  task: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, gap: 6 },
  taskName: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
  taskInterval: { color: COLORS.textMuted, fontSize: 13 },
  two: { flexDirection: 'row', gap: SPACING.sm },
  input: { backgroundColor: COLORS.background },
  flex: { flex: 1 },
});
