import { useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import type { IconName } from '@/components/SettingsList';
import { useApp } from '@/context/App';
import { LEGAL_LINKS } from '@/lib/legal/documents';
import { APP_NAME } from '@/lib/legal/owner';
import { FREE_VEHICLES, PLANS, PREMIUM_FEATURES, type Plan } from '@/lib/subscription';
import { openLink } from '@/lib/support';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

const REASONS: Record<string, string> = {
  vehiculos: `La versión gratuita incluye ${FREE_VEHICLES} vehículo. Con premium, todos los que tengas.`,
  pdf: 'Comparte el historial completo en PDF, con las facturas si quieres.',
  informes: 'Descubre en qué se va el dinero, el coste por km y el consumo real.',
  tiempo: 'Te recordamos engrasar la cadena cuando ha llovido y te avisamos de heladas y calor.',
  listas: 'Todas las listas de comprobación: invierno, verano, invernaje de la moto…',
};

/**
 * Premium: precio total visible, qué incluye, cuándo se cobra tras la prueba y cómo cancelar.
 * Compras SIMULADAS hasta integrar StoreKit / Play Billing (lib/subscription.ts).
 */
export default function Subscription() {
  const { motivo } = useLocalSearchParams<{ motivo?: string }>();
  const { isPremium, premium, setPremium } = useApp();
  const [plan, setPlan] = useState<Plan>('anual');
  const [busy, setBusy] = useState(false);
  const chosen = PLANS.find((p) => p.id === plan)!;
  const store = Platform.OS === 'ios' ? 'Apple' : 'Google';

  if (isPremium) {
    return (
      <Screen>
        <View style={styles.hero}>
          <Ionicons name="star" size={44} color={COLORS.gold} />
          <Text style={styles.title}>Tienes premium</Text>
          <Text style={styles.muted}>Plan {PLANS.find((p) => p.id === premium)?.title.toLowerCase()}. Gracias por apoyar una app sin anuncios ni servidores.</Text>
        </View>
        <Section title="Gestionar">
          <Row icon="card-outline" label="Gestionar la suscripción" description="Cambiar de plan o cancelar, en tu cuenta de la tienda." onPress={() => openLink(Platform.OS === 'ios' ? LEGAL_LINKS.appleSubscriptions.url : LEGAL_LINKS.googleSubscriptions.url)} />
        </Section>
        <Section title="Pruebas (solo en desarrollo)" footer="Las compras aún son simuladas. Esto desaparecerá al integrar los pagos reales.">
          <Row icon="close-circle-outline" label="Volver a la versión gratuita" danger onPress={() => setPremium(null)} />
        </Section>
      </Screen>
    );
  }

  const buy = async () => {
    setBusy(true);
    try {
      // PENDIENTE: StoreKit / Play Billing. De momento se simula la compra.
      await setPremium(plan);
      Alert.alert('Ya tienes premium', 'Compra simulada para probar la app. Los pagos reales se integrarán antes de publicar.');
      router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label={chosen.trial ? 'Empezar los 7 días gratis' : `Continuar · ${chosen.price}`} onPress={buy} loading={busy} />
          <Text style={styles.legal}>
            {chosen.id === 'vitalicio'
              ? 'Pago único. No se renueva.'
              : chosen.trial
                ? `${chosen.trial}. Se renueva cada año hasta que canceles, al menos 24 horas antes, en los ajustes de tu cuenta de ${store}.`
                : `Se renueva cada mes hasta que canceles, al menos 24 horas antes, en los ajustes de tu cuenta de ${store}.`}
          </Text>
          <View style={styles.links}>
            <Pressable onPress={() => Alert.alert('Restaurar compras', 'Se comprobarán tus compras en la tienda cuando se integren los pagos reales.')} hitSlop={8}>
              <Text style={styles.link}>Restaurar compras</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/textos/condiciones')} hitSlop={8}>
              <Text style={styles.link}>Condiciones</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/textos/privacidad')} hitSlop={8}>
              <Text style={styles.link}>Privacidad</Text>
            </Pressable>
          </View>
        </>
      }
    >
      <View style={styles.hero}>
        <Ionicons name="star" size={40} color={COLORS.gold} />
        <Text style={styles.title}>{APP_NAME} Premium</Text>
        <Text style={styles.muted}>{(motivo && REASONS[motivo]) || 'Todos tus vehículos al día, con informes y consejos.'}</Text>
      </View>
      <View style={styles.features}>
        {PREMIUM_FEATURES.map((f) => (
          <View key={f.title} style={styles.feature}>
            <Ionicons name={f.icon as IconName} size={24} color={COLORS.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.muted}>{f.text}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ gap: SPACING.sm }}>
        {PLANS.map((p) => {
          const on = p.id === plan;
          return (
            <Pressable key={p.id} onPress={() => setPlan(p.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.plan, on && styles.planOn]}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? COLORS.primary : COLORS.textMuted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.planTitle}>{p.title}</Text>
                <Text style={styles.muted}>{p.trial ?? p.detail}</Text>
              </View>
              <Text style={styles.price}>{p.price}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.small}>La versión gratuita sigue teniendo un vehículo con su plan, ITV, seguro, avisos, historial y copia de seguridad. Tus datos se pueden ver y exportar siempre.</Text>
    </Screen>
  );
}

const styles = createStyles({
  hero: { alignItems: 'center', gap: SPACING.sm },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  muted: { color: COLORS.textMuted, fontSize: 15, lineHeight: 20 },
  features: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, gap: SPACING.md },
  feature: { flexDirection: 'row', gap: SPACING.md, alignItems: 'flex-start' },
  featureTitle: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 2, borderColor: 'transparent' },
  planOn: { borderColor: COLORS.primary },
  planTitle: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  price: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  legal: { color: COLORS.textMuted, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: SPACING.lg },
  link: { color: COLORS.primary, fontSize: 13 },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
