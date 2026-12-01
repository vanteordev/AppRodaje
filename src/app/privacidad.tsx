import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ConfirmDeleteModal from '@/components/ConfirmDeleteModal';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import { useApp } from '@/context/App';
import { DATA_TABLES } from '@/db/database';
import { deleteAllStoredFiles } from '@/lib/files';
import { openAppSettings } from '@/lib/system';
import { COLORS, createStyles } from '@/theme';

/** Privacidad: qué sale del móvil (casi nada), permisos, textos legales y borrar todos los datos */
export default function Privacy() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const [deleting, setDeleting] = useState(false);

  return (
    <Screen>
      <Text style={styles.text}>Tus vehículos, registros, facturas y documentos se guardan solo en este móvil. No hay cuentas, servidores, anuncios ni analítica. Lo único que puede salir, si lo activas, es una ubicación aproximada para la previsión del tiempo.</Text>
      <Section title="Documentos">
        <Row icon="shield-checkmark-outline" label="Política de privacidad" onPress={() => router.push('/textos/privacidad')} />
        <Row icon="reader-outline" label="Condiciones de uso" onPress={() => router.push('/textos/condiciones')} />
      </Section>
      <Section title="Permisos" footer="Cámara, fotos, avisos y ubicación se pueden quitar cuando quieras en los Ajustes del móvil.">
        <Row icon="settings-outline" label="Abrir los ajustes de la app" onPress={openAppSettings} />
        <Row icon="rainy-outline" label="Previsión del tiempo" onPress={() => router.push('/tiempo')} />
      </Section>
      <Section>
        <Row icon="trash-outline" label="Borrar todos los datos" danger onPress={() => setDeleting(true)} />
      </Section>
      <ConfirmDeleteModal
        visible={deleting}
        confirmText="BORRAR"
        title="Borrar todos los datos"
        message="Se borrarán todos tus vehículos, registros, fotos, documentos y ajustes de este móvil. No se puede deshacer. Si quieres conservarlos, haz antes una copia de seguridad. Escribe BORRAR para confirmar."
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          await db.withTransactionAsync(async () => {
            for (const t of [...DATA_TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`);
            await db.runAsync('DELETE FROM weather');
          });
          deleteAllStoredFiles();
          setDeleting(false);
          changed();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

const styles = createStyles({
  text: { color: COLORS.text, fontSize: 15, lineHeight: 21 },
});
