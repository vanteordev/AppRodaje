import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '@/components/Card';
import Notice from '@/components/Notice';
import SmallButton from '@/components/SmallButton';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import { DateField, useDateField } from '@/components/inputs';
import { LabelBadge, StatePill } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { getInsurance, listItv, listObligations } from '@/db/records';
import { loadEquipment, saveEquipment } from '@/db/settings';
import { getVehicle, setVehicleField } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatDate, relativeDays, todayISO } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { ITV_EARLY_DAYS, ITV_SOURCE, itvStatus } from '@/lib/rules/itv';
import { DGT_LABEL_URL, estimateLabel, LABEL_INFO, LABEL_SOURCE, type EnvLabel } from '@/lib/rules/label';
import { equipmentFor, LINKS, recallSearchUrl } from '@/lib/rules/legal';
import { openLink } from '@/lib/support';
import { COLORS, createStyles, SPACING } from '@/theme';

async function load(db: ReturnType<typeof useSQLiteContext>, id: string) {
  const vehicle = await getVehicle(db, id);
  if (!vehicle) return null;
  const [itv, insurance, obligations, equipment] = await Promise.all([listItv(db, id), getInsurance(db, id), listObligations(db, id), loadEquipment(db)]);
  return { vehicle, itv, insurance, obligations, equipment, status: itvStatus(vehicle, itv, todayISO()) };
}

const LABELS: EnvLabel[] = ['0', 'ECO', 'C', 'B', 'sin'];

