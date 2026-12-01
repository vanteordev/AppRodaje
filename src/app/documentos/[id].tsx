import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '@/components/Card';
import EmptyState from '@/components/EmptyState';
import { addFileFlow, openStoredFile } from '@/components/FileStrip';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { useData } from '@/hooks/useData';
import { formatDate } from '@/lib/dates';
import { fileUri, listVehicleFiles, removeFile, updateFileMeta } from '@/lib/files';
import type { StoredFile } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

const CONTEXT: Record<string, string> = { vehicle: 'Documento', service: 'Factura de mantenimiento', itv: 'ITV', expense: 'Tique o factura' };

const TITLES = ['Permiso de circulación', 'Ficha técnica', 'Póliza del seguro', 'Recibo del impuesto', 'Garantía', 'Otro'];

type Doc = StoredFile & { context: string };

/** Todos los documentos del vehículo: los suyos y las fotos de facturas, ITV y gastos */
export default function Documents() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: files, reload } = useData((d) => listVehicleFiles(d, id), [id]);
  const [editing, setEditing] = useState<Doc | null>(null);
  const expiry = useDateField(null);

  const add = () =>
    Alert.alert('¿Qué documento es?', undefined, [
      ...TITLES.map((t) => ({
        text: t,
        onPress: async () => {
          if (await addFileFlow(db, 'vehicle', id, t === 'Otro' ? undefined : t)) {
            reload();
            changed();
          }
        },
      })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  const options = (f: Doc) =>
    Alert.alert(f.title ?? CONTEXT[f.context], f.expiry ? `Caduca el ${formatDate(f.expiry)}` : undefined, [
      { text: 'Abrir o compartir', onPress: () => openStoredFile(f) },
      ...(f.context === 'vehicle'
        ? [
            {
              text: f.expiry ? 'Cambiar la caducidad' : 'Poner caducidad',
              onPress: () => {
                expiry.setIso(f.expiry);
                setEditing(f);
              },
            },
          ]
        : []),
      {
        text: 'Borrar',
        style: 'destructive' as const,
        onPress: async () => {
          await removeFile(db, f);
          reload();
          changed();
        },
      },
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  const saveExpiry = async () => {
    if (!editing || expiry.invalid) return;
    await updateFileMeta(db, editing.id, editing.title, expiry.iso);
    setEditing(null);
    reload();
    changed();
  };

  return (
    <Screen footer={<PrimaryButton label="Añadir documento" icon="add" onPress={add} />}>
      {editing && (
        <Card title={`Caducidad: ${editing.title ?? 'documento'}`} icon="calendar-outline">
          <DateField label="Caduca el" field={expiry} hint="Te avisaremos 30 días antes. Déjalo vacío para quitarla." />
          <View style={styles.row}>
            <SmallButton label="Guardar" onPress={saveExpiry} />
            <SmallButton label="Cancelar" onPress={() => setEditing(null)} />
          </View>
        </Card>
      )}
      {files && !files.length && <EmptyState icon="folder-open-outline" title="Sin documentos" text="Guarda aquí el permiso de circulación, la ficha técnica, la póliza y las facturas. Solo se guardan en tu móvil y en tus copias de seguridad." />}
      <View style={styles.grid}>
        {(files ?? []).map((f) => (
          <Pressable key={f.id} onPress={() => options(f)} accessibilityRole="button" accessibilityLabel={f.title ?? CONTEXT[f.context]} style={styles.item}>
            <View style={styles.thumb}>{f.kind === 'foto' ? <Image source={{ uri: fileUri(f.path)! }} style={styles.img} contentFit="cover" /> : <Ionicons name="document-text-outline" size={36} color={COLORS.primary} />}</View>
            <Text style={styles.title} numberOfLines={2}>
              {f.title ?? CONTEXT[f.context]}
            </Text>
            <Text style={styles.sub}>{f.expiry ? `Caduca ${formatDate(f.expiry)}` : formatDate(f.createdAt.slice(0, 10))}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = createStyles({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  item: { width: '48%', backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.sm, gap: 4 },
  thumb: { height: 110, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  title: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  sub: { color: COLORS.textMuted, fontSize: 12 },
  row: { flexDirection: 'row', gap: SPACING.sm },
});
