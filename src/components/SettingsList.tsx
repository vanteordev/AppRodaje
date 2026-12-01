import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Bloque de filas con título, como la app Ajustes del iPhone (HIG → Lists and tables): bloque blanco
 * sin borde, filas de 44 pt con texto Body, icono blanco en un cuadrado de color, separadores que
 * empiezan después del icono y cabecera Footnote.
 */
export function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  /** Texto de ayuda debajo del bloque */
  footer?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      {title && <Text style={styles.sectionTitle}>{title}</Text>}
      <View style={styles.sectionBody}>{children}</View>
      {footer && <Text style={styles.sectionFooter}>{footer}</Text>}
    </View>
  );
}

type RowProps = {
  icon?: IconName;
  label: string;
  /** Texto secundario debajo de la etiqueta */
  description?: string;
  /** Valor a la derecha (p. ej. "Nunca", "Activado") */
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  disabled?: boolean;
};

/** Fila pulsable con icono, etiqueta, valor opcional y flecha */
export function Row({ icon, label, description, value, onPress, danger, disabled }: RowProps) {
  const color = danger ? COLORS.danger : COLORS.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.surfacePressed }, disabled && { opacity: 0.45 }]}
    >
      {icon && <RowIcon name={icon} color={danger ? COLORS.danger : COLORS.primary} />}
      <View style={styles.rowMain}>
        <View style={styles.texts}>
          <Text style={[styles.label, { color }]}>{label}</Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
        {value && <Text style={styles.value}>{value}</Text>}
        {onPress && <Ionicons name="chevron-forward" size={17} color={COLORS.textMuted} style={{ opacity: 0.6 }} />}
      </View>
    </Pressable>
  );
}

/** Icono de la fila: glifo blanco sobre un cuadrado redondeado de color */
function RowIcon({ name, color }: { name: IconName; color: string }) {
  return (
    <View style={[styles.iconBox, { backgroundColor: color }]}>
      <Ionicons name={name} size={18} color="#FFFFFF" />
    </View>
  );
}

type SwitchRowProps = {
  icon?: IconName;
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
};

/** Fila con interruptor */
export function SwitchRow({ icon, label, description, value, onValueChange, disabled }: SwitchRowProps) {
  return (
    <View style={[styles.row, disabled && { opacity: 0.45 }]}>
      {icon && <RowIcon name={icon} color={COLORS.primary} />}
      <View style={styles.rowMain}>
        <View style={styles.texts}>
          <Text style={styles.label}>{label}</Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          // Apple pide dejar el verde de serie de los interruptores (en iPhone, el nativo)
          {...(Platform.OS === 'ios' ? {} : { trackColor: { false: COLORS.border, true: '#34C759' }, thumbColor: '#FFFFFF' })}
          accessibilityLabel={label}
        />
      </View>
    </View>
  );
}

const styles = createStyles({
  section: {
    gap: 6,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '400',
    textTransform: 'uppercase',
    paddingHorizontal: SPACING.md,
  },
  sectionBody: {
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  sectionFooter: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 44,
    paddingLeft: SPACING.md,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    alignSelf: 'stretch',
    paddingRight: SPACING.md,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  iconBox: {
    width: 29,
    height: 29,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '400',
  },
  description: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  value: {
    color: COLORS.textMuted,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
});
