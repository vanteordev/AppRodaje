import { useRef, useState } from 'react';
import { FlatList, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import type { IconName } from '@/components/SettingsList';
import { COLORS, createStyles, MAX_CONTENT_WIDTH, SPACING } from '@/theme';

type Slide = { icon: IconName; title: string; text: string };

const SLIDES: Slide[] = [
  { icon: 'car-sport-outline', title: 'Todos tus vehículos al día', text: 'Coches, motos, furgonetas y ciclomotores, cada uno con su plan de mantenimiento según su tipo, sus km y su edad.' },
  { icon: 'notifications-outline', title: 'Te avisamos a tiempo', text: 'ITV calculada con la normativa de la DGT, seguro, impuesto, aceite, frenos, cadena… Sin tener que acordarte de nada.' },
  { icon: 'lock-closed-outline', title: 'Todo se queda en tu móvil', text: 'Sin cuentas ni servidores. Tus matrículas, facturas y documentos no salen de tu móvil.' },
];

/** Bienvenida (primer uso). Con ?repaso=1 (desde Ajustes) vuelve atrás al terminar. */
export default function Welcome() {
  const { width } = useWindowDimensions();
  const { repaso } = useLocalSearchParams<{ repaso?: string }>();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList<Slide>>(null);
  const last = index === SLIDES.length - 1;

  const finish = () => (repaso ? router.back() : router.replace('/empezar'));
  const next = () => (last ? finish() : list.current?.scrollToIndex({ index: index + 1, animated: true }));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        {!last && (
          <Pressable onPress={finish} accessibilityRole="button" hitSlop={12}>
            <Text style={styles.skip}>Saltar</Text>
          </Pressable>
        )}
      </View>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.iconCircle}>
              <Ionicons name={item.icon} size={56} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.text}>{item.text}</Text>
          </View>
        )}
      />
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View key={s.title} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      <View style={styles.footer}>
        <PrimaryButton label={last ? 'Empezar' : 'Siguiente'} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const styles = createStyles({
  safe: { flex: 1, backgroundColor: COLORS.background },
  top: { height: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: SPACING.lg },
  skip: { color: COLORS.primary, fontSize: 17 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.xl, gap: SPACING.md },
  iconCircle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primarySoft, marginBottom: SPACING.md },
  title: { color: COLORS.text, fontSize: 28, lineHeight: 34, fontWeight: '700', textAlign: 'center', maxWidth: MAX_CONTENT_WIDTH },
  text: { color: COLORS.textMuted, fontSize: 17, lineHeight: 24, textAlign: 'center', maxWidth: MAX_CONTENT_WIDTH },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: SPACING.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.border },
  dotOn: { width: 22, backgroundColor: COLORS.primary },
  footer: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
});
