import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, createStyles, MAX_CONTENT_WIDTH, SPACING } from '@/theme';

type Props = {
  children: React.ReactNode;
  /** Botones fijos abajo (siempre visibles, fuera del scroll) */
  footer?: React.ReactNode;
  /** false para pantallas cortas que no necesitan scroll */
  scroll?: boolean;
  /** Separación entre bloques del contenido */
  gap?: number;
};

/**
 * Contenedor común de las pantallas de la pila con cabecera ("atrás"): contenido centrado con
 * ancho máximo en tablet, scroll, teclado que no tapa los campos y pie fijo opcional.
 */
export default function Screen({ children, footer, scroll = true, gap = SPACING.lg }: Props) {
  const insets = useSafeAreaInsets();
  const bottom = insets.bottom + SPACING.md;

  const content = <View style={[styles.inner, { gap }]}>{children}</View>;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: footer ? SPACING.lg : bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.scrollContent]}>{content}</View>
      )}
      {footer && (
        <View style={[styles.footer, { paddingBottom: bottom }]}>
          <View style={[styles.inner, styles.footerInner]}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = createStyles({
  flex: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
  },
  inner: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    backgroundColor: COLORS.background,
  },
  footerInner: {
    gap: SPACING.sm,
  },
});
