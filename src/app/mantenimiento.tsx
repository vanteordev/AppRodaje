import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import FileStrip from '@/components/FileStrip';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import VehiclePicker from '@/components/VehiclePicker';
import { ChipGroup, Field, SectionTitle, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteService, getService, listReadings, listWorkshops, saveService, saveWorkshop } from '@/db/records';
import { listTasks, listVehicles } from '@/db/vehicles';
import { todayISO } from '@/lib/dates';
import { formatKm, formatMoney, parseKm, parseMoney } from '@/lib/format';
import { checkReading, kmNow } from '@/lib/rules/odometer';
import type { Task, Vehicle, Workshop } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

const NEW_WORKSHOP = '__nuevo__';
const DIY = '__yo__';

/**
 * Apuntar un mantenimiento o reparación: qué tareas del plan se hicieron (las pone al día), km,
 * taller, coste, notas y la foto de la factura.
 */
export default function ServiceScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const params = useLocalSearchParams<{ id?: string; vehiculo?: string; tarea?: string }>();
  const [id, setId] = useState<string | undefined>(params.id);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(params.vehiculo ?? null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set(params.tarea ? [params.tarea] : []));
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [where, setWhere] = useState<string | null>(null);
  const [newWorkshop, setNewWorkshop] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [km, setKm] = useState('');
  const [total, setTotal] = useState('');
  const [notes, setNotes] = useState('');
  const [kmHint, setKmHint] = useState<string | undefined>();
  const [kmError, setKmError] = useState<string | null>(null);
  const date = useDateField(todayISO());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const vs = await listVehicles(db);
      setVehicles(vs);
      setWorkshops(await listWorkshops(db));
      if (!vehicleId && vs.length === 1) setVehicleId(vs[0].id);
      if (params.id) {
        const s = await getService(db, params.id);
        if (s) {
          setVehicleId(s.vehicleId);
          setSelected(new Set(s.taskIds));
          setWhere(s.diy ? DIY : s.workshopId);
          setKm(s.km?.toString() ?? '');
          setTotal(s.totalCents != null ? (s.totalCents / 100).toFixed(2).replace('.', ',') : '');
          setNotes(s.notes ?? '');
          date.setIso(s.date);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  useEffect(() => {
    if (!vehicleId) return;
    (async () => {
      setTasks(await listTasks(db, vehicleId, true));
      const now = kmNow(await listReadings(db, vehicleId), todayISO());
      setKmHint(now.estimated != null ? `Ahora: ${formatKm(now.estimated)}${now.real && now.estimated !== now.real.km ? ' (estimado)' : ''}` : undefined);
    })();
  }, [db, vehicleId]);

  const toggle = (t: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(t)) n.delete(t);
      else n.add(t);
      return n;
    });

  const save = async () => {
    if (!vehicleId) return Alert.alert('Elige el vehículo');
    if (!date.iso) return;
    const kmValue = parseKm(km);
    if (kmValue != null) {
      const readings = (await listReadings(db, vehicleId)).filter((r) => r.id !== `svc-${id}`);
      const check = checkReading(readings, date.iso, kmValue);
      if (!check.ok) return setKmError(check.error);
    }
    setKmError(null);
    setSaving(true);
    try {
      let workshopId: string | null = where && where !== DIY && where !== NEW_WORKSHOP ? where : null;
      if (where === NEW_WORKSHOP && newWorkshop.trim()) workshopId = await saveWorkshop(db, { name: newWorkshop.trim(), phone: newPhone.trim() || null, address: null, notes: null });
      const totalCents = parseMoney(total);
      const sid = await saveService(db, { id, vehicleId, date: date.iso, km: kmValue, workshopId, partsCents: null, laborCents: null, totalCents, diy: where === DIY, notes: notes.trim() || null, taskIds: [...selected] });
      changed();
      if (!id) {
        setId(sid);
        setWorkshops(await listWorkshops(db));
        if (workshopId) setWhere(workshopId);
        Alert.alert('Mantenimiento guardado', 'Si quieres, añade ahora la foto de la factura.');
      } else router.back();
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert('¿Borrar este mantenimiento?', 'Las tareas vuelven a su estado anterior.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteService(db, id!);
          changed();
          router.back();
        },
      },
    ]);

  const whereOptions = [{ value: DIY, label: 'Lo hice yo' }, ...workshops.map((w) => ({ value: w.id, label: w.name })), { value: NEW_WORKSHOP, label: 'Otro taller' }];

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label={id ? 'Guardar' : 'Guardar mantenimiento'} onPress={save} loading={saving} />
          {id && <PrimaryButton label="Borrar" variant="secondary" onPress={remove} />}
        </>
      }
    >
      <VehiclePicker vehicles={vehicles} value={vehicleId} onChange={(v) => (setVehicleId(v), setSelected(new Set()))} />
      <DateField label="Fecha" field={date} quick required />
      <Field label="Km" hint={kmHint} error={kmError}>
        <TextField value={km} onChangeText={setKm} keyboardType="number-pad" placeholder="Km del cuentakilómetros" hasError={!!kmError} />
      </Field>

      <SectionTitle>Qué se hizo</SectionTitle>
      {!vehicleId ? (
        <Notice>Elige primero el vehículo.</Notice>
      ) : (
        <View style={styles.list}>
          {tasks.map((t, i) => {
            const on = selected.has(t.id);
            return (
              <Pressable key={t.id} onPress={() => toggle(t.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[styles.item, i > 0 && styles.itemBorder]}>
                <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? COLORS.primary : COLORS.border} />
                <Text style={styles.itemText}>{t.name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Text style={styles.small}>Las tareas marcadas se dan por hechas en esta fecha y con estos km. Si es una reparación que no está en el plan, no marques nada y explícala en las notas.</Text>

      <Field label="Dónde">
        <ChipGroup options={whereOptions} value={where} onChange={setWhere} allowDeselect />
      </Field>
      {where === NEW_WORKSHOP && (
        <View style={styles.two}>
          <View style={{ flex: 1 }}>
            <Field label="Nombre del taller">
              <TextField value={newWorkshop} onChangeText={setNewWorkshop} placeholder="Taller" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Teléfono">
              <TextField value={newPhone} onChangeText={setNewPhone} keyboardType="phone-pad" placeholder="Opcional" />
            </Field>
          </View>
        </View>
      )}
      <Field label="Coste total (€)" hint={parseMoney(total) != null ? formatMoney(parseMoney(total)) : 'Con IVA. Cuenta en los informes de gastos.'}>
        <TextField value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="0,00" />
      </Field>
      <Field label="Notas">
        <TextField value={notes} onChangeText={setNotes} placeholder="Marca del aceite, piezas, garantía…" multiline style={{ minHeight: 80, paddingTop: 10 }} />
      </Field>
      {id ? <FileStrip ownerType="service" ownerId={id} title="Factura y fotos" /> : <Text style={styles.small}>Después de guardar podrás añadir la foto de la factura.</Text>}
    </Screen>
  );
}

const styles = createStyles({
  list: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.md, paddingVertical: 11, minHeight: 46 },
  itemBorder: { borderTopWidth: 0.5, borderTopColor: COLORS.border },
  itemText: { flex: 1, color: COLORS.text, fontSize: 16 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  two: { flexDirection: 'row', gap: SPACING.sm },
});
