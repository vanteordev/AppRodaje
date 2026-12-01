import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Piezas de formulario reutilizables. PROVISIONAL (estilo MVP). */

type FieldProps = {
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
};

/** Etiqueta + contenido + mensaje de error/ayuda */
export function Field({ label, required, error, hint, children }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      {children}
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function TextField({ hasError, style, ...props }: TextInputProps & { hasError?: boolean }) {
  return (
    <TextInput
      placeholderTextColor={COLORS.textMuted}
      style={[styles.input, hasError && styles.inputError, style]}
      {...props}
    />
  );
}

type ChipOption<T extends string> = { value: T; label: string };

type ChipGroupProps<T extends string> = {
  options: readonly ChipOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** Si es true, volver a pulsar la opción elegida la desmarca */
  allowDeselect?: boolean;
};

/** Grupo de botones-píldora para elegir una opción (más rápido que un desplegable). */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  allowDeselect,
}: ChipGroupProps<T>) {
  return (
    <View style={styles.chips}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(selected && allowDeselect ? null : opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipSelected,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = createStyles({
  field: {
    gap: SPACING.sm,
  },
  label: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  required: {
    color: COLORS.primary,
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    // Apple: campo blanco sin borde sobre el fondo gris
    borderWidth: 0,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    fontSize: 17,
    paddingHorizontal: SPACING.md,
  },
  inputError: {
    borderWidth: 1.5,
    borderColor: COLORS.danger,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 0,
    borderColor: COLORS.border,
    backgroundColor: COLORS.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: COLORS.primaryText,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '400',
    letterSpacing: 0,
    textTransform: 'uppercase',
    marginTop: SPACING.md,
  },
});
