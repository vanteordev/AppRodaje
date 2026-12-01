import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { IconName } from '@/components/SettingsList';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

type Props = {
  children?: React.ReactNode;
  title?: string;
  /** Texto a la derecha del título (p. ej. "Ver todo") */
  action?: string;
  onPress?: () => void;
  icon?: IconName;
};

/** Bloque blanco con título opcional; si tiene onPress, todo el bloque se puede tocar */
export default function Card({ children, title, action, onPress, icon }: Props) {
  const content = (
    <>
      {(title || action) && (
        <View style={styles.head}>
          {icon && <Ionicons name={icon} size={18} color={COLORS.primary} />}
          {title && <Text style={styles.title}>{title}</Text>}
          {action && <Text style={styles.action}>{action}</Text>}
          {onPress && <Ionicons name="chevron-forward" size={17} color={COLORS.textMuted} style={{ opacity: 0.6 }} />}
        </View>
      )}
      {children}
    </>
  );
  if (!onPress) return <View style={styles.card}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [styles.card, pressed && { backgroundColor: COLORS.surfacePressed }]}>
      {content}
    </Pressable>
  );
}

const styles = createStyles({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '600',
  },
  action: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
