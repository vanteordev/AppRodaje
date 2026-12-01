/**
 * Ayuda: contactar por correo, valorar la app y abrir enlaces (Ajustes, Ayuda). Las funciones de
 * construir enlaces son puras → __tests__/legal-test.ts.
 */
import { Alert, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { APP_NAME, OWNER } from '@/lib/legal/owner';

/** Abre un enlace fuera de la app (sin que salte el bloqueo al volver) */
export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('No se ha podido abrir el enlace', url);
  }
}

export type DeviceInfo = { appVersion: string; os: string; osVersion: string };

/**
 * Enlace "mailto:" con asunto y, al final del cuerpo, la versión de la app y del sistema (ayudan a
 * entender una incidencia; el usuario puede borrarlos antes de enviar). Nada más del dispositivo.
 */
export function contactMailto(email: string, info: DeviceInfo, subject = `${APP_NAME}: consulta o sugerencia`): string {
  const body = `\n\n\n---\n${APP_NAME} ${info.appVersion} · ${info.os} ${info.osVersion}`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const deviceInfo = (): DeviceInfo => ({
  appVersion: Constants.expoConfig?.version ?? '',
  os: Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : Platform.OS,
  osVersion: String(Platform.Version ?? ''),
});

/** Abre el correo para escribirnos; si no hay app de correo, enseña la dirección */
export async function contactUs(email = OWNER.email.trim()) {
  if (!email) {
    Alert.alert('Contactar', 'El correo de contacto todavía no está configurado.');
    return;
  }
  try {
    await Linking.openURL(contactMailto(email, deviceInfo()));
  } catch {
    Alert.alert('Contactar', `No hay ninguna app de correo configurada. Escríbenos a ${email}.`);
  }
}

/**
 * Enlace para escribir una valoración: en iOS, la página de la App Store con `action=write-review`
 * (lo que recomienda Apple para un botón); en Android, la ficha de Google Play. null si la app
 * aún no tiene ficha (`ios.appStoreUrl` / `android.playStoreUrl` en app.json).
 */
export function reviewUrl(platform: string, appStoreUrl?: string | null, playStoreUrl?: string | null): string | null {
  if (platform === 'ios' && appStoreUrl) return `${appStoreUrl}${appStoreUrl.includes('?') ? '&' : '?'}action=write-review`;
  if (platform === 'android' && playStoreUrl) return playStoreUrl;
  return null;
}

export async function rateApp() {
  const url = reviewUrl(Platform.OS, Constants.expoConfig?.ios?.appStoreUrl, Constants.expoConfig?.android?.playStoreUrl);
  if (!url) {
    Alert.alert('Valorar la app', 'Podrás valorarla en cuanto esté publicada en la App Store y en Google Play. Gracias por querer hacerlo.');
    return;
  }
  await openLink(url);
}