/** ITV, distintivo ambiental, seguro, impuesto y otras fechas, equipamiento obligatorio y enlaces oficiales */
export default function Papers() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useData((d) => load(d, id), [id]);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const sticker = useDateField(null);
  const today = todayISO();

  if (!data) return null;
  const { vehicle: v, status: s } = data;
  const estimated = estimateLabel(v);
  const label = (v.labelOverride as EnvLabel | null) ?? estimated;
  const equip = equipmentFor(v.type);
  const checked = data.equipment[v.id] ?? {};

  const itvState = s.kind === 'vencida' ? 'vencida' : s.kind === 'pronto' || s.kind === 'reinspeccion' ? 'pronto' : s.kind === 'vigente' ? 'al-dia' : 'sin-datos';

  const toggleEquip = async (key: string) => {
    const all = await loadEquipment(db);
    const mine = { ...(all[v.id] ?? {}) };
    if (mine[key]) delete mine[key];
    else mine[key] = today;
    await saveEquipment(db, { ...all, [v.id]: mine });
    reload();
  };

  const chooseLabel = () =>
    Alert.alert('Distintivo ambiental', 'Elige el que pone en la consulta de la DGT o en tu pegatina.', [
      ...LABELS.map((l) => ({ text: LABEL_INFO[l].title, onPress: () => setVehicleField(db, v.id, 'label_override', l).then(() => (reload(), changed())) })),
      { text: 'Usar la estimación', onPress: () => setVehicleField(db, v.id, 'label_override', null).then(() => (reload(), changed())) },
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  return (
    <Screen>
      <Card title="ITV" icon="clipboard-outline">
        <StatePill state={itvState} text={s.kind === 'reinspeccion' ? `ITV ${s.result}` : s.kind === 'exento' ? 'Exento' : s.kind === 'sin-datos' ? 'Sin datos' : undefined} />
        {'due' in s && (
          <Text style={styles.big}>
            {s.kind === 'reinspeccion' ? 'Volver antes del ' : s.kind === 'vencida' ? 'Venció el ' : 'Próxima: '}
            {formatDate(s.due)} ({relativeDays(s.days)})
          </Text>
        )}
        {s.kind === 'reinspeccion' && <Notice variant="danger">{s.text}</Notice>}
        {'estimated' in s && s.estimated && <Text style={styles.small}>Fecha estimada con la primera matriculación, suponiendo que se pasó siempre a tiempo. Apunta tu última ITV o la fecha de la pegatina para que sea exacta.</Text>}
        {'source' in s && s.source === 'manual' && <Text style={styles.small}>Fecha escrita por ti (tarjeta ITV o pegatina).</Text>}
        {s.kind !== 'reinspeccion' && <Text style={styles.text}>{s.text}</Text>}
        {(s.kind === 'pronto' || s.kind === 'vigente') && <Text style={styles.small}>Puedes pasarla hasta {ITV_EARLY_DAYS} días antes sin perder días: la siguiente se cuenta desde la fecha de vencimiento.</Text>}
        <View style={styles.buttons}>
          <SmallButton label="Apuntar resultado" icon="add" onPress={() => router.push({ pathname: '/itv', params: { vehiculo: v.id } })} />
          <SmallButton label="Fecha de la pegatina" icon="create-outline" onPress={() => setOverrideOpen((o) => !o)} />
        </View>
        {overrideOpen && (
          <View style={{ gap: SPACING.sm }}>
            <DateField label="Próxima ITV según la tarjeta o la pegatina" field={sticker} />
            <SmallButton
              label="Guardar fecha"
              onPress={async () => {
                if (!sticker.iso) return;
                await setVehicleField(db, v.id, 'itv_next_override', sticker.iso);
                setOverrideOpen(false);
                reload();
                changed();
              }}
            />
          </View>
        )}
        <Text style={styles.source}>Fuente: {ITV_SOURCE}</Text>
      </Card>

      {data.itv.length > 0 && (
        <Section title="Inspecciones">
          {data.itv.map((r) => (
            <Row key={r.id} icon={r.result === 'favorable' ? 'checkmark-circle-outline' : 'close-circle-outline'} label={`${formatDate(r.date)} · ${r.result}`} description={[r.station, r.costCents != null ? formatMoney(r.costCents) : null].filter(Boolean).join(' · ') || undefined} onPress={() => router.push({ pathname: '/itv', params: { vehiculo: v.id, id: r.id } })} />
          ))}
        </Section>
      )}

      <Card title="Distintivo ambiental" icon="leaf-outline">
        <Pressable onPress={chooseLabel} accessibilityRole="button" style={styles.labelLine}>
          {label ? <LabelBadge label={label} size={44} /> : <Ionicons name="help-circle-outline" size={44} color={COLORS.textMuted} />}
          <View style={{ flex: 1 }}>
            <Text style={styles.big}>{label ? LABEL_INFO[label].title : 'Falta la fecha de matriculación'}</Text>
            <Text style={styles.small}>{v.labelOverride ? 'Elegido por ti.' : 'Estimado con el combustible y la fecha. Toca para corregirlo.'}</Text>
          </View>
        </Pressable>
        {label && <Text style={styles.text}>{LABEL_INFO[label].text}</Text>}
        <SmallButton label="Consultar en la DGT" icon="open-outline" onPress={() => openLink(DGT_LABEL_URL)} />
        <Text style={styles.source}>Fuente: {LABEL_SOURCE} Las restricciones de las zonas de bajas emisiones las pone cada ayuntamiento.</Text>
      </Card>

      <Section title="Seguro">
        <Row icon="shield-checkmark-outline" label={data.insurance?.company ?? 'Añadir el seguro'} description={data.insurance?.expiry ? `Vence el ${formatDate(data.insurance.expiry)}${data.insurance.policy ? ` · póliza ${data.insurance.policy}` : ''}` : 'Vencimiento, póliza y asistencia en carretera'} onPress={() => router.push({ pathname: '/seguro', params: { vehiculo: v.id } })} />
        {data.insurance?.assistancePhone && <Row icon="call-outline" label="Llamar a la asistencia en carretera" value={data.insurance.assistancePhone} onPress={() => Linking.openURL(`tel:${data.insurance!.assistancePhone!.replace(/\s/g, '')}`)} />}
      </Section>

      <Section title="Impuesto y otras fechas" footer="El impuesto de circulación lo cobra tu ayuntamiento: mira el mes en tu último recibo.">
        {data.obligations.map((o) => (
          <Row key={o.id} icon={o.kind === 'impuesto' ? 'business-outline' : o.kind === 'v16' ? 'warning-outline' : 'calendar-outline'} label={o.name} description={o.dueDate ? `${formatDate(o.dueDate)}${o.periodMonths ? ' · se repite' : ''}` : undefined} onPress={() => router.push({ pathname: '/fecha', params: { vehiculo: v.id, id: o.id } })} />
        ))}
        {!data.obligations.some((o) => o.kind === 'impuesto') && <Row icon="add" label="Añadir el impuesto de circulación" onPress={() => router.push({ pathname: '/fecha', params: { vehiculo: v.id, tipo: 'impuesto' } })} />}
        <Row icon="add" label="Añadir otra fecha" onPress={() => router.push({ pathname: '/fecha', params: { vehiculo: v.id } })} />
      </Section>

      <Section title="Equipamiento obligatorio" footer="Marca lo que llevas. Te ayuda a no olvidarlo al cambiar de coche o antes de un viaje.">
        {equip.map((e) => (
          <Pressable key={e.key} onPress={() => toggleEquip(e.key)} accessibilityRole="checkbox" accessibilityState={{ checked: !!checked[e.key] }} style={styles.equip}>
            <Ionicons name={checked[e.key] ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={checked[e.key] ? COLORS.success : COLORS.border} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.equipName}>{e.name}</Text>
              <Text style={styles.small}>{e.text}</Text>
              <Text style={styles.source}>Fuente: {e.source}</Text>
            </View>
          </Pressable>
        ))}
      </Section>

      <Section title="Consultas oficiales">
        <Row icon="open-outline" label="Sede electrónica de la DGT" description="Informe del vehículo, puntos del carné, cita previa" onPress={() => openLink(LINKS.dgtSede)} />
        <Row icon="search-outline" label="Llamadas a revisión" description="Cada fabricante tiene una consulta con el bastidor" onPress={() => openLink(recallSearchUrl(v.brand))} />
        <Row icon="document-outline" label="Normativa de la ITV (BOE)" onPress={() => openLink(LINKS.boeItv)} />
      </Section>
      <Text style={styles.small}>Información orientativa. La fecha de tu tarjeta ITV, la DGT y tus documentos son los que valen.</Text>
    </Screen>
  );
}

const styles = createStyles({
  big: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  text: { color: COLORS.text, fontSize: 15, lineHeight: 21 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  source: { color: COLORS.textMuted, fontSize: 12, lineHeight: 16 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  labelLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  equip: { flexDirection: 'row', gap: 12, padding: SPACING.md, borderBottomWidth: 0.5, borderBottomColor: COLORS.border },
  equipName: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
});
