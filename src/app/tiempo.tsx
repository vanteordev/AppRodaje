import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as Location from 'expo-location';
import Card from '@/components/Card';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { Row, Section, SwitchRow } from '@/components/SettingsList';
import { OptionList } from '@/components/inputs';
import { useApp } from '@/context/App';
import { DEFAULT_WEATHER_META, KEYS, loadWeatherPrefs, saveWeatherPrefs, setJson, type WeatherPrefs } from '@/db/settings';
import { formatNumber } from '@/lib/format';
import { LINKS } from '@/lib/rules/legal';
import { PROVINCES, rainBetween, roundCoord, type HourWeather, type WeatherAdvice } from '@/lib/rules/weather';
import { openLink } from '@/lib/support';
import { refreshWeather } from '@/lib/weatherService';
import { COLORS, createStyles, SPACING } from '@/theme';

/**
 * Consejos según el tiempo (premium, opcional). Previsión de MET Norway con una ubicación
 * aproximada: una capital de provincia o la ubicación del móvil redondeada (CLAUDE.md §2.4).
 */
export default function WeatherScreen() {
  const db = useSQLiteContext();
  const { isPremium, openPaywall, changed } = useApp();
  const [prefs, setPrefs] = useState<WeatherPrefs | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [hours, setHours] = useState<HourWeather[]>([]);
  const [advice, setAdvice] = useState<WeatherAdvice[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    loadWeatherPrefs(db).then(setPrefs);
  }, [db]);

  const refresh = async (force = false) => {
    setBusy(true);
    const r = await refreshWeather(db, force);
    setHours(r.hours);
    setAdvice(r.advice);
    setStatus(r.status === 'error' ? 'No se ha podido descargar la previsión. Se usa la última guardada.' : null);
    setNow(Date.now());
    setBusy(false);
  };

  useEffect(() => {
    if (!prefs?.enabled) return;
    let alive = true;
    refreshWeather(db).then((r) => {
      if (!alive) return;
      setHours(r.hours);
      setAdvice(r.advice);
      setStatus(r.status === 'error' ? 'No se ha podido descargar la previsión. Se usa la última guardada.' : null);
      setNow(Date.now());
    });
    return () => {
      alive = false;
    };
  }, [db, prefs?.enabled, prefs?.lat, prefs?.lon]);

  if (!prefs) return null;

  const save = async (p: WeatherPrefs) => {
    await saveWeatherPrefs(db, p);
    setPrefs(p);
    changed();
  };

  const setEnabled = async (on: boolean) => {
    if (on && !isPremium) return openPaywall('tiempo');
    if (on && prefs.lat == null) {
      setChoosing(true);
      return;
    }
    if (!on) {
      await db.runAsync('DELETE FROM weather');
      await setJson(db, KEYS.weatherMeta, DEFAULT_WEATHER_META);
      setHours([]);
      setAdvice([]);
    }
    await save({ ...prefs, enabled: on });
  };

  const useLocation = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return Alert.alert('Sin permiso de ubicación', 'Elige tu provincia de la lista: funciona igual.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest });
      setChoosing(false);
      await save({ enabled: true, place: 'Tu ubicación aproximada', lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude) });
    } catch {
      Alert.alert('No se ha podido obtener la ubicación', 'Elige tu provincia de la lista.');
    }
  };

  const past24 = rainBetween(hours, now - 24 * 3600_000, now);
  const next24 = rainBetween(hours, now, now + 24 * 3600_000);
  const temps = hours.filter((h) => Date.parse(h.time) >= now && Date.parse(h.time) < now + 48 * 3600_000).map((h) => h.temp).filter((t): t is number => t != null);

  return (
    <Screen>
      <Section footer="Te recordamos engrasar la cadena de la moto cuando ha llovido y te avisamos de heladas y de calor fuerte. Solo se envía una ubicación aproximada al Instituto Meteorológico de Noruega (MET Norway), con la app abierta.">
        <SwitchRow icon="rainy-outline" label="Consejos según el tiempo" description={isPremium ? undefined : 'Premium'} value={prefs.enabled} onValueChange={setEnabled} />
        {prefs.enabled && <Row icon="location-outline" label="Zona" value={prefs.place ?? 'Elegir'} onPress={() => setChoosing((c) => !c)} />}
      </Section>

      {choosing && (
        <>
          <PrimaryButton label="Usar mi ubicación aproximada" icon="navigate-outline" variant="secondary" onPress={useLocation} />
          <Text style={styles.small}>Se pide una sola vez y se redondea a unos 1 km. O elige tu provincia:</Text>
          <OptionList
            options={PROVINCES.map((p) => ({ value: p.name, label: p.name }))}
            value={prefs.place}
            onChange={async (name) => {
              const p = PROVINCES.find((x) => x.name === name)!;
              setChoosing(false);
              await save({ enabled: true, place: p.name, lat: p.lat, lon: p.lon });
            }}
          />
        </>
      )}

      {prefs.enabled && !choosing && (
        <>
          {busy && <ActivityIndicator color={COLORS.primary} />}
          {status && <Notice variant="warning">{status}</Notice>}
          {hours.length > 0 && (
            <Card title={prefs.place ?? 'Tu zona'} icon="partly-sunny-outline">
              <View style={styles.row}>
                <Stat label="Últimas 24 h" value={`${formatNumber(past24, 1)} mm`} />
                <Stat label="Próximas 24 h" value={`${formatNumber(next24, 1)} mm`} />
                {temps.length > 0 && <Stat label="Mín y máx (48 h)" value={`${Math.round(Math.min(...temps))}° / ${Math.round(Math.max(...temps))}°`} />}
              </View>
              <Text style={styles.small}>La lluvia de las últimas horas es la que daba la previsión, no una medida real.</Text>
            </Card>
          )}
          {advice.map((a) => (
            <Card key={a.key} title={a.title} icon="bulb-outline">
              <Text style={styles.text}>{a.text}</Text>
            </Card>
          ))}
          {hours.length > 0 && !advice.length && <Notice>Nada que destacar por ahora.</Notice>}
          <SmallButton label="Actualizar" icon="refresh-outline" onPress={() => refresh(true)} />
          <Text style={styles.small} onPress={() => openLink(LINKS.metNorway)}>
            Datos de MET Norway (licencia CC BY 4.0), adaptados por la app.
          </Text>
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

const styles = createStyles({
  row: { flexDirection: 'row', gap: SPACING.sm },
  value: { color: COLORS.text, fontSize: 20, fontWeight: '600' },
  text: { color: COLORS.text, fontSize: 15, lineHeight: 21 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
