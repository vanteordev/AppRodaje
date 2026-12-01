import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Card from '@/components/Card';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { Row, Section, SwitchRow } from '@/components/SettingsList';
import { Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { StatePill } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { listReadings, servicesForTask } from '@/db/records';
import { deleteTask, getTask, getVehicle, resetTask, setTaskActive, setTaskLast, updateTaskInterval } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatDate, todayISO } from '@/lib/dates';
import { formatKm, parseDecimal, parseKm } from '@/lib/format';
import { kmNow } from '@/lib/rules/odometer';
import { intervalText, templateFor } from '@/lib/rules/plan';
import { dueText, taskStatus } from '@/lib/rules/status';
import { COLORS, createStyles, SPACING } from '@/theme';

async function load(db: ReturnType<typeof useSQLiteContext>, id: string) {
  const task = await getTask(db, id);
  if (!task) return null;
  const vehicle = await getVehicle(db, task.vehicleId);
  if (!vehicle) return null;
  const readings = await listReadings(db, vehicle.id);
  const km = kmNow(readings, todayISO());
  const first = [...readings].sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  const baseline = { date: vehicle.purchaseDate ?? first?.date ?? null, km: vehicle.purchaseKm ?? first?.km ?? null };
  const status = taskStatus(task, km, todayISO(), task.lastDate || task.lastKm != null ? undefined : baseline);
  return { task, vehicle, km, status, template: templateFor(vehicle, task.key), services: await servicesForTask(db, id) };
}

type Data = NonNullable<Awaited<ReturnType<typeof load>>>;

/** Una tarea del plan: estado, por qué se hace, fuente, intervalo editable y cuándo se hizo */
export default function TaskScreen() {
  const nav = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useData((d) => load(d, id), [id]);

  useEffect(() => {
    if (data) nav.setOptions({ title: data.vehicle.name });
  }, [data, nav]);

  if (!data) return null;
  // La clave vuelve a crear el formulario cuando cambian los datos guardados
  const t = data.task;
  return <TaskBody key={`${t.id}-${t.intervalKm}-${t.intervalMonths}-${t.lastDate}-${t.lastKm}-${t.active}`} data={data} reload={reload} />;
}

