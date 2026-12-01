/**
 * Datos del titular de la app. Los exige la ley para la política de privacidad (RGPD art. 13.1 a) y
 * para las condiciones (LSSI art. 10), y deben coincidir con el vendedor de la tienda.
 *
 * PENDIENTE: los rellena el usuario antes de publicar. Mientras estén vacíos, los textos muestran
 * "[… pendiente]" y "Contactar" avisa de que no hay correo configurado.
 */
export const OWNER = {
  /** Nombre y apellidos (persona física) o razón social */
  name: '',
  /** NIF */
  nif: '',
  /** Domicilio (puede ser el de una oficina o un apartado que admita notificaciones) */
  address: '',
  /** Correo de contacto, soporte y privacidad */
  email: '',
};

/** Nombre comercial (provisional hasta decidir el definitivo, docs/PROYECTO.md) */
export const APP_NAME = 'Rodaje';

/** Fecha de los textos legales (se cambia al modificarlos) */
export const LEGAL_UPDATED = '1 de diciembre de 2026';

const LABELS: Record<keyof typeof OWNER, string> = {
  name: 'nombre del titular',
  nif: 'NIF',
  address: 'domicilio',
  email: 'correo de contacto',
};

/** Valor del dato o un aviso visible de que falta */
export const ownerField = (k: keyof typeof OWNER, owner = OWNER) => owner[k].trim() || `[${LABELS[k]} pendiente]`;

/** Datos que faltan por rellenar (para no publicar sin ellos) */
export const missingOwnerFields = (owner = OWNER) => (Object.keys(LABELS) as (keyof typeof OWNER)[]).filter((k) => !owner[k].trim());
