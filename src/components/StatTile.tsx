import { Text, View } from 'react-native';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Casilla de estadística: valor grande + etiqueta. Sin datos se muestra "—". */
export function StatTile({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.value}>{value ?? '—'}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

/** Rejilla de casillas (se reparten en filas automáticamente) */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = createStyles({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 72,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 2,
  },
  value: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
