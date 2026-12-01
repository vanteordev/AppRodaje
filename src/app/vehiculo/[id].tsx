import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { File } from 'expo-file-system';
import ConfirmDeleteModal from '@/components/ConfirmDeleteModal';
import Notice from '@/components/Notice';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { Row, Section } from '@/components/SettingsList';
import { StatTile, StatGrid } from '@/components/StatTile';
import { LabelBadge, LIGHT_TEXT, LightDot, StateIcon, TYPE_LABEL, VehicleAvatar } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { loadOverviewData } from '@/db/overview';
import { categoryLabel, listExpenses, listFuel, listItv, listReadings, listServices, listWorkshops } from '@/db/records';
import { deleteVehicle, getVehicle, listTasks, setVehicleField } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatDate, todayISO } from '@/lib/dates';
import { deleteStoredFile, fileUri, listFiles, persistFile, pickPhoto } from '@/lib/files';
import { formatKm, formatMoney, formatNumber, kwToCv } from '@/lib/format';
import { buildOverview } from '@/lib/overview';
import { shareHistoryPdf } from '@/lib/pdf/share';
import { yearReport } from '@/lib/reports';
import { consumption } from '@/lib/rules/fuel';
import { LABEL_INFO } from '@/lib/rules/label';
import { dueText } from '@/lib/rules/status';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

async function load(db: ReturnType<typeof useSQLiteContext>, id: string) {
  const vehicle = await getVehicle(db, id);
  if (!vehicle) return null;
  const all = await loadOverviewData(db);
  const data = { ...all, vehicles: [vehicle], tasks: await listTasks(db, id, true) };
  const today = todayISO();
  const o = buildOverview(data, today).vehicles[0];
  const [services, fuel, expenses, itv, readings] = await Promise.all([listServices(db, id), listFuel(db, id), listExpenses(db, id), listItv(db, id), listReadings(db, id)]);
  return { o, services, fuel, expenses, itv, readings, cons: consumption(fuel) };
}