function TaskBody({ data, reload }: { data: Data; reload: () => void }) {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { task, vehicle, status, template } = data;
  const [kmText, setKmText] = useState(task.intervalKm?.toString() ?? '');
  const [monthsText, setMonthsText] = useState(task.intervalMonths?.toString().replace('.', ',') ?? '');
  const [lastKm, setLastKm] = useState(task.lastKm?.toString() ?? '');
  const lastDate = useDateField(task.lastDate);
  const [editing, setEditing] = useState(false);
  const today = todayISO();

  const saveInterval = async () => {
    const km = parseKm(kmText);
    const months = parseDecimal(monthsText);
    if (!km && !months) return Alert.alert('Falta el intervalo', 'Escribe los km, los meses o los dos.');
    await updateTaskInterval(db, task.id, km || null, months || null);
    setEditing(false);
    reload();
    changed();
  };

  const saveLast = async () => {
    if (lastDate.invalid) return;
    await setTaskLast(db, task.id, lastDate.iso, parseKm(lastKm));
    reload();
    changed();
  };

  return (
    <Screen>
      <View style={{ gap: SPACING.sm }}>
        <Text style={styles.title}>{task.name}</Text>
        <StatePill state={status.state} />
        <Text style={styles.due}>{dueText(status, today)}</Text>
        {status.byEstimate && <Text style={styles.small}>Calculado con los km estimados. Actualiza los km para afinarlo.</Text>}
      </View>

      <PrimaryButton label="Apuntar que se ha hecho" icon="checkmark" onPress={() => router.push({ pathname: '/mantenimiento', params: { vehiculo: vehicle.id, tarea: task.id } })} />

      {template?.warning && <Notice variant="danger">{template.warning}</Notice>}
      {template && (
        <Card title="Por qué se hace" icon="information-circle-outline">
          <Text style={styles.text}>{template.why}</Text>
          {template.weather === 'lluvia' && <Text style={styles.small}>Si activas los consejos según el tiempo, te lo recordamos cuando haya llovido.</Text>}
          <Text style={styles.small}>Fuente: {template.source}</Text>
        </Card>
      )}

      <Section title="Intervalo" footer={task.custom ? 'Intervalo cambiado por ti (según tu manual).' : 'Intervalo orientativo del plan base. El de tu manual manda.'}>
        <Row icon="repeat-outline" label={intervalText(task.intervalKm, task.intervalMonths)} onPress={() => setEditing((e) => !e)} />
      </Section>
      {editing && (
        <View style={styles.editBox}>
          <View style={styles.two}>
            <View style={{ flex: 1 }}>
              <Field label="Cada (km)">
                <TextField value={kmText} onChangeText={setKmText} keyboardType="number-pad" placeholder="15000" />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Cada (meses)">
                <TextField value={monthsText} onChangeText={setMonthsText} keyboardType="decimal-pad" placeholder="12" />
              </Field>
            </View>
          </View>
          <Text style={styles.small}>Deja uno vacío si solo cuenta el otro. Lo que antes llegue.</Text>
          <View style={styles.two}>
            <SmallButton label="Guardar según mi manual" icon="book-outline" onPress={saveInterval} />
            {template && task.custom && (
              <SmallButton
                label="Volver al plan base"
                onPress={async () => {
                  await resetTask(db, task, vehicle);
                  setEditing(false);
                  reload();
                  changed();
                }}
              />
            )}
          </View>
        </View>
      )}

      <Section title="Última vez" footer={data.services.length ? 'Se toma lo más reciente entre esto y los mantenimientos apuntados.' : undefined}>
        <View style={styles.editBox}>
          <DateField label="Fecha" field={lastDate} />
          <Field label="Km" hint={data.km.estimated != null ? `Ahora: ${formatKm(data.km.estimated)}` : undefined}>
            <TextField value={lastKm} onChangeText={setLastKm} keyboardType="number-pad" placeholder="km" />
          </Field>
          <SmallButton label="Guardar" onPress={saveLast} />
        </View>
      </Section>

      {data.services.length > 0 && (
        <Section title="Historial">
          {data.services.map((s) => (
            <Row key={s.id} icon="construct-outline" label={formatDate(s.date)} value={s.km != null ? formatKm(s.km) : undefined} onPress={() => router.push({ pathname: '/mantenimiento', params: { id: s.id, vehiculo: vehicle.id } })} />
          ))}
        </Section>
      )}

      <Section>
        <SwitchRow
          icon="power-outline"
          label="Tarea activa"
          description="Desactívala si no aplica a tu vehículo (por ejemplo, refrigerante en una moto de aire)."
          value={task.active}
          onValueChange={async (v) => {
            await setTaskActive(db, task.id, v);
            reload();
            changed();
          }}
        />
        {task.key.startsWith('propia-') && (
          <Row
            icon="trash-outline"
            label="Borrar esta tarea"
            danger
            onPress={() =>
              Alert.alert('¿Borrar la tarea?', 'Los mantenimientos ya apuntados se conservan.', [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Borrar',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteTask(db, task.id);
                    changed();
                    router.back();
                  },
                },
              ])
            }
          />
        )}
      </Section>
    </Screen>
  );
}

const styles = createStyles({
  title: { color: COLORS.text, fontSize: 28, fontWeight: '700' },
  due: { color: COLORS.text, fontSize: 17 },
  text: { color: COLORS.text, fontSize: 15, lineHeight: 21 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  editBox: { backgroundColor: COLORS.surface, borderRadius: 16, padding: SPACING.md, gap: SPACING.md },
  two: { flexDirection: 'row', gap: SPACING.sm, flexWrap: 'wrap' },
});
