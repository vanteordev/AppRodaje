import { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { ChipGroup, Field, SectionTitle, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { KEYS, setSetting } from '@/db/settings';
import { countVehicles, createVehicle, getVehicle, updateVehicle, type VehicleInput } from '@/db/vehicles';
import { todayISO } from '@/lib/dates';
import { pickPhoto } from '@/lib/files';
import { kwToCv, parseDecimal, parseKm } from '@/lib/format';
import { ocrAvailable, readText } from '@/lib/ocr';
import { countFields, parsePermiso } from '@/lib/rules/permiso';
import { isValidVin, normalizePlate, normalizeVin } from '@/lib/rules/vin';
import { FREE_VEHICLES } from '@/lib/subscription';
import type { FinalDrive, Fuel, ItvCategory, SpecialUse, Timing, VehicleType } from '@/lib/types';
import { COLORS, createStyles, SPACING } from '@/theme';

const TYPES: { value: VehicleType; label: string }[] = [
  { value: 'turismo', label: 'Coche' },
  { value: 'moto', label: 'Moto' },
  { value: 'ciclomotor', label: 'Ciclomotor' },
  { value: 'furgoneta', label: 'Furgoneta' },
  { value: 'autocaravana', label: 'Autocaravana' },
  { value: 'quad', label: 'Quad' },
];

const FUELS: { value: Fuel; label: string }[] = [
  { value: 'gasolina', label: 'Gasolina' },
  { value: 'diesel', label: 'Diésel' },
  { value: 'hibrido', label: 'Híbrido' },
  { value: 'enchufable', label: 'Híbrido enchufable' },
  { value: 'electrico', label: 'Eléctrico' },
  { value: 'glp', label: 'GLP' },
  { value: 'gnc', label: 'GNC' },
];

const DEFAULT_CATEGORY: Record<VehicleType, ItvCategory> = { turismo: 'M1', moto: 'L', ciclomotor: 'L1e', furgoneta: 'N1', autocaravana: 'M1', quad: 'L' };

const isCar = (t: VehicleType) => t === 'turismo' || t === 'furgoneta' || t === 'autocaravana';

type Form = {
  type: VehicleType;
  itvCategory: ItvCategory;
  name: string;
  plate: string;
  brand: string;
  model: string;
  version: string;
  vin: string;
  fuel: Fuel;
  cc: string;
  powerKw: string;
  evRange: string;
  automatic: boolean;
  timing: Timing;
  finalDrive: FinalDrive;
  twoStroke: boolean;
  cvt: boolean;
  severeUse: boolean;
  specialUse: SpecialUse;
  historic: boolean;
  km: string;
  purchaseKm: string;
  tyreFront: string;
  tyreRear: string;
  pressureFront: string;
  pressureRear: string;
  notes: string;
  photo: string | null;
  color: string | null;
  labelOverride: string | null;
  itvNextOverride: string | null;
};

const EMPTY: Form = {
  type: 'turismo',
  itvCategory: 'M1',
  name: '',
  plate: '',
  brand: '',
  model: '',
  version: '',
  vin: '',
  fuel: 'gasolina',
  cc: '',
  powerKw: '',
  evRange: '',
  automatic: false,
  timing: 'nose',
  finalDrive: 'cadena',
  twoStroke: false,
  cvt: false,
  severeUse: false,
  specialUse: 'ninguno',
  historic: false,
  km: '',
  purchaseKm: '',
  tyreFront: '',
  tyreRear: '',
  pressureFront: '',
  pressureRear: '',
  notes: '',
  photo: null,
  color: null,
  labelOverride: null,
  itvNextOverride: null,
};

/**
 * Alta y edición de un vehículo. Con la foto del permiso de circulación (OCR en el móvil) se
 * rellenan los datos; el usuario los revisa. Solo son obligatorios el tipo y el nombre.
 */
export default function EditVehicle() {
  const db = useSQLiteContext();
  const nav = useNavigation();
  const { id, primero } = useLocalSearchParams<{ id?: string; primero?: string }>();
  const { isPremium, changed, openPaywall } = useApp();
  const [f, setF] = useState<Form>(EMPTY);
  const firstReg = useDateField(null);
  const purchase = useDateField(null);
  const lastService = useDateField(null);
  const [lastServiceKm, setLastServiceKm] = useState('');
  const [fullService, setFullService] = useState<'nose' | 'si'>('nose');
  const [scanInfo, setScanInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [triedSave, setTriedSave] = useState(false);
  const editing = !!id;

  useEffect(() => {
    nav.setOptions({ title: editing ? 'Editar vehículo' : 'Nuevo vehículo' });
  }, [nav, editing]);

  useEffect(() => {
    if (!id) return;
    getVehicle(db, id).then((v) => {
      if (!v) return;
      setF({
        ...EMPTY,
        type: v.type,
        itvCategory: v.itvCategory,
        name: v.name,
        plate: v.plate ?? '',
        brand: v.brand ?? '',
        model: v.model ?? '',
        version: v.version ?? '',
        vin: v.vin ?? '',
        fuel: v.fuel,
        cc: v.cc?.toString() ?? '',
        powerKw: v.powerKw?.toString().replace('.', ',') ?? '',
        evRange: v.evRangeKm?.toString() ?? '',
        automatic: v.automatic,
        timing: v.timing,
        finalDrive: v.finalDrive ?? 'cadena',
        twoStroke: v.twoStroke,
        cvt: v.cvt,
        severeUse: v.severeUse,
        specialUse: v.specialUse,
        historic: v.historic,
        purchaseKm: v.purchaseKm?.toString() ?? '',
        tyreFront: v.tyreFront ?? '',
        tyreRear: v.tyreRear ?? '',
        pressureFront: v.pressureFront ?? '',
        pressureRear: v.pressureRear ?? '',
        notes: v.notes ?? '',
        photo: v.photo,
        color: v.color,
        labelOverride: v.labelOverride,
        itvNextOverride: v.itvNextOverride,
      });
      firstReg.setIso(v.firstRegistration);
      purchase.setIso(v.purchaseDate);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const setType = (t: VehicleType) =>
    setF((x) => ({ ...x, type: t, itvCategory: DEFAULT_CATEGORY[t], cvt: t === 'ciclomotor' ? true : x.cvt, specialUse: isCar(t) ? x.specialUse : 'ninguno' }));

  const scan = async (source: 'camera' | 'library') => {
    const picked = await pickPhoto(source);
    if (picked === 'denied') return Alert.alert('Sin permiso de cámara', 'Puedes darlo en los Ajustes del móvil o elegir la foto de la galería.');
    if (!picked) return;
    const lines = await readText(picked.uri);
    const d = parsePermiso(lines);
    const n = countFields(d);
    if (!n) {
      setScanInfo('No hemos podido leer el permiso. Prueba con más luz, sin reflejos y con el documento entero en la foto, o escribe los datos.');
      return;
    }
    setF((x) => {
      const type = d.type ?? x.type;
      return {
        ...x,
        type,
        itvCategory: d.itvCategory ?? (d.type ? DEFAULT_CATEGORY[type] : x.itvCategory),
        plate: d.plate ?? x.plate,
        brand: d.brand ?? x.brand,
        model: d.model ?? x.model,
        version: d.version ?? x.version,
        vin: d.vin ?? x.vin,
        fuel: d.fuel ?? x.fuel,
        cc: d.cc?.toString() ?? x.cc,
        powerKw: d.powerKw?.toString().replace('.', ',') ?? x.powerKw,
        name: x.name || [d.brand, d.model].filter(Boolean).join(' '),
      };
    });
    if (d.firstRegistration) firstReg.setIso(d.firstRegistration);
    setScanInfo(`Hemos leído ${n} ${n === 1 ? 'dato' : 'datos'}. Revísalos antes de guardar: la lectura puede equivocarse.`);
  };

  const vinNorm = normalizeVin(f.vin);
  const vinError = f.vin.trim() && !isValidVin(vinNorm) ? 'El bastidor tiene 17 caracteres (letras y números, sin I, O ni Q).' : null;
  const nameError = triedSave && !f.name.trim() ? 'Ponle un nombre para reconocerlo.' : null;
  const km = parseKm(f.km);

  const save = async () => {
    setTriedSave(true);
    if (!f.name.trim() || firstReg.invalid || purchase.invalid || (fullService === 'si' && lastService.invalid)) return;
    if (!editing && !isPremium && (await countVehicles(db)) >= FREE_VEHICLES) return openPaywall('vehiculos');
    const input: VehicleInput = {
      type: f.type,
      itvCategory: f.itvCategory,
      name: f.name.trim(),
      color: f.color,
      photo: f.photo,
      plate: f.plate.trim() ? normalizePlate(f.plate) : null,
      brand: f.brand.trim() || null,
      model: f.model.trim() || null,
      version: f.version.trim() || null,
      vin: f.vin.trim() ? vinNorm : null,
      firstRegistration: firstReg.iso,
      fuel: f.fuel,
      cc: parseKm(f.cc),
      powerKw: parseDecimal(f.powerKw),
      automatic: f.automatic,
      timing: isCar(f.type) ? f.timing : 'nose',
      finalDrive: isCar(f.type) ? null : f.finalDrive,
      twoStroke: !isCar(f.type) && f.twoStroke,
      cvt: !isCar(f.type) && f.cvt,
      severeUse: f.severeUse,
      specialUse: f.specialUse,
      historic: f.historic,
      purchaseDate: purchase.iso,
      purchaseKm: parseKm(f.purchaseKm),
      tyreFront: f.tyreFront.trim() || null,
      tyreRear: f.tyreRear.trim() || null,
      pressureFront: f.pressureFront.trim() || null,
      pressureRear: f.pressureRear.trim() || null,
      evRangeKm: f.fuel === 'enchufable' ? parseKm(f.evRange) : null,
      labelOverride: f.labelOverride,
      itvNextOverride: f.itvNextOverride,
      notes: f.notes.trim() || null,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateVehicle(db, id!, input);
        changed();
        router.back();
      } else {
        const today = todayISO();
        const newId = await createVehicle(db, input, {
          km,
          today,
          lastFullService: fullService === 'si' && lastService.iso ? { date: lastService.iso, km: parseKm(lastServiceKm) } : null,
        });
        if (primero) await setSetting(db, KEYS.onboarded, '1');
        changed();
        router.replace({ pathname: '/puesta-al-dia', params: { id: newId, primero: primero ? '1' : '' } });
      }
    } finally {
      setSaving(false);
    }
  };

  const car = isCar(f.type);
  return (
    <Screen footer={<PrimaryButton label={editing ? 'Guardar cambios' : 'Guardar vehículo'} onPress={save} loading={saving} />}>
      {!editing && (
        <View style={styles.scanBox}>
          <Text style={styles.scanTitle}>Foto del permiso de circulación</Text>
          {ocrAvailable() ? (
            <>
              <Text style={styles.scanText}>Haz una foto del permiso (o una captura de la app miDGT) y rellenamos los datos. Se lee en tu móvil: la foto no sale de él.</Text>
              <View style={styles.scanButtons}>
                <SmallButton label="Hacer foto" icon="camera-outline" onPress={() => scan('camera')} />
                <SmallButton label="Elegir de la galería" icon="images-outline" onPress={() => scan('library')} />
              </View>
            </>
          ) : (
            <Text style={styles.scanText}>La lectura automática del permiso no está disponible en esta versión de prueba. Escribe los datos que quieras: solo son obligatorios el tipo y el nombre.</Text>
          )}
          {scanInfo && <Notice variant="warning">{scanInfo}</Notice>}
        </View>
      )}

      <Field label="Tipo" required>
        <ChipGroup options={TYPES} value={f.type} onChange={(v) => v && setType(v)} />
      </Field>
      <Field label="Nombre" required error={nameError} hint="Para reconocerlo en la app: «El Golf», «La Vespa».">
        <TextField value={f.name} onChangeText={(t) => set('name', t)} placeholder="Nombre" hasError={!!nameError} />
      </Field>

      <SectionTitle>Datos del permiso</SectionTitle>
      <Field label="Matrícula">
        <TextField value={f.plate} onChangeText={(t) => set('plate', t)} placeholder="1234 BCD" autoCapitalize="characters" />
      </Field>
      <View style={styles.two}>
        <View style={styles.half}>
          <Field label="Marca">
            <TextField value={f.brand} onChangeText={(t) => set('brand', t)} placeholder="Marca" />
          </Field>
        </View>
        <View style={styles.half}>
          <Field label="Modelo">
            <TextField value={f.model} onChangeText={(t) => set('model', t)} placeholder="Modelo" />
          </Field>
        </View>
      </View>
      <Field label="Versión o motor">
        <TextField value={f.version} onChangeText={(t) => set('version', t)} placeholder="1.5 TSI 150 CV" />
      </Field>
      <DateField label="Fecha de primera matriculación" field={firstReg} hint="Campo B del permiso. Sirve para calcular la ITV y el distintivo." />
      <Field label="Combustible">
        <ChipGroup options={FUELS} value={f.fuel} onChange={(v) => v && set('fuel', v)} />
      </Field>
      {f.fuel === 'enchufable' && (
        <Field label="Autonomía eléctrica (km)" hint="Con 40 km o más le corresponde el distintivo 0; con menos, ECO.">
          <TextField value={f.evRange} onChangeText={(t) => set('evRange', t)} keyboardType="number-pad" placeholder="50" />
        </Field>
      )}
      <View style={styles.two}>
        <View style={styles.half}>
          <Field label="Cilindrada (cm³)">
            <TextField value={f.cc} onChangeText={(t) => set('cc', t)} keyboardType="number-pad" placeholder="1498" />
          </Field>
        </View>
        <View style={styles.half}>
          <Field label="Potencia (kW)" hint={parseDecimal(f.powerKw) ? `${kwToCv(parseDecimal(f.powerKw)!)} CV` : undefined}>
            <TextField value={f.powerKw} onChangeText={(t) => set('powerKw', t)} keyboardType="decimal-pad" placeholder="110" />
          </Field>
        </View>
      </View>
      <Field label="Bastidor (VIN)" error={vinError} hint="Campo E del permiso. Útil para pedir piezas y consultar llamadas a revisión.">
        <TextField value={f.vin} onChangeText={(t) => set('vin', t)} autoCapitalize="characters" placeholder="17 caracteres" hasError={!!vinError} />
      </Field>

      <SectionTitle>Mecánica</SectionTitle>
      {car ? (
        <>
          <Field label="Correa de distribución" hint="Si es de correa, hay que cambiarla cada cierto tiempo. Si no lo sabes, pregunta en el taller.">
            <ChipGroup
              options={[
                { value: 'correa', label: 'Correa' },
                { value: 'cadena', label: 'Cadena' },
                { value: 'nose', label: 'No lo sé' },
              ]}
              value={f.timing}
              onChange={(v) => v && set('timing', v)}
            />
          </Field>
          <SwitchLine label="Cambio automático" value={f.automatic} onChange={(v) => set('automatic', v)} />
        </>
      ) : (
        <>
          <Field label="Transmisión a la rueda">
            <ChipGroup
              options={[
                { value: 'cadena', label: 'Cadena' },
                { value: 'correa', label: 'Correa' },
                { value: 'cardan', label: 'Cardán' },
              ]}
              value={f.finalDrive}
              onChange={(v) => v && set('finalDrive', v)}
            />
          </Field>
          <SwitchLine label="Variador automático (scooter)" value={f.cvt} onChange={(v) => set('cvt', v)} />
          <SwitchLine label="Motor de 2 tiempos" value={f.twoStroke} onChange={(v) => set('twoStroke', v)} />
        </>
      )}

      <SectionTitle>Uso</SectionTitle>
      <SwitchLine label="Uso exigente" description="Mucha ciudad, trayectos cortos, remolque, caminos de tierra o mucho calor. Los fabricantes acortan los intervalos de aceite y filtros." value={f.severeUse} onChange={(v) => set('severeUse', v)} />
      {f.type === 'turismo' && (
        <Field label="Uso especial" hint="Cambia la frecuencia de la ITV.">
          <ChipGroup
            options={[
              { value: 'ninguno', label: 'Particular' },
              { value: 'taxi', label: 'Taxi' },
              { value: 'autoescuela', label: 'Autoescuela' },
              { value: 'ambulancia', label: 'Ambulancia' },
              { value: 'escolar', label: 'Transporte escolar' },
            ]}
            value={f.specialUse}
            onChange={(v) => v && set('specialUse', v)}
          />
        </Field>
      )}
      <SwitchLine label="Vehículo histórico" description="Catalogado como histórico: la ITV tiene otra frecuencia." value={f.historic} onChange={(v) => set('historic', v)} />
      <Field label="Categoría para la ITV" hint="Campo J del permiso. M1: turismos y autocaravanas M1; N1: furgonetas; L: motos y quads; L1e: ciclomotores.">
        <ChipGroup
          options={[
            { value: 'M1', label: 'M1' },
            { value: 'N1', label: 'N1' },
            { value: 'L', label: 'L' },
            { value: 'L1e', label: 'L1e' },
          ]}
          value={f.itvCategory}
          onChange={(v) => v && set('itvCategory', v)}
        />
      </Field>

      {!editing && (
        <>
          <SectionTitle>Kilómetros</SectionTitle>
          <Field label="Km que marca ahora" hint="Para calcular el mantenimiento. Te recordaremos actualizarlos cada semana.">
            <TextField value={f.km} onChangeText={(t) => set('km', t)} keyboardType="number-pad" placeholder="23.450" />
          </Field>
          <Field label="¿Sabes cuándo se le hizo la última revisión completa?">
            <ChipGroup
              options={[
                { value: 'nose', label: 'No lo sé' },
                { value: 'si', label: 'Sí' },
              ]}
              value={fullService}
              onChange={(v) => v && setFullService(v)}
            />
          </Field>
          {fullService === 'si' && (
            <>
              <DateField label="Fecha de la revisión" field={lastService} quick />
              <Field label="Km de la revisión">
                <TextField value={lastServiceKm} onChangeText={setLastServiceKm} keyboardType="number-pad" placeholder="20.000" />
              </Field>
              <Notice>Daremos por hechas en esa fecha todas las tareas del plan. Después podrás corregir cada una.</Notice>
            </>
          )}
        </>
      )}

      <SectionTitle>Compra (opcional)</SectionTitle>
      <DateField label="Fecha de compra" field={purchase} />
      <Field label="Km al comprarlo">
        <TextField value={f.purchaseKm} onChangeText={(t) => set('purchaseKm', t)} keyboardType="number-pad" placeholder="0" />
      </Field>

      <SectionTitle>Neumáticos (opcional)</SectionTitle>
      <View style={styles.two}>
        <View style={styles.half}>
          <Field label="Medida delantera">
            <TextField value={f.tyreFront} onChangeText={(t) => set('tyreFront', t)} placeholder="205/55 R16 91V" autoCapitalize="characters" />
          </Field>
        </View>
        <View style={styles.half}>
          <Field label="Medida trasera">
            <TextField value={f.tyreRear} onChangeText={(t) => set('tyreRear', t)} placeholder="Igual" autoCapitalize="characters" />
          </Field>
        </View>
      </View>
      <View style={styles.two}>
        <View style={styles.half}>
          <Field label="Presión delantera">
            <TextField value={f.pressureFront} onChangeText={(t) => set('pressureFront', t)} placeholder="2,3 bar" />
          </Field>
        </View>
        <View style={styles.half}>
          <Field label="Presión trasera">
            <TextField value={f.pressureRear} onChangeText={(t) => set('pressureRear', t)} placeholder="2,1 bar" />
          </Field>
        </View>
      </View>
      <Text style={styles.hint}>La presión correcta está en una etiqueta en el marco de la puerta o en la tapa del depósito, o en el manual.</Text>

      <Field label="Notas">
        <TextField value={f.notes} onChangeText={(t) => set('notes', t)} placeholder="Lo que quieras apuntar" multiline style={{ minHeight: 80, paddingTop: 10 }} />
      </Field>
    </Screen>
  );
}

function SwitchLine({ label, description, value, onChange }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.switchLine}>
      <View style={{ flex: 1 }}>
        <Text style={styles.switchLabel}>{label}</Text>
        {description && <Text style={styles.hint}>{description}</Text>}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

const styles = createStyles({
  scanBox: { backgroundColor: COLORS.surface, borderRadius: 16, padding: SPACING.md, gap: SPACING.sm },
  scanTitle: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  scanText: { color: COLORS.textMuted, fontSize: 15, lineHeight: 20 },
  scanButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  two: { flexDirection: 'row', gap: SPACING.sm },
  half: { flex: 1 },
  hint: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
  switchLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.surface, borderRadius: 10, padding: SPACING.md },
  switchLabel: { color: COLORS.text, fontSize: 17 },
});
