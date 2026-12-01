import { useEffect } from 'react';
import { Stack, router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import { AppProvider } from '@/context/App';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/database';
import { configureNotifications } from '@/lib/notifications';
import { COLORS, HEADER_OPTIONS, STATUS_BAR_STYLE } from '@/theme';

configureNotifications();

/** Al tocar un aviso, se abre su pantalla (tarea, papeles, actualizar km…) */
function useNotificationLinks() {
  useEffect(() => {
    const open = (n: Notifications.Notification | undefined) => {
      const url = n?.request.content.data?.url;
      if (typeof url === 'string' && url) router.push(url as Href);
    };
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification));
    Notifications.getLastNotificationResponseAsync()
      .then((r) => open(r?.notification))
      .catch(() => {});
    return () => sub.remove();
  }, []);
}

const H = HEADER_OPTIONS;

/**
 * Raíz: base de datos local (con migraciones), estado común y pila de pantallas. Las pantallas con
 * cabecera la activan aquí.
 */
export default function RootLayout() {
  useNotificationLinks();
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      <AppProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background }, animation: 'fade' }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'default' }} />
          <Stack.Screen name="vehiculo/editar" options={{ ...H, title: 'Vehículo' }} />
          <Stack.Screen name="vehiculo/[id]" options={{ ...H, title: '' }} />
          <Stack.Screen name="puesta-al-dia" options={{ ...H, title: 'Puesta al día' }} />
          <Stack.Screen name="tarea/[id]" options={{ ...H, title: '' }} />
          <Stack.Screen name="tarea-nueva" options={{ ...H, title: 'Tarea propia' }} />
          <Stack.Screen name="papeles/[id]" options={{ ...H, title: 'ITV y papeles' }} />
          <Stack.Screen name="itv" options={{ ...H, title: 'Resultado de la ITV' }} />
          <Stack.Screen name="seguro" options={{ ...H, title: 'Seguro' }} />
          <Stack.Screen name="fecha" options={{ ...H, title: 'Fecha' }} />
          <Stack.Screen name="mantenimiento" options={{ ...H, title: 'Mantenimiento' }} />
          <Stack.Screen name="gasto" options={{ ...H, title: 'Gasto' }} />
          <Stack.Screen name="repostaje" options={{ ...H, title: 'Repostaje' }} />
          <Stack.Screen name="km" options={{ ...H, title: 'Actualizar km' }} />
          <Stack.Screen name="documentos/[id]" options={{ ...H, title: 'Documentos' }} />
          <Stack.Screen name="conductores" options={{ ...H, title: 'Conductores y carnés' }} />
          <Stack.Screen name="talleres" options={{ ...H, title: 'Talleres' }} />
          <Stack.Screen name="avisos" options={{ ...H, title: 'Avisos' }} />
          <Stack.Screen name="tiempo" options={{ ...H, title: 'Tiempo' }} />
          <Stack.Screen name="listas" options={{ ...H, title: 'Listas de comprobación' }} />
          <Stack.Screen name="lista/[clave]" options={{ ...H, title: '' }} />
          <Stack.Screen name="copia-seguridad" options={{ ...H, title: 'Copia de seguridad' }} />
          <Stack.Screen name="suscripcion" options={{ ...H, title: 'Premium', presentation: 'modal' }} />
          <Stack.Screen name="privacidad" options={{ ...H, title: 'Privacidad' }} />
          <Stack.Screen name="ayuda" options={{ ...H, title: 'Ayuda' }} />
          <Stack.Screen name="textos/[doc]" options={{ ...H, title: '' }} />
        </Stack>
        <StatusBar style={STATUS_BAR_STYLE} />
      </AppProvider>
    </SQLiteProvider>
  );
}
