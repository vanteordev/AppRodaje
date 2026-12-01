/**
 * Gráficas sencillas sin librerías: barras horizontales (gasto por categoría) y barras por mes.
 * Los números van siempre escritos (ESTILO.md §3).
 */
import { Text, View } from 'react-native';
import { formatMoney } from '@/lib/format';
import { CHART_COLORS, COLORS, createStyles, SPACING } from '@/theme';

export function BarList({ items }: { items: { label: string; value: number; text?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <View style={styles.list}>
      {items.map((it, i) => (
        <View key={it.label} style={styles.item}>
          <View style={styles.itemHead}>
            <Text style={styles.itemLabel}>{it.label}</Text>
            <Text style={styles.itemValue}>{it.text ?? String(it.value)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.max(2, (it.value / max) * 100)}%`, backgroundColor: CHART_COLORS.series[i % CHART_COLORS.series.length] }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const MONTHS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function MonthBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <View>
      <View style={styles.months}>
        {values.map((v, i) => (
          <View key={i} style={styles.monthCol} accessibilityLabel={`${MONTHS[i]}: ${formatMoney(v)}`}>
            <View style={[styles.monthBar, { height: Math.max(v > 0 ? 3 : 0, (v / max) * 90) }]} />
          </View>
        ))}
      </View>
      <View style={styles.monthsLabels}>
        {MONTHS.map((m, i) => (
          <Text key={i} style={styles.monthLabel}>
            {m}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = createStyles({
  list: { gap: SPACING.sm },
  item: { gap: 4 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between' },
  itemLabel: { color: COLORS.text, fontSize: 15 },
  itemValue: { color: COLORS.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: COLORS.fill, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  months: { flexDirection: 'row', alignItems: 'flex-end', height: 92, gap: 4 },
  monthCol: { flex: 1, justifyContent: 'flex-end' },
  monthBar: { backgroundColor: CHART_COLORS.line, borderRadius: 3 },
  monthsLabels: { flexDirection: 'row', gap: 4, marginTop: 4 },
  monthLabel: { flex: 1, textAlign: 'center', color: COLORS.textMuted, fontSize: 11 },
});
