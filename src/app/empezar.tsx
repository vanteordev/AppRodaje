import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { KEYS, setSetting } from '@/db/settings';
import { pickBackupFile, restoreBackup } from '@/lib/backup/files';
import { PARSE_ERRORS } from '@/lib/backup/format';
import { nowIso } from '@/lib/id';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** ¿Cómo quieres empezar? Primer vehículo o restaurar una copia, con la aceptación de los textos legales */
export default function Start() {
  const db = useSQLiteContext();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    await setSetting(db, KEYS.termsAccepted, nowIso());
  };

  const first = async () => {
    await accept();
    router.push({ pathname: '/vehiculo/editar', params: { primero: '1' } });
  };

  const restore = async () => {
    await accept();
    const r = await pickBackupFile();
    if ('status' in r) return;
    if (!r.ok) return Alert.alert('No se puede restaurar', PARSE_ERRORS[r.reason]);
    setBusy(true);
    try {
      await restoreBackup(db, r.backup);
      await setSetting(db, KEYS.onboarded, '1');
      router.replace('/permisos');
    } catch {
      Alert.alert('No se ha podido restaurar la copia', 'Prueba otra vez o con otro archivo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <>
          <Pressable onPress={() => setAccepted((a) => !a)} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} style={styles.accept}>
            <Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={24} color={COLORS.primary} />
            <Text style={styles.acceptText}>
              Acepto las{' '}
              <Text style={styles.link} onPress={() => router.push('/textos/condiciones')}>
                condiciones de uso
              </Text>{' '}
              y he leído la{' '}
              <Text style={styles.link} onPress={() => router.push('/textos/privacidad')}>
                política de privacidad
              </Text>
            </Text>
          </Pressable>
          <PrimaryButton label="Añadir mi primer vehículo" icon="add" onPress={first} disabled={!accepted} />
          <PrimaryButton label="Restaurar una copia de seguridad" variant="secondary" onPress={restore} disabled={!accepted} loading={busy} />
        </>
      }
    >
      <View style={styles.head}>
        <Text style={styles.title}>¿Cómo quieres empezar?</Text>
        <Text style={styles.text}>Si ya usabas la app en otro móvil, restaura tu copia de seguridad. Si no, añade tu primer vehículo: con una foto del permiso de circulación se rellenan casi todos los datos.</Text>
      </View>
      <View style={styles.box}>
        {[
          ['camera-outline', 'Foto del permiso de circulación', 'La app lee los datos en tu móvil. Tú los revisas antes de guardar.'],
          ['construct-outline', 'Plan de mantenimiento automático', 'Según el tipo de vehículo, el combustible y cómo lo usas.'],
          ['shield-checkmark-outline', 'ITV, seguro e impuesto', 'Con la normativa de la DGT y avisos con tiempo.'],
        ].map(([icon, t, d]) => (
          <View key={t} style={styles.item}>
            <Ionicons name={icon as 'camera-outline'} size={24} color={COLORS.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{t}</Text>
              <Text style={styles.itemText}>{d}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = createStyles({
  head: { gap: SPACING.sm, marginTop: SPACING.lg },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '700' },
  text: { color: COLORS.textMuted, fontSize: 17, lineHeight: 24 },
  box: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, gap: SPACING.md },
  item: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  itemTitle: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  itemText: { color: COLORS.textMuted, fontSize: 15 },
  accept: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center', paddingVertical: SPACING.sm },
  acceptText: { flex: 1, color: COLORS.text, fontSize: 15, lineHeight: 20 },
  link: { color: COLORS.primary, fontWeight: '600' },
});
