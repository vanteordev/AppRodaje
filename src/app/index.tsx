import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { getSetting, KEYS } from '@/db/settings';
import { rescheduleAll } from '@/lib/notifications';
import { refreshWeather } from '@/lib/weatherService';
import { COLORS, createStyles } from '@/theme';

const MIN_MS = 800;

/**
 * Carga: el coche avanza mientras se reprograman los avisos y, si está activado, se actualiza la
 * previsión del tiempo. Después, bienvenida (primera vez) o Inicio.
 */
export default function Loading() {
  const db = useSQLiteContext();
  const [move] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.loop(Animated.timing(move, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })).start();
    let alive = true;
    (async () => {
      const started = Date.now();
      const onboarded = await getSetting(db, KEYS.onboarded);
      if (onboarded) {
        rescheduleAll(db);
        refreshWeather(db).catch(() => {});
      }
      const wait = Math.max(0, MIN_MS - (Date.now() - started));
      setTimeout(() => {
        if (alive) router.replace(onboarded ? '/(tabs)/inicio' : '/bienvenida');
      }, wait);
    })();
    return () => {
      alive = false;
    };
  }, [db, move]);

  const translateX = move.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] });
  return (
    <View style={styles.container}>
      <Animated.View style={{ transform: [{ translateX }] }}>
        <MaterialCommunityIcons name="car-side" size={72} color={COLORS.primary} />
      </Animated.View>
      <View style={styles.road} />
      <Text style={styles.text}>Cargando…</Text>
    </View>
  );
}

const styles = createStyles({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: COLORS.background },
  road: { width: 140, height: 3, borderRadius: 2, backgroundColor: COLORS.primarySoft },
  text: { color: COLORS.textMuted, fontSize: 15 },
});
