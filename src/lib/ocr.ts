/**
 * Reconocimiento de texto EN EL MÓVIL (Apple Vision en iPhone, Google ML Kit en Android) con
 * expo-text-extractor. Es un módulo nativo: en Expo Go no existe y la app pide escribir los datos a
 * mano. Se carga con require() dentro de un try para que su ausencia no rompa la app.
 */
type Extractor = { isSupported: boolean; extractTextFromImage: (uri: string) => Promise<string[]> };

let cached: Extractor | null | undefined;

function extractor(): Extractor | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-text-extractor') as Extractor;
    cached = mod.isSupported ? mod : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** ¿Se puede leer texto de fotos en este móvil? (no en Expo Go) */
export const ocrAvailable = () => extractor() != null;

/** Líneas de texto reconocidas en una imagen (vacío si no se puede) */
export async function readText(uri: string): Promise<string[]> {
  const ex = extractor();
  if (!ex) return [];
  try {
    return await ex.extractTextFromImage(uri);
  } catch {
    return [];
  }
}
