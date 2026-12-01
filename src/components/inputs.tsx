/**
 * Campos de formulario propios: fecha (dd/mm/aaaa con atajos), km, importe y un selector de lista.
 */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Field, TextField } from '@/components/form';
import { addDays, parseUserDate, todayISO, toUserDate } from '@/lib/dates';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Estado de un campo de fecha: texto escrito + ISO válido (o null) */
export function useDateField(initial: string | null) {
  const [text, setText] = useState(toUserDate(initial));
  const iso = parseUserDate(text);
  return { text, setText, iso, setIso: (v: string | null) => setText(toUserDate(v)), invalid: text.trim() !== '' && iso == null };
}

type DateFieldProps = {
  label: string;
  field: ReturnType<typeof useDateField>;
  required?: boolean;
  hint?: string;
  /** Atajos: hoy y ayer (para registrar algo hecho) */
  quick?: boolean;
};

export function DateField({ label, field, required, hint, quick }: DateFieldProps) {
  const today = todayISO();
  return (
    <Field label={label} required={required} error={field.invalid ? 'Escribe la fecha como 12/03/2026' : null} hint={hint ?? 'Día/mes/año'}>
      <View style={styles.dateRow}>
        <TextField value={field.text} onChangeText={field.setText} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" style={{ flex: 1 }} hasError={field.invalid} accessibilityLabel={label} />
        {quick && (
          <>
            <QuickChip label="Hoy" onPress={() => field.setIso(today)} />
            <QuickChip label="Ayer" onPress={() => field.setIso(addDays(today, -1))} />
          </>
        )}
      </View>
    </Field>
  );
}

function QuickChip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.quick, pressed && { opacity: 0.7 }]}>
      <Text style={styles.quickText}>{label}</Text>
    </Pressable>
  );
}

/** Lista de opciones en filas (para listas largas que no caben en chips) */
export function OptionList<T extends string>({ options, value, onChange }: { options: { value: T; label: string; description?: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <View style={styles.list}>
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected }} style={({ pressed }) => [styles.option, i > 0 && styles.optionBorder, pressed && { backgroundColor: COLORS.surfacePressed }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.optionText}>{o.label}</Text>
              {o.description && <Text style={styles.optionDesc}>{o.description}</Text>}
            </View>
            <View style={[styles.radio, selected && styles.radioOn]}>{selected && <View style={styles.radioDot} />}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = createStyles({
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  quick: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.fill,
    justifyContent: 'center',
  },
  quickText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  list: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    minHeight: 48,
  },
  optionBorder: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
  },
  optionText: {
    color: COLORS.text,
    fontSize: 17,
  },
  optionDesc: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: COLORS.primary,
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
});
