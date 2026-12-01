import type { SQLiteDatabase } from 'expo-sqlite';

/** Nombre del archivo de base de datos dentro del dispositivo */
export const DATABASE_NAME = 'rodaje.db';

/**
 * Versión actual del esquema. Para cambiar la estructura: subir el número y añadir un bloque
 * `if (version < N)` en `migrateDbIfNeeded`. Así los datos de los usuarios se conservan.
 */
export const DATABASE_VERSION = 1;

/** Se ejecuta al abrir la app (SQLiteProvider, onInit), antes de pintar ninguna pantalla */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    return;
  }

  if (version < 1) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS settings (
        key    TEXT PRIMARY KEY NOT NULL,
        value  TEXT
      );

      -- Vehículos. Fechas ISO (AAAA-MM-DD), km enteros, importes en céntimos.
      CREATE TABLE IF NOT EXISTS vehicles (
        id                  TEXT PRIMARY KEY NOT NULL,
        type                TEXT NOT NULL,              -- turismo | moto | ciclomotor | furgoneta | autocaravana | quad
        itv_category        TEXT NOT NULL,              -- M1 | N1 | L | L1e
        name                TEXT NOT NULL,
        color               TEXT,
        photo               TEXT,                       -- ruta relativa (files/<uuid>.jpg)
        plate               TEXT,
        brand               TEXT,
        model               TEXT,
        version             TEXT,
        vin                 TEXT,
        first_registration  TEXT,
        fuel                TEXT NOT NULL DEFAULT 'gasolina',
        cc                  INTEGER,
        power_kw            REAL,
        automatic           INTEGER NOT NULL DEFAULT 0,
        timing              TEXT NOT NULL DEFAULT 'nose',  -- correa | cadena | nose
        final_drive         TEXT,                       -- cadena | correa | cardan (motos)
        two_stroke          INTEGER NOT NULL DEFAULT 0,
        cvt                 INTEGER NOT NULL DEFAULT 0, -- variador (scooter)
        severe_use          INTEGER NOT NULL DEFAULT 0,
        special_use         TEXT NOT NULL DEFAULT 'ninguno',
        historic            INTEGER NOT NULL DEFAULT 0,
        purchase_date       TEXT,
        purchase_km         INTEGER,
        tyre_front          TEXT,
        tyre_rear           TEXT,
        pressure_front      TEXT,
        pressure_rear       TEXT,
        ev_range_km         INTEGER,
        label_override      TEXT,
        itv_next_override   TEXT,
        archived            INTEGER NOT NULL DEFAULT 0,
        sort                INTEGER NOT NULL DEFAULT 0,
        notes               TEXT,
        created_at          TEXT NOT NULL
      );

      -- Lecturas del cuentakilómetros
      CREATE TABLE IF NOT EXISTS odometer (
        id          TEXT PRIMARY KEY NOT NULL,
        vehicle_id  TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date        TEXT NOT NULL,
        km          INTEGER NOT NULL,
        source      TEXT NOT NULL DEFAULT 'manual'
      );
      CREATE INDEX IF NOT EXISTS idx_odometer_vehicle ON odometer(vehicle_id, date);

      -- Tareas del plan de mantenimiento (de la plantilla o propias)
      CREATE TABLE IF NOT EXISTS tasks (
        id               TEXT PRIMARY KEY NOT NULL,
        vehicle_id       TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        key              TEXT NOT NULL,
        name             TEXT NOT NULL,
        kind             TEXT NOT NULL DEFAULT 'revision',
        interval_km      INTEGER,
        interval_months  REAL,
        active           INTEGER NOT NULL DEFAULT 1,
        custom           INTEGER NOT NULL DEFAULT 0,  -- 1 = el usuario cambió el intervalo o la creó él
        last_date        TEXT,
        last_km          INTEGER,
        notes            TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_tasks_vehicle ON tasks(vehicle_id);

      CREATE TABLE IF NOT EXISTS workshops (
        id       TEXT PRIMARY KEY NOT NULL,
        name     TEXT NOT NULL,
        phone    TEXT,
        address  TEXT,
        notes    TEXT
      );

      -- Mantenimientos y reparaciones (en el taller o hechos por uno mismo)
      CREATE TABLE IF NOT EXISTS services (
        id           TEXT PRIMARY KEY NOT NULL,
        vehicle_id   TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date         TEXT NOT NULL,
        km           INTEGER,
        workshop_id  TEXT REFERENCES workshops(id) ON DELETE SET NULL,
        parts_cents  INTEGER,
        labor_cents  INTEGER,
        total_cents  INTEGER,
        diy          INTEGER NOT NULL DEFAULT 0,
        notes        TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_services_vehicle ON services(vehicle_id, date);

      CREATE TABLE IF NOT EXISTS service_tasks (
        service_id  TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
        task_id     TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        PRIMARY KEY (service_id, task_id)
      );

      CREATE TABLE IF NOT EXISTS expenses (
        id           TEXT PRIMARY KEY NOT NULL,
        vehicle_id   TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date         TEXT NOT NULL,
        category     TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        km           INTEGER,
        service_id   TEXT REFERENCES services(id) ON DELETE CASCADE,
        notes        TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_expenses_vehicle ON expenses(vehicle_id, date);

      -- Repostajes y recargas (cantidad en litros o kWh)
      CREATE TABLE IF NOT EXISTS fuel (
        id           TEXT PRIMARY KEY NOT NULL,
        vehicle_id   TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date         TEXT NOT NULL,
        km           INTEGER NOT NULL,
        quantity     REAL NOT NULL,
        total_cents  INTEGER,
        full         INTEGER NOT NULL DEFAULT 1,
        notes        TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_fuel_vehicle ON fuel(vehicle_id, km);

      CREATE TABLE IF NOT EXISTS itv (
        id          TEXT PRIMARY KEY NOT NULL,
        vehicle_id  TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date        TEXT NOT NULL,
        result      TEXT NOT NULL,               -- favorable | desfavorable | negativa
        station     TEXT,
        defects     TEXT,
        cost_cents  INTEGER,
        next_due    TEXT                          -- la siguiente según la tarjeta o calculada al guardar
      );
      CREATE INDEX IF NOT EXISTS idx_itv_vehicle ON itv(vehicle_id, date);

      CREATE TABLE IF NOT EXISTS insurance (
        vehicle_id         TEXT PRIMARY KEY NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        company            TEXT,
        policy             TEXT,
        expiry             TEXT,
        amount_cents       INTEGER,
        assistance_phone   TEXT,
        coverage           TEXT
      );

      -- Impuesto de circulación, revisión de la V16 y otras fechas propias
      CREATE TABLE IF NOT EXISTS obligations (
        id             TEXT PRIMARY KEY NOT NULL,
        vehicle_id     TEXT REFERENCES vehicles(id) ON DELETE CASCADE,
        kind           TEXT NOT NULL,
        name           TEXT NOT NULL,
        due_date       TEXT,
        period_months  INTEGER,
        amount_cents   INTEGER
      );

      CREATE TABLE IF NOT EXISTS drivers (
        id        TEXT PRIMARY KEY NOT NULL,
        name      TEXT NOT NULL,
        licenses  TEXT NOT NULL DEFAULT 'B',
        expiry    TEXT,
        notes     TEXT
      );

      -- Fotos y PDF (facturas, permiso, póliza, informes de ITV…)
      CREATE TABLE IF NOT EXISTS files (
        id          TEXT PRIMARY KEY NOT NULL,
        owner_type  TEXT NOT NULL,               -- vehicle | service | itv | expense
        owner_id    TEXT NOT NULL,
        kind        TEXT NOT NULL,               -- foto | pdf
        path        TEXT NOT NULL,               -- ruta relativa (files/<uuid>.jpg)
        title       TEXT,
        expiry      TEXT,
        created_at  TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_files_owner ON files(owner_type, owner_id);

      -- Previsión del tiempo guardada por horas (opcional)
      CREATE TABLE IF NOT EXISTS weather (
        time    TEXT PRIMARY KEY NOT NULL,
        precip  REAL NOT NULL,
        temp    REAL
      );
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

/** Tablas con datos del usuario, en orden de inserción (para la copia de seguridad) */
export const DATA_TABLES = ['workshops', 'vehicles', 'odometer', 'tasks', 'services', 'service_tasks', 'expenses', 'fuel', 'itv', 'insurance', 'obligations', 'drivers', 'files', 'settings'] as const;
export type DataTable = (typeof DATA_TABLES)[number];
