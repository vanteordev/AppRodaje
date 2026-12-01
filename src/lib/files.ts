/**
 * Fotos y PDF guardados por la app (facturas, permiso, póliza, informes de la ITV, foto del vehículo).
 *
 * Se guardan en la carpeta de documentos de la app, en "files/<uuid>.jpg|pdf", y en la BD solo la ruta
 * RELATIVA: en iPhone la carpeta de la app cambia al actualizarla o al restaurar desde iCloud, así que
 * la ruta completa se calcula al leerla (fileUri). Entra en la copia automática del sistema.
 */
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, nowIso } from '@/lib/id';
import type { FileOwner, StoredFile } from '@/lib/types';

/** Lado mayor de las fotos guardadas: se leen bien las facturas y ocupan poco */
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.7;

export const FILES_DIR = 'files';

/** "files/<uuid>.jpg" → ruta completa válida hoy */
export function fileUri(rel: string | null | undefined, documentUri: string = Paths.document.uri): string | null {
  if (!rel) return null;
  if (/^(file|content|ph|https?):/.test(rel)) return rel;
  return `${documentUri.replace(/\/+$/, '')}/${rel.replace(/^\/+/, '')}`;
}

/** ¿Es una ruta de la app? (para la copia de seguridad) */
export const isAppFile = (rel: string) => /^files\/[A-Za-z0-9-]+\.(jpg|jpeg|png|pdf)$/.test(rel);

export type PickedFile = { uri: string; kind: 'foto' | 'pdf'; ext: 'jpg' | 'pdf' } | null;

/** Cámara o galería; reduce y comprime. null si se cancela; 'denied' si no hay permiso de cámara */
export async function pickPhoto(source: 'camera' | 'library', square = false): Promise<PickedFile | 'denied'> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: square, aspect: square ? [4, 3] : undefined };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return 'denied';
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || !result.assets?.[0]) return null;
  const a = result.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  if (a.width > MAX_SIDE || a.height > MAX_SIDE) ctx.resize(a.width >= a.height ? { width: MAX_SIDE, height: null } : { width: null, height: MAX_SIDE });
  const img = await ctx.renderAsync();
  const saved = await img.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return { uri: saved.uri, kind: 'foto', ext: 'jpg' };
}

/** Selector de documentos para un PDF */
export async function pickPdf(): Promise<PickedFile> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.[0]) return null;
  return { uri: r.assets[0].uri, kind: 'pdf', ext: 'pdf' };
}

/** Copia un archivo temporal a la carpeta de la app y devuelve su ruta relativa */
export async function persistFile(tempUri: string, ext: 'jpg' | 'pdf'): Promise<string> {
  const dir = new Directory(Paths.document, FILES_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const name = `${newId()}.${ext}`;
  await new File(tempUri).copy(new File(dir, name));
  return `${FILES_DIR}/${name}`;
}

export function deleteStoredFile(rel: string | null | undefined) {
  const uri = fileUri(rel);
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Un archivo que ya no está no es un error para el usuario
  }
}

export function deleteAllStoredFiles() {
  try {
    const dir = new Directory(Paths.document, FILES_DIR);
    if (dir.exists) dir.delete();
  } catch {
    // nada
  }
}

// --- BD ---

type Row = Record<string, unknown>;
const toFile = (r: Row): StoredFile => ({
  id: String(r.id),
  ownerType: r.owner_type as FileOwner,
  ownerId: String(r.owner_id),
  kind: r.kind as StoredFile['kind'],
  path: String(r.path),
  title: r.title == null ? null : String(r.title),
  expiry: r.expiry == null ? null : String(r.expiry),
  createdAt: String(r.created_at),
});

export async function listFiles(db: SQLiteDatabase, ownerType: FileOwner, ownerId: string): Promise<StoredFile[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM files WHERE owner_type = ? AND owner_id = ? ORDER BY created_at DESC', [ownerType, ownerId]);
  return rows.map(toFile);
}

/** Todos los documentos de un vehículo (los suyos y los de sus mantenimientos, ITV y gastos) */
export async function listVehicleFiles(db: SQLiteDatabase, vehicleId: string): Promise<(StoredFile & { context: string })[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT f.*, 'vehicle' AS ctx FROM files f WHERE f.owner_type = 'vehicle' AND f.owner_id = ?
     UNION ALL SELECT f.*, 'service' FROM files f JOIN services s ON s.id = f.owner_id WHERE f.owner_type = 'service' AND s.vehicle_id = ?
     UNION ALL SELECT f.*, 'itv' FROM files f JOIN itv i ON i.id = f.owner_id WHERE f.owner_type = 'itv' AND i.vehicle_id = ?
     UNION ALL SELECT f.*, 'expense' FROM files f JOIN expenses e ON e.id = f.owner_id WHERE f.owner_type = 'expense' AND e.vehicle_id = ?
     ORDER BY created_at DESC`,
    [vehicleId, vehicleId, vehicleId, vehicleId],
  );
  return rows.map((r) => ({ ...toFile(r), context: String(r.ctx) }));
}

export async function listExpiringFiles(db: SQLiteDatabase): Promise<StoredFile[]> {
  const rows = await db.getAllAsync<Row>("SELECT * FROM files WHERE expiry IS NOT NULL AND owner_type = 'vehicle'");
  return rows.map(toFile);
}

export async function addFile(db: SQLiteDatabase, f: { ownerType: FileOwner; ownerId: string; kind: 'foto' | 'pdf'; path: string; title?: string | null; expiry?: string | null }): Promise<string> {
  const id = newId();
  await db.runAsync('INSERT INTO files (id, owner_type, owner_id, kind, path, title, expiry, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, f.ownerType, f.ownerId, f.kind, f.path, f.title ?? null, f.expiry ?? null, nowIso()]);
  return id;
}

export async function updateFileMeta(db: SQLiteDatabase, id: string, title: string | null, expiry: string | null) {
  await db.runAsync('UPDATE files SET title = ?, expiry = ? WHERE id = ?', [title, expiry, id]);
}

export async function removeFile(db: SQLiteDatabase, f: StoredFile) {
  await db.runAsync('DELETE FROM files WHERE id = ?', [f.id]);
  deleteStoredFile(f.path);
}

/** Todas las rutas de archivos usadas (para la copia de seguridad) */
export async function listAllFilePaths(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ p: string }>('SELECT path AS p FROM files UNION SELECT photo AS p FROM vehicles WHERE photo IS NOT NULL');
  return rows.map((r) => r.p);
}
