import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, createStyles, MAX_CONTENT_WIDTH, SPACING } from '@/theme';

type Props = {
  children: React.ReactNode;
  /** Título grande de la pestaña (HIG → Large Title) */
  title: string;
  /** Texto pequeño debajo del título */
  subtitle?: string;
  /** Elemento a la derecha del título (p. ej. un botón) */
  right?: React.ReactNode;
  /** Deslizar hacia abajo para actualizar */
  onRefresh?: () => void;
  refreshing?: boolean;
};

/**
 * Contenedor común de las pestañas: zona segura + título grande + contenido centrado. El scroll
 * ajusta solo su margen inferior a la barra de pestañas nativa (de cristal en iOS 26).
 */
export default function TabScreen({ children, title, subtitle, right, onRefresh, refreshing = false }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} /> : undefined}
      >
        <View style={styles.inner}>
          <View style={styles.header}>
            <View style={styles.titles}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            {right}
          </View>
          <View style={styles.body}>{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createStyles({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
  },
  inner: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  titles: {
    flex: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 15,
  },
  body: {
    gap: SPACING.lg,
  },
});
