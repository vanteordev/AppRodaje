/**
 * Reconocimiento de texto EN EL MÓVIL (Apple Vision en iPhone, Google ML Kit en Android) con el
 * módulo nativo de expo-text-extractor. En Expo Go el módulo no existe y la app pide escribir los datos
 * a mano.
 *
 * Se usa `requireOptionalNativeModule`, que devuelve null si el módulo no está, en vez de importar el
 * paquete: su índice llama a `requireNativeModule`, que lanza un error al cargarse en Expo Go y Metro
 * lo muestra en pantalla aunque se capture.
 */
import { requireOptionalNativeModule } from 'expo';

type Extractor = { isSupported: boolean; extractTextFromImage: (path: string) => Promise<string[]> };

let cached: Extractor | null | undefined;

function extractor(): Extractor | null {
  if (cached !== undefined) return cached;
  try {
    const mod = requireOptionalNativeModule<Extractor>('ExpoTextExtractor');
    cached = mod?.isSupported ? mod : null;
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
    // El módulo espera la ruta sin "file://" (como hace el propio paquete)
    return await ex.extractTextFromImage(uri.replace('file://', ''));
  } catch {
    return [];
  }
}