/** Ficha del vehículo: estado, plan de mantenimiento, ITV y papeles, historial y acciones */
export default function VehicleScreen() {
  const db = useSQLiteContext();
  const nav = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { changed, isPremium, openPaywall } = useApp();
  const { data, reload } = useData((d) => load(d, id), [id]);
  const [deleting, setDeleting] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const today = todayISO();

  useEffect(() => {
    if (data?.o) nav.setOptions({ title: data.o.vehicle.name });
  }, [nav, data?.o]);

  if (!data) return null;
  const { o } = data;
  const v = o.vehicle;
  const electric = v.fuel === 'electrico';

  const changePhoto = () =>
    Alert.alert('Foto del vehículo', undefined, [
      { text: 'Hacer una foto', onPress: () => setPhoto('camera') },
      { text: 'Elegir de la galería', onPress: () => setPhoto('library') },
      ...(v.photo ? [{ text: 'Quitar la foto', style: 'destructive' as const, onPress: () => setPhoto(null) }] : []),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  const setPhoto = async (source: 'camera' | 'library' | null) => {
    if (source == null) {
      deleteStoredFile(v.photo);
      await setVehicleField(db, v.id, 'photo', null);
    } else {
      const p = await pickPhoto(source, true);
      if (!p || p === 'denied') return;
      const rel = await persistFile(p.uri, 'jpg');
      deleteStoredFile(v.photo);
      await setVehicleField(db, v.id, 'photo', rel);
    }
    reload();
    changed();
  };

  const pdf = async () => {
    if (!isPremium) return openPaywall('pdf');
    setPdfBusy(true);
    try {
      const workshops = await listWorkshops(db);
      const invoices: { title: string; base64: string }[] = [];
      for (const s of data.services) {
        for (const f of await listFiles(db, 'service', s.id)) {
          if (f.kind !== 'foto') continue;
          try {
            invoices.push({ title: `${formatDate(s.date)} · ${s.taskNames.join(', ') || 'Mantenimiento'}`, base64: await new File(fileUri(f.path)!).base64() });
          } catch {
            // Foto que ya no está
          }
        }
      }
      let photoBase64: string | null = null;
      try {
        if (v.photo) photoBase64 = await new File(fileUri(v.photo)!).base64();
      } catch {
        photoBase64 = null;
      }
      const withInvoices = invoices.length
        ? await new Promise<boolean>((res) =>
            Alert.alert('¿Incluir las facturas?', `Hay ${invoices.length} fotos de facturas. Dan confianza a un comprador, pero hacen el PDF más pesado.`, [
              { text: 'Sin facturas', onPress: () => res(false) },
              { text: 'Incluirlas', onPress: () => res(true) },
            ]),
          )
        : false;
      await shareHistoryPdf({
        vehicle: v,
        km: o.km.real?.km ?? null,
        photoBase64,
        itvStatus: o.itv,
        itv: data.itv,
        services: data.services,
        tasks: await listTasks(db, v.id, true),
        report: yearReport({ services: data.services, expenses: data.expenses, fuel: data.fuel, itv: data.itv, readings: data.readings }, new Date().getFullYear()),
        invoices: withInvoices ? invoices : [],
        workshopName: (wid) => workshops.find((w) => w.id === wid)?.name ?? null,
      });
    } catch {
      Alert.alert('No se ha podido crear el PDF');
    } finally {
      setPdfBusy(false);
    }
  };

  const archive = async () => {
    await setVehicleField(db, v.id, 'archived', v.archived ? 0 : 1);
    changed();
    if (!v.archived) router.back();
    else reload();
  };

  const itvLine =
    o.itv.kind === 'reinspeccion'
      ? `Volver antes del ${formatDate(o.itv.due)}`
      : 'due' in o.itv
        ? `${o.itv.kind === 'vencida' ? 'Venció' : 'Próxima'}: ${formatDate(o.itv.due)}${o.itv.estimated ? ' (estimada)' : ''}`
        : o.itv.kind === 'exento'
          ? 'Exento por ahora'
          : 'Faltan datos';

  const recent = [
    ...data.services.map((s) => ({ key: `s${s.id}`, date: s.date, icon: 'construct-outline' as const, title: s.taskNames.join(', ') || 'Mantenimiento', sub: [s.km != null ? formatKm(s.km) : null, s.totalCents != null ? formatMoney(s.totalCents) : null].filter(Boolean).join(' · '), href: { pathname: '/mantenimiento', params: { id: s.id, vehiculo: v.id } } })),
    ...data.fuel.map((f) => ({ key: `f${f.id}`, date: f.date, icon: 'water-outline' as const, title: `${formatNumber(f.quantity, 1)} ${electric ? 'kWh' : 'l'}${f.full ? ' (lleno)' : ''}`, sub: [formatKm(f.km), f.totalCents != null ? formatMoney(f.totalCents) : null].filter(Boolean).join(' · '), href: { pathname: '/repostaje', params: { id: f.id, vehiculo: v.id } } })),
    ...data.expenses.map((e) => ({ key: `e${e.id}`, date: e.date, icon: 'receipt-outline' as const, title: categoryLabel(e.category), sub: [formatMoney(e.amountCents), e.notes].filter(Boolean).join(' · '), href: { pathname: '/gasto', params: { id: e.id, vehiculo: v.id } } })),
  ]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6);

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel="Cambiar la foto">
          <VehicleAvatar type={v.type} photo={v.photo} size={74} />
        </Pressable>
        <View style={styles.headTexts}>
          <Text style={styles.sub}>{[TYPE_LABEL[v.type], v.brand, v.model].filter(Boolean).join(' · ')}</Text>
          {v.plate && <Text style={styles.plate}>{v.plate}</Text>}
          <View style={styles.statusLine}>
            <LightDot light={o.light} />
            <Text style={styles.sub}>{LIGHT_TEXT[o.light]}</Text>
          </View>
        </View>
        {o.label && (
          <Pressable onPress={() => router.push({ pathname: '/papeles/[id]', params: { id: v.id } })} accessibilityRole="button" accessibilityLabel={`Distintivo ${LABEL_INFO[o.label].title}`}>
            <LabelBadge label={o.label} size={40} />
          </Pressable>
        )}
      </View>
      {v.archived && <Notice>Este vehículo está archivado: no aparece en Inicio ni genera avisos.</Notice>}

      <StatGrid>
        <StatTile label={o.km.real && o.km.estimated !== o.km.real.km ? 'km estimados' : 'km'} value={o.km.estimated != null ? formatNumber(o.km.estimated) : null} />
        <StatTile label="km al día" value={o.km.rate != null ? formatNumber(o.km.rate, o.km.rate < 10 ? 1 : 0) : null} />
        {data.cons.average != null && <StatTile label={electric ? 'kWh/100' : 'l/100'} value={formatNumber(data.cons.average, 1)} />}
      </StatGrid>
      {o.km.real && <Text style={styles.small}>Última lectura: {formatKm(o.km.real.km)} el {formatDate(o.km.real.date)}.</Text>}
      <View style={styles.actions}>
        <SmallButton label="Actualizar km" icon="speedometer-outline" onPress={() => router.push({ pathname: '/km', params: { vehiculo: v.id } })} />
        <SmallButton label="Mantenimiento" icon="construct-outline" onPress={() => router.push({ pathname: '/mantenimiento', params: { vehiculo: v.id } })} />
        <SmallButton label="Repostaje" icon="water-outline" onPress={() => router.push({ pathname: '/repostaje', params: { vehiculo: v.id } })} />
        <SmallButton label="Gasto" icon="receipt-outline" onPress={() => router.push({ pathname: '/gasto', params: { vehiculo: v.id } })} />
      </View>

      <Section title="Papeles">
        <Row icon="clipboard-outline" label="ITV" value={itvLine} onPress={() => router.push({ pathname: '/papeles/[id]', params: { id: v.id } })} />
        <Row icon="shield-checkmark-outline" label="Seguro" value={o.insurance?.expiry ? `Vence ${formatDate(o.insurance.expiry)}` : 'Sin datos'} onPress={() => router.push({ pathname: '/papeles/[id]', params: { id: v.id } })} />
        <Row icon="folder-open-outline" label="Documentos" description="Permiso, ficha técnica, póliza, facturas" onPress={() => router.push({ pathname: '/documentos/[id]', params: { id: v.id } })} />
      </Section>

      <Section title="Plan de mantenimiento" footer={o.counts.sinDatos ? `Hay ${o.counts.sinDatos} tareas sin datos: toca cada una para decir cuándo se hizo.` : 'Intervalos orientativos. Toca una tarea para ver por qué se hace y ajustarla a tu manual.'}>
        {o.tasks.map((t) => (
          <Pressable key={t.id} onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: t.id } })} accessibilityRole="button" style={({ pressed }) => [styles.task, pressed && { backgroundColor: COLORS.surfacePressed }]}>
            <StateIcon state={t.status.state} />
            <View style={styles.taskTexts}>
              <Text style={styles.taskName}>{t.name}</Text>
              <Text style={styles.small}>{dueText(t.status, today)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={COLORS.textMuted} />
          </Pressable>
        ))}
        <Row icon="add" label="Añadir una tarea propia" onPress={() => router.push({ pathname: '/tarea-nueva', params: { vehiculo: v.id } })} />
      </Section>

      <Section title="Últimos registros">
        {recent.length ? (
          recent.map((r) => <Row key={r.key} icon={r.icon} label={r.title} description={`${formatDate(r.date)}${r.sub ? ` · ${r.sub}` : ''}`} onPress={() => router.push(r.href as Href)} />)
        ) : (
          <Text style={[styles.small, { padding: SPACING.md }]}>Aún no hay mantenimientos, repostajes ni gastos.</Text>
        )}
      </Section>

      <Section title="Datos">
        <Row icon="create-outline" label="Editar datos del vehículo" onPress={() => router.push({ pathname: '/vehiculo/editar', params: { id: v.id } })} />
        {v.firstRegistration && <Row icon="calendar-outline" label="Primera matriculación" value={formatDate(v.firstRegistration)} />}
        {v.powerKw != null && <Row icon="flash-outline" label="Potencia" value={`${formatNumber(v.powerKw)} kW · ${kwToCv(v.powerKw)} CV`} />}
        {(v.pressureFront || v.pressureRear) && <Row icon="ellipse-outline" label="Presión" value={[v.pressureFront, v.pressureRear].filter(Boolean).join(' / ')} />}
        {(v.tyreFront || v.tyreRear) && <Row icon="disc-outline" label="Neumáticos" value={[v.tyreFront, v.tyreRear].filter(Boolean).join(' / ')} />}
        {v.vin && <Row icon="barcode-outline" label="Bastidor" value={v.vin} />}
      </Section>

      <Section title="Más">
        <Row icon="document-text-outline" label="Historial en PDF" description="Para tenerlo a mano o para vender el vehículo" value={isPremium ? undefined : 'Premium'} onPress={pdfBusy ? undefined : pdf} disabled={pdfBusy} />
        <Row icon="archive-outline" label={v.archived ? 'Recuperar del archivo' : 'Archivar (vendido o de baja)'} onPress={archive} />
        <Row icon="trash-outline" label="Borrar el vehículo" danger onPress={() => setDeleting(true)} />
      </Section>

      <ConfirmDeleteModal
        visible={deleting}
        confirmText={v.name}
        title="Borrar el vehículo"
        message={`Se borrarán ${v.name} y todo su historial, gastos y documentos. Si lo has vendido, mejor archívalo. Escribe «${v.name}» para confirmar.`}
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          await deleteVehicle(db, v.id);
          deleteStoredFile(v.photo);
          setDeleting(false);
          changed();
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = createStyles({
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  headTexts: { flex: 1, gap: 3 },
  sub: { color: COLORS.textMuted, fontSize: 15 },
  plate: { color: COLORS.text, fontSize: 17, fontWeight: '700', letterSpacing: 1, borderWidth: 1.5, borderColor: COLORS.text, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1, alignSelf: 'flex-start' },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.md, paddingVertical: 10, minHeight: 52, borderBottomWidth: 0.5, borderBottomColor: COLORS.border, borderRadius: RADIUS.md },
  taskTexts: { flex: 1, gap: 2 },
  taskName: { color: COLORS.text, fontSize: 16 },
});
