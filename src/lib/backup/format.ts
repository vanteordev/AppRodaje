/**
 * Formato del archivo de copia de seguridad (como en Basket Stats). Lógica pura →
 * __tests__/backup-test.ts.
 *
 * Un único archivo JSON ".rodaje" con las filas de todas las tablas y las fotos y PDF en base64 (por
 * su ruta relativa "files/<uuid>.jpg"). Una copia de una versión MÁS NUEVA de la app no se puede abrir;
 * una más antigua sí (las columnas nuevas toman su valor por defecto).
 */
import type { DataTable } from '@/db/database';

export const BACKUP_FORMAT = 'rodaje-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_EXTENSION = 'rodaje';

export type Row = Record<string, unknown>;

export type BackupSummary = { vehicles: number; services: number; files: number; vehicleNames: string[] };

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  dbVersion: number;
  createdAt: string;
  summary: BackupSummary;
  tables: Partial<Record<DataTable, Row[]>>;
  /** "files/<uuid>.jpg" → base64 */
  files: Record<string, string>;
};

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `Rodaje-copia-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.${BACKUP_EXTENSION}`;
}

export function buildBackup(tables: Partial<Record<DataTable, Row[]>>, files: Record<string, string>, dbVersion: number, now: Date): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    dbVersion,
    createdAt: now.toISOString(),
    summary: {
      vehicles: tables.vehicles?.length ?? 0,
      services: tables.services?.length ?? 0,
      files: Object.keys(files).length,
      vehicleNames: (tables.vehicles ?? []).map((v) => String(v.name)),
    },
    tables,
    files,
  };
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; reason: 'corrupt' | 'not-backup' | 'newer' };

export function parseBackup(text: string, currentDbVersion: number): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  const b = data as Partial<BackupFile>;
  if (!b || typeof b !== 'object' || b.format !== BACKUP_FORMAT || typeof b.tables !== 'object' || !b.tables) return { ok: false, reason: 'not-backup' };
  if (typeof b.dbVersion !== 'number' || b.dbVersion > currentDbVersion || (b.formatVersion ?? 0) > BACKUP_FORMAT_VERSION) return { ok: false, reason: 'newer' };
  return { ok: true, backup: { ...b, files: b.files ?? {} } as BackupFile };
}

export const PARSE_ERRORS: Record<'corrupt' | 'not-backup' | 'newer', string> = {
  corrupt: 'El archivo está dañado o incompleto. Prueba con otra copia.',
  'not-backup': 'Ese archivo no es una copia de seguridad de Rodaje.',
  newer: 'Esta copia es de una versión más nueva de la app. Actualiza la app y vuelve a intentarlo.',
};

/** Días desde la última copia (para el recordatorio) */
export function backupDue(lastBackupAt: string | null, firstDataAt: string | null, snoozeUntil: string | null, now: Date, everyDays = 15): boolean {
  if (snoozeUntil && Date.parse(snoozeUntil) > now.getTime()) return false;
  const from = lastBackupAt ?? firstDataAt;
  if (!from) return false;
  return now.getTime() - Date.parse(from) >= everyDays * 86_400_000;
}
