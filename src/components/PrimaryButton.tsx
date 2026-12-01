import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  /** Icono opcional delante del texto (solo si ayuda a reconocer la acción) */
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  /** Muestra un indicador de carga en lugar del texto (y no deja volver a pulsar) */
  loading?: boolean;
};

/**
 * Botón grande y fácil de pulsar (50 pt de alto), en forma de cápsula (HIG → Buttons). El secundario
 * es gris con el texto del color de acento (estilo "gray" de Apple).
 */
export default function PrimaryButton({ label, onPress, variant = 'primary', icon, disabled, loading }: Props) {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const textColor = isPrimary ? COLORS.primaryText : isDanger ? '#FFFFFF' : COLORS.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : isDanger ? styles.danger : styles.secondary,
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon && <Ionicons name={icon} size={20} color={textColor} />}
          <Text style={[styles.label, { color: textColor }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = createStyles({
  base: {
    minHeight: 50,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  primary: {
    backgroundColor: COLORS.primary,
  },
  secondary: {
    backgroundColor: COLORS.fill,
  },
  danger: {
    backgroundColor: COLORS.danger,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
});
