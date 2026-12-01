/**
 * Utilidades de texto. Funciones puras → __tests__/format-test.ts.
 */

/** Normaliza para comparar: sin espacios sobrantes, sin mayúsculas y sin tildes */
export function normalizeForCompare(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
