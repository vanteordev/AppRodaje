/**
 * Copia de seguridad: crear el archivo y compartirlo, elegir un archivo y restaurarlo.
 * Se SUSTITUYEN todos los datos, en una transacción (si falla, quedan los de antes).
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { DATA_TABLES, DATABASE_VERSION, type DataTable } from '@/db/database';
import { DEVICE_SETTINGS, KEYS, setSetting } from '@/db/settings';
import { fileUri, isAppFile, listAllFilePaths } from '@/lib/files';
import { backupFileName, buildBackup, parseBackup, type BackupFile, type ParseResult, type Row } from './format';

export async function exportTables(db: SQLiteDatabase): Promise<Partial<Record<DataTable, Row[]>>> {
  const tables: Partial<Record<DataTable, Row[]>> = {};
  for (const t of DATA_TABLES) {
    let rows = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);
    if (t === 'settings') rows = rows.filter((r) => !DEVICE_SETTINGS.includes(String(r.key)));
    tables[t] = rows;
  }
  return tables;
}

export async function createBackupFile(db: SQLiteDatabase, now = new Date()): Promise<{ uri: string; backup: BackupFile }> {
  const tables = await exportTables(db);
  const files: Record<string, string> = {};
  for (const rel of await listAllFilePaths(db)) {
    if (!isAppFile(rel)) continue;
    try {
      const f = new File(fileUri(rel)!);
      if (f.exists) files[rel] = await f.base64();
    } catch {
      // Un archivo que ya no está: la copia sigue sin él
    }
  }
  const backup = buildBackup(tables, files, DATABASE_VERSION, now);
  const file = new File(Paths.cache, backupFileName(now));
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(backup));
  return { uri: file.uri, backup };
}

export async function shareBackup(db: SQLiteDatabase): Promise<BackupFile> {
  const { uri, backup } = await createBackupFile(db);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo');
  await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle: 'Guardar la copia de seguridad' });
  await setSetting(db, KEYS.lastBackupAt, backup.createdAt);
  await setSetting(db, KEYS.backupSnoozeUntil, null);
  return backup;
}

export async function pickBackupFile(): Promise<{ status: 'canceled' } | ParseResult> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.[0]) return { status: 'canceled' };
  try {
    return parseBackup(await new File(r.assets[0].uri).text(), DATABASE_VERSION);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
}

/** Sustituye los datos por los de la copia. Solo se insertan las columnas que existen en esta versión. */
export async function importTables(db: SQLiteDatabase, backup: BackupFile) {
  await db.withTransactionAsync(async () => {
    for (const t of [...DATA_TABLES].reverse()) {
      if (t === 'settings') await db.runAsync(`DELETE FROM settings WHERE key NOT IN (${DEVICE_SETTINGS.map(() => '?').join(', ')})`, DEVICE_SETTINGS);
      else await db.runAsync(`DELETE FROM ${t}`);
    }
    for (const t of DATA_TABLES) {
      const rows = backup.tables[t];
      if (!rows?.length) continue;
      const cols = new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name));
      for (const row of rows) {
        if (t === 'settings' && DEVICE_SETTINGS.includes(String(row.key))) continue;
        const keys = Object.keys(row).filter((k) => cols.has(k));
        if (!keys.length) continue;
        await db.runAsync(`INSERT OR REPLACE INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, keys.map((k) => (row[k] === undefined ? null : (row[k] as string | number | null))));
      }
    }
    await setSetting(db, KEYS.lastBackupAt, backup.createdAt);
  });
}

export async function restoreBackup(db: SQLiteDatabase, backup: BackupFile) {
  const before = await listAllFilePaths(db);
  const written = new Set<string>();
  const dir = new Directory(Paths.document, 'files');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  for (const [rel, base64] of Object.entries(backup.files)) {
    if (!isAppFile(rel)) continue;
    const f = new File(Paths.document, rel);
    if (!f.exists) f.create();
    await f.write(base64, { encoding: 'base64' });
    written.add(rel);
  }
  await importTables(db, backup);
  for (const rel of before) {
    if (written.has(rel) || !isAppFile(rel)) continue;
    try {
      const f = new File(fileUri(rel)!);
      if (f.exists) f.delete();
    } catch {
      // nada
    }
  }
}
