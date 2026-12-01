import * as Crypto from 'expo-crypto';

/** Identificador único (UUID v4) para las filas de la BD y los archivos */
export const newId = () => Crypto.randomUUID();

/** Momento actual en ISO completo (para created_at) */
export const nowIso = () => new Date().toISOString();
