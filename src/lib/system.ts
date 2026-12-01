import { Alert, Linking } from 'react-native';

/** Ajustes de la propia app en el sistema (para conceder un permiso denegado) */
export async function openAppSettings() {
  try {
    await Linking.openSettings();
  } catch {
    Alert.alert('No se ha podido abrir', 'Ábrelo desde los Ajustes del móvil.');
  }
}
