/**
 * Piezas visuales de la app: icono y foto del vehículo, semáforo, estado, distintivo y filas de agenda.
 */
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { daysBetween, formatDate, relativeDays } from '@/lib/dates';
import { fileUri } from '@/lib/files';
import { formatKm } from '@/lib/format';
import type { AgendaItem, VehicleOverview } from '@/lib/overview';
import { LABEL_INFO, type EnvLabel } from '@/lib/rules/label';
import type { Light, TaskState } from '@/lib/rules/status';
import type { VehicleType } from '@/lib/types';
import { COLORS, createStyles, LIGHT_COLORS, RADIUS, SPACING } from '@/theme';

const TYPE_ICON: Record<VehicleType, React.ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  turismo: 'car-side',
  moto: 'motorbike',
  ciclomotor: 'moped',
  furgoneta: 'van-utility',
  autocaravana: 'rv-truck',
  quad: 'atv',
};

export const TYPE_LABEL: Record<VehicleType, string> = {
  turismo: 'Coche',
  moto: 'Moto',
  ciclomotor: 'Ciclomotor',
  furgoneta: 'Furgoneta',
  autocaravana: 'Autocaravana',
  quad: 'Quad',
};

export function VehicleIcon({ type, size = 28, color = COLORS.primary }: { type: VehicleType; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={TYPE_ICON[type]} size={size} color={color} />;
}

/** Foto del vehículo o, si no tiene, su icono sobre un fondo suave */
export function VehicleAvatar({ type, photo, size = 56 }: { type: VehicleType; photo: string | null; size?: number }) {
  const uri = fileUri(photo);
  return (
    <View style={[styles.avatar, { width: size * 1.3, height: size, borderRadius: size / 5 }]}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <VehicleIcon type={type} size={size * 0.55} />}
    </View>
  );
}

export const LIGHT_TEXT: Record<Light, string> = { rojo: 'Algo vencido', ambar: 'Algo pronto', verde: 'Todo al día', gris: 'Faltan datos' };

export function LightDot({ light, size = 12 }: { light: Light; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: LIGHT_COLORS[light] }} accessibilityLabel={LIGHT_TEXT[light]} />;
}

const STATE_STYLE: Record<TaskState | 'al-dia', { label: string; color: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  vencida: { label: 'Vencida', color: LIGHT_COLORS.rojo, icon: 'alert-circle' },
  pronto: { label: 'Pronto', color: LIGHT_COLORS.ambar, icon: 'time' },
  'al-dia': { label: 'Al día', color: LIGHT_COLORS.verde, icon: 'checkmark-circle' },
  'sin-datos': { label: 'Sin datos', color: LIGHT_COLORS.gris, icon: 'help-circle' },
};

export function StateIcon({ state, size = 22 }: { state: TaskState; size?: number }) {
  const s = STATE_STYLE[state];
  return <Ionicons name={s.icon} size={size} color={s.color} accessibilityLabel={s.label} />;
}

export function StatePill({ state, text }: { state: TaskState; text?: string }) {
  const s = STATE_STYLE[state];
  return (
    <View style={[styles.pill, { backgroundColor: `${s.color}1A` }]}>
      <Text style={[styles.pillText, { color: s.color }]}>{text ?? s.label}</Text>
    </View>
  );
}

export function LabelBadge({ label, size = 34 }: { label: EnvLabel; size?: number }) {
  const info = LABEL_INFO[label];
  return (
    <View style={[styles.label, { width: size, height: size, borderRadius: size / 2, backgroundColor: info.color }]} accessibilityLabel={`Distintivo ${info.title}`}>
      <Text style={[styles.labelText, { fontSize: label === 'ECO' ? size * 0.3 : label === 'sin' ? size * 0.28 : size * 0.45 }]}>{label === 'sin' ? 'Sin' : label}</Text>
    </View>
  );
}

const KIND_ICON: Record<AgendaItem['kind'], React.ComponentProps<typeof Ionicons>['name']> = {
  tarea: 'construct-outline',
  itv: 'clipboard-outline',
  seguro: 'shield-checkmark-outline',
  impuesto: 'business-outline',
  v16: 'warning-outline',
  otro: 'calendar-outline',
  carne: 'id-card-outline',
  documento: 'document-text-outline',
};

/** Fila de la agenda (próximo mantenimiento, ITV, seguro…) */
export function AgendaRow({ item, today, vehicleName, onPress }: { item: AgendaItem; today: string; vehicleName?: string; onPress?: () => void }) {
  const days = daysBetween(today, item.date);
  const color = item.state === 'vencida' ? LIGHT_COLORS.rojo : item.state === 'pronto' ? LIGHT_COLORS.ambar : COLORS.textMuted;
  const when = item.state === 'vencida' && days < 0 ? `Venció ${relativeDays(days)}` : `${relativeDays(days)[0].toUpperCase()}${relativeDays(days).slice(1)}`;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.surfacePressed }]}>
      <View style={[styles.rowIcon, { backgroundColor: `${color}1A` }]}>
        <Ionicons name={KIND_ICON[item.kind]} size={18} color={item.state === 'al-dia' ? COLORS.primary : color} />
      </View>
      <View style={styles.rowTexts}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {[vehicleName, formatDate(item.date)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={[styles.rowWhen, { color }]}>{when}</Text>
    </Pressable>
  );
}

/** Tarjeta del vehículo (Garaje e Inicio) */
export function VehicleCard({ o, today, onPress }: { o: VehicleOverview; today: string; onPress: () => void }) {
  const v = o.vehicle;
  const sub = [v.brand, v.model].filter(Boolean).join(' ') || TYPE_LABEL[v.type];
  const urgent = o.next[0];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={v.name} style={({ pressed }) => [styles.card, pressed && { backgroundColor: COLORS.surfacePressed }]}>
      <View style={styles.cardTop}>
        <VehicleAvatar type={v.type} photo={v.photo} size={52} />
        <View style={styles.cardTexts}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={1}>
              {v.name}
            </Text>
            <LightDot light={o.light} />
          </View>
          <Text style={styles.sub} numberOfLines={1}>
            {[sub, v.plate].filter(Boolean).join(' · ')}
          </Text>
          <Text style={styles.sub}>
            {o.km.estimated != null ? `${formatKm(o.km.estimated)}${o.km.real && o.km.estimated !== o.km.real.km ? ' (estimado)' : ''}` : 'Sin km'}
          </Text>
        </View>
        {o.label && <LabelBadge label={o.label} size={30} />}
      </View>
      {urgent && (
        <View style={styles.cardNext}>
          <Ionicons name={KIND_ICON[urgent.kind]} size={16} color={urgent.state === 'al-dia' ? COLORS.textMuted : urgent.state === 'vencida' ? LIGHT_COLORS.rojo : LIGHT_COLORS.ambar} />
          <Text style={styles.nextText} numberOfLines={1}>
            {urgent.title} · {relativeDays(daysBetween(today, urgent.date))}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = createStyles({
  avatar: {
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
    minHeight: 52,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
    gap: 1,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '500',
  },
  rowSub: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  rowWhen: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
    maxWidth: 110,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardTexts: {
    flex: 1,
    gap: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  name: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '600',
    flexShrink: 1,
  },
  sub: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  cardNext: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: SPACING.sm,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
  },
  nextText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
  },
});
