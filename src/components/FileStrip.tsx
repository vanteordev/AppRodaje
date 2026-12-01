/**
 * Fotos y PDF de un registro (factura, informe de ITV…): miniaturas, añadir con la cámara, la galería
 * o un PDF, abrir y borrar.
 */
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '@/context/App';
import { useData } from '@/hooks/useData';
import { addFile, fileUri, listFiles, persistFile, pickPdf, pickPhoto, removeFile } from '@/lib/files';
import type { FileOwner, StoredFile } from '@/lib/types';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

export async function addFileFlow(db: ReturnType<typeof useSQLiteContext>, ownerType: FileOwner, ownerId: string, title?: string): Promise<boolean> {
  return new Promise((resolve) => {
    const run = async (kind: 'camera' | 'library' | 'pdf') => {
      try {
        const picked = kind === 'pdf' ? await pickPdf() : await pickPhoto(kind);
        if (picked === 'denied') {
          Alert.alert('Sin permiso de cámara', 'Puedes darlo en los Ajustes del móvil, o elegir una foto de la galería.');
          return resolve(false);
        }
        if (!picked) return resolve(false);
        const rel = await persistFile(picked.uri, picked.ext);
        await addFile(db, { ownerType, ownerId, kind: picked.kind, path: rel, title: title ?? null });
        resolve(true);
      } catch {
        Alert.alert('No se ha podido guardar el archivo');
        resolve(false);
      }
    };
    Alert.alert('Añadir', undefined, [
      { text: 'Hacer una foto', onPress: () => run('camera') },
      { text: 'Elegir de la galería', onPress: () => run('library') },
      { text: 'Elegir un PDF', onPress: () => run('pdf') },
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
    ]);
  });
}

export async function openStoredFile(f: StoredFile) {
  const uri = fileUri(f.path);
  if (!uri) return;
  try {
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: f.kind === 'pdf' ? 'application/pdf' : 'image/jpeg', dialogTitle: f.title ?? 'Documento' });
  } catch {
    // nada
  }
}

export default function FileStrip({ ownerType, ownerId, title = 'Fotos y documentos', addLabel = 'Añadir foto o PDF' }: { ownerType: FileOwner; ownerId: string; title?: string; addLabel?: string }) {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { data: files, reload } = useData((d) => listFiles(d, ownerType, ownerId), [ownerType, ownerId]);

  const add = async () => {
    if (await addFileFlow(db, ownerType, ownerId)) {
      reload();
      changed();
    }
  };
  const ask = (f: StoredFile) =>
    Alert.alert(f.title ?? (f.kind === 'pdf' ? 'PDF' : 'Foto'), undefined, [
      { text: 'Abrir o compartir', onPress: () => openStoredFile(f) },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await removeFile(db, f);
          reload();
          changed();
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {(files ?? []).map((f) => (
          <Pressable key={f.id} onPress={() => ask(f)} accessibilityRole="button" accessibilityLabel={f.title ?? 'Archivo'} style={styles.thumb}>
            {f.kind === 'foto' ? <Image source={{ uri: fileUri(f.path)! }} style={styles.img} contentFit="cover" /> : <Ionicons name="document-text-outline" size={30} color={COLORS.primary} />}
          </Pressable>
        ))}
        <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={addLabel} style={[styles.thumb, styles.add]}>
          <Ionicons name="camera-outline" size={24} color={COLORS.primary} />
          <Text style={styles.addText}>Añadir</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = createStyles({
  box: { gap: SPACING.sm },
  title: { color: COLORS.textMuted, fontSize: 13, textTransform: 'uppercase', paddingHorizontal: SPACING.md },
  strip: { gap: SPACING.sm },
  thumb: { width: 84, height: 84, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  add: { borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft, gap: 2 },
  addText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
});
