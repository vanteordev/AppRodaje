import { useState } from 'react';
import { Alert, Platform, Text } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ConfirmDeleteModal from '@/components/ConfirmDeleteModal';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import { useApp } from '@/context/App';
import { getSetting, KEYS } from '@/db/settings';
import { useData } from '@/hooks/useData';
import { pickBackupFile, restoreBackup, shareBackup } from '@/lib/backup/files';
import { PARSE_ERRORS, type BackupFile } from '@/lib/backup/format';
import { formatDate, relativeDays, todayISO, daysBetween } from '@/lib/dates';
import { COLORS, createStyles } from '@/theme';

/**
 * Copia de seguridad en 3 capas (como Basket Stats): la automática del sistema, un archivo que el
 * usuario guarda donde quiera, y el recordatorio en Inicio.
 */
export default function Backup() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { data: last, reload } = useData((d) => getSetting(d, KEYS.lastBackupAt));
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<BackupFile | null>(null);

  const create = async () => {
    setBusy(true);
    try {
      await shareBackup(db);
      reload();
    } catch {
      Alert.alert('No se ha podido crear la copia');
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const r = await pickBackupFile();
    if ('status' in r) return;
    if (!r.ok) return Alert.alert('No se puede restaurar', PARSE_ERRORS[r.reason]);
    setPending(r.backup);
  };

  const lastText = last ? `${formatDate(last.slice(0, 10))} (${relativeDays(daysBetween(todayISO(), last.slice(0, 10)))})` : 'Nunca';

  return (
    <Screen>
      <Section title="Copia en un archivo" footer="Se crea un archivo con todos tus vehículos, registros, fotos y documentos. Guárdalo en Google Drive, iCloud Drive, en tu correo o donde quieras.">
        <Row icon="time-outline" label="Última copia" value={lastText} />
      </Section>
      <PrimaryButton label="Crear copia ahora" icon="cloud-upload-outline" onPress={create} loading={busy} />
      <PrimaryButton label="Restaurar una copia" variant="secondary" onPress={pick} />

      <Section title="Copia automática del sistema">
        <Text style={styles.text}>
          {Platform.OS === 'ios'
            ? 'Si tienes activada la copia de iCloud (Ajustes, tu nombre, iCloud, Copia en iCloud), los datos de la app se incluyen. Al restaurar el iPhone desde esa copia, vuelven solos.'
            : 'Si tienes activada la copia de Google (Ajustes, Google, Copia de seguridad), los datos de la app se incluyen. Al configurar un móvil nuevo con tu cuenta, vuelven solos. Tiene un límite de tamaño: con muchas fotos de facturas, haz también la copia en archivo.'}
        </Text>
      </Section>
      <Notice>Te recordaremos hacer una copia cada 15 días en Inicio.</Notice>

      <ConfirmDeleteModal
        visible={!!pending}
        confirmText="RESTAURAR"
        confirmLabel="Restaurar"
        title="Restaurar la copia"
        message={pending ? `Copia del ${formatDate(pending.createdAt.slice(0, 10))} con ${pending.summary.vehicles} vehículos (${pending.summary.vehicleNames.join(', ')}), ${pending.summary.services} mantenimientos y ${pending.summary.files} archivos. Se sustituirán todos los datos de este móvil. Escribe RESTAURAR para confirmar.` : ''}
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          try {
            await restoreBackup(db, pending!);
            setPending(null);
            changed();
            router.replace('/');
          } catch {
            setPending(null);
            Alert.alert('No se ha podido restaurar', 'Tus datos de antes siguen intactos.');
          }
        }}
      />
    </Screen>
  );
}

const styles = createStyles({
  text: { color: COLORS.text, fontSize: 15, lineHeight: 21, padding: 16 },
});
