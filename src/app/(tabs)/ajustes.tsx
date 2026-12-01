import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Text } from 'react-native';
import TabScreen from '@/components/TabScreen';
import { Row, Section } from '@/components/SettingsList';
import { useApp } from '@/context/App';
import { APP_NAME } from '@/lib/legal/owner';
import { contactUs, rateApp } from '@/lib/support';
import { COLORS, createStyles } from '@/theme';

/** Ajustes: conductores, talleres, avisos, tiempo, listas, copia de seguridad, premium, privacidad y ayuda */
export default function Settings() {
  const { isPremium, premium } = useApp();
  return (
    <TabScreen title="Ajustes">
      <Section>
        <Row icon="star-outline" label={isPremium ? 'Premium activo' : 'Hazte premium'} value={isPremium ? (premium === 'vitalicio' ? 'Para siempre' : premium === 'anual' ? 'Anual' : 'Mensual') : undefined} description={isPremium ? undefined : 'Todos tus vehículos, informes, PDF y consejos del tiempo'} onPress={() => router.push('/suscripcion')} />
      </Section>
      <Section title="Tus cosas">
        <Row icon="id-card-outline" label="Conductores y carnés" description="Caducidad del carné de conducir" onPress={() => router.push('/conductores')} />
        <Row icon="build-outline" label="Talleres" onPress={() => router.push('/talleres')} />
        <Row icon="checkbox-outline" label="Listas de comprobación" description="Viaje largo, invierno, moto en invierno…" onPress={() => router.push('/listas')} />
      </Section>
      <Section title="Avisos">
        <Row icon="notifications-outline" label="Avisos" description="Mantenimiento, ITV, seguro y km" onPress={() => router.push('/avisos')} />
        <Row icon="rainy-outline" label="Consejos según el tiempo" description="Engrasar la cadena tras la lluvia, heladas" onPress={() => router.push('/tiempo')} />
      </Section>
      <Section title="Tus datos">
        <Row icon="cloud-upload-outline" label="Copia de seguridad" onPress={() => router.push('/copia-seguridad')} />
        <Row icon="lock-closed-outline" label="Privacidad" onPress={() => router.push('/privacidad')} />
      </Section>
      <Section title="Ayuda">
        <Row icon="help-circle-outline" label="Preguntas frecuentes" onPress={() => router.push('/ayuda')} />
        <Row icon="mail-outline" label="Contactar" onPress={() => contactUs()} />
        <Row icon="heart-outline" label="Valorar la app" onPress={rateApp} />
        <Row icon="play-circle-outline" label="Ver la bienvenida" onPress={() => router.push({ pathname: '/bienvenida', params: { repaso: '1' } })} />
        <Row icon="document-text-outline" label="Condiciones de uso" onPress={() => router.push('/textos/condiciones')} />
      </Section>
      <Text style={styles.version}>
        {APP_NAME} {Constants.expoConfig?.version ?? ''}
      </Text>
    </TabScreen>
  );
}

const styles = createStyles({
  version: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center' },
});
