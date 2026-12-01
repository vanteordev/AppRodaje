/**
 * Base de datos SQLite REAL para las pruebas (sql.js, SQLite compilado a WebAssembly que funciona en
 * el portátil). Imita la parte de la API de expo-sqlite que usa la app (execAsync, runAsync,
 * getFirstAsync, getAllAsync, withTransactionAsync), así que el código de src/db se prueba tal cual,
 * con las mismas migraciones, claves foráneas y borrados en cascada.
 */
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { migrateDbIfNeeded } from '@/db/database';

export type TestDb = SQLiteDatabase & { raw: Database; count: (table: string) => number };

const toParams = (params?: unknown) =>
  (Array.isArray(params) ? params : params == null ? [] : [params]).map((v) =>
    v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v,
  ) as SqlValue[];

/** BD vacía (sin migrar) */
export async function createRawTestDb(): Promise<TestDb> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();

  const all = (sql: string, params?: unknown) => {
    const stmt = raw.prepare(sql);
    stmt.bind(toParams(params));
    const rows: Record<string, unknown>[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  };

  const db = {
    raw,
    execAsync: async (sql: string) => {
      raw.exec(sql);
    },
    runAsync: async (sql: string, params?: unknown) => {
      raw.run(sql, toParams(params));
      return { changes: raw.getRowsModified(), lastInsertRowId: 0 };
    },
    getAllAsync: async (sql: string, params?: unknown) => all(sql, params),
    getFirstAsync: async (sql: string, params?: unknown) => all(sql, params)[0] ?? null,
    withTransactionAsync: async (fn: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    count: (table: string) => Number(all(`SELECT COUNT(*) AS n FROM ${table}`)[0].n),
  };
  return db as unknown as TestDb;
}

/** BD con todas las migraciones aplicadas (como al abrir la app) */
export async function createTestDb(): Promise<TestDb> {
  const db = await createRawTestDb();
  await migrateDbIfNeeded(db);
  return db;
}
