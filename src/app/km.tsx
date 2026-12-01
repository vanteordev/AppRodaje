import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { TextField } from '@/components/form';
import { VehicleAvatar } from '@/components/vehicle';
import { useApp } from '@/context/App';
import { addReading, listAllReadings } from '@/db/records';
import { listVehicles } from '@/db/vehicles';
import { formatDate, todayISO } from '@/lib/dates';
import { pickPhoto } from '@/lib/files';
import { formatKm, formatNumber, parseKm } from '@/lib/format';
import { ocrAvailable, readText } from '@/lib/ocr';
import { checkReading, kmNow, odometerCandidates, type KmNow } from '@/lib/rules/odometer';
import type { OdometerReading, Vehicle } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

type Item = { v: Vehicle; now: KmNow; readings: OdometerReading[] };

/**
 * Actualizar los km de todos los vehículos de una vez (o de uno). A mano o con una foto del
 * cuentakilómetros (lectura en el móvil: se proponen los números leídos y el usuario elige).
 */
export default function KmScreen() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { vehiculo } = useLocalSearchParams<{ vehiculo?: string }>();
  const [items, setItems] = useState<Item[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [warnings, setWarnings] = useState<Record<string, string | null>>({});
  const [candidates, setCandidates] = useState<Record<string, number[]>>({});
  const [reading, setReading] = useState<string | null>(null);
  const today = todayISO();

  useEffect(() => {
    (async () => {
      const [vs, rs] = await Promise.all([listVehicles(db), listAllReadings(db)]);
      setItems(
        vs
          .filter((v) => !vehiculo || v.id === vehiculo)
          .map((v) => {
            const readings = rs.filter((r) => r.vehicleId === v.id);
            return { v, readings, now: kmNow(readings, today) };
          }),
      );
    })();
  }, [db, vehiculo, today]);

  const photo = async (it: Item) => {
    const p = await pickPhoto('camera');
    if (p === 'denied') return Alert.alert('Sin permiso de cámara', 'Puedes darlo en los Ajustes del móvil.');
    if (!p) return;
    setReading(it.v.id);
    const lines = await readText(p.uri);
    setReading(null);
    const c = odometerCandidates(lines, it.now.estimated, it.now.real?.km ?? null);
    if (!c.length) return Alert.alert('No hemos leído ningún número', 'Prueba con el cuadro encendido, sin reflejos y más de cerca, o escríbelos.');
    setCandidates((x) => ({ ...x, [it.v.id]: c }));
    setValues((x) => ({ ...x, [it.v.id]: String(c[0]) }));
  };

  const save = async () => {
    let saved = 0;
    const errs: Record<string, string | null> = {};
    const warns: Record<string, string | null> = {};
    for (const it of items) {
      const raw = values[it.v.id];
      if (!raw?.trim()) continue;
      const km = parseKm(raw);
      if (km == null) {
        errs[it.v.id] = 'Escribe solo números.';
        continue;
      }
      const check = checkReading(it.readings, today, km);
      if (!check.ok) {
        errs[it.v.id] = check.error;
        continue;
      }
      if (check.warning && !warnings[it.v.id]) {
        warns[it.v.id] = check.warning;
        continue;
      }
      await addReading(db, it.v.id, today, km, candidates[it.v.id]?.includes(km) ? 'foto' : 'manual');
      saved++;
    }
    setErrors(errs);
    setWarnings(warns);
    if (Object.values(errs).some(Boolean) || Object.values(warns).some(Boolean)) {
      if (saved) changed();
      return;
    }
    if (saved) changed();
    router.back();
  };

  return (
    <Screen footer={<PrimaryButton label="Guardar" onPress={save} />}>
      <Text style={styles.intro}>Escribe lo que marca el cuentakilómetros. Con los km al día, los avisos de mantenimiento son exactos.</Text>
      {items.map((it) => (
        <View key={it.v.id} style={styles.card}>
          <View style={styles.head}>
            <VehicleAvatar type={it.v.type} photo={it.v.photo} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{it.v.name}</Text>
              <Text style={styles.small}>{it.now.real ? `Última: ${formatKm(it.now.real.km)} el ${formatDate(it.now.real.date)}` : 'Sin lecturas'}</Text>
            </View>
          </View>
          <TextField
            value={values[it.v.id] ?? ''}
            onChangeText={(t) => {
              setValues((x) => ({ ...x, [it.v.id]: t }));
              setWarnings((x) => ({ ...x, [it.v.id]: null }));
            }}
            keyboardType="number-pad"
            placeholder={it.now.estimated != null ? `Unos ${formatNumber(it.now.estimated)}` : 'Km'}
            style={styles.input}
            hasError={!!errors[it.v.id]}
            accessibilityLabel={`Km de ${it.v.name}`}
          />
          {errors[it.v.id] && <Text style={styles.error}>{errors[it.v.id]}</Text>}
          {warnings[it.v.id] && <Notice variant="warning">{`${warnings[it.v.id]} Si es correcto, pulsa Guardar otra vez.`}</Notice>}
          {(candidates[it.v.id]?.length ?? 0) > 1 && (
            <View style={styles.chips}>
              <Text style={styles.small}>También hemos leído:</Text>
              {candidates[it.v.id].slice(1).map((c) => (
                <SmallButton key={c} label={formatNumber(c)} onPress={() => setValues((x) => ({ ...x, [it.v.id]: String(c) }))} />
              ))}
            </View>
          )}
          {ocrAvailable() &&
            (reading === it.v.id ? (
              <ActivityIndicator color={COLORS.primary} />
            ) : (
              <SmallButton label="Leer de una foto del cuadro" icon="camera-outline" onPress={() => photo(it)} />
            ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = createStyles({
  intro: { color: COLORS.textMuted, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, gap: SPACING.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  small: { color: COLORS.textMuted, fontSize: 13 },
  input: { backgroundColor: COLORS.background, fontSize: 22, fontVariant: ['tabular-nums'] },
  error: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm },
});
