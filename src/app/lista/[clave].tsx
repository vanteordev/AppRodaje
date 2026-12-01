import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { loadChecklists, saveChecklists } from '@/db/settings';
import { todayISO } from '@/lib/dates';
import { CHECKLISTS } from '@/lib/rules/checklists';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Una lista de comprobación: marcar puntos (se guardan) y empezar de nuevo */
export default function Checklist() {
  const db = useSQLiteContext();
  const nav = useNavigation();
  const { clave } = useLocalSearchParams<{ clave: string }>();
  const list = CHECKLISTS.find((c) => c.key === clave);
  const [checked, setChecked] = useState<string[]>([]);

  useEffect(() => {
    if (list) nav.setOptions({ title: list.title });
    loadChecklists(db).then((s) => setChecked(s[clave]?.checked ?? []));
  }, [db, clave, list, nav]);

  if (!list) return null;

  const persist = async (next: string[]) => {
    setChecked(next);
    const all = await loadChecklists(db);
    await saveChecklists(db, { ...all, [clave]: { checked: next, updatedAt: todayISO() } });
  };

  const toggle = (k: string) => persist(checked.includes(k) ? checked.filter((x) => x !== k) : [...checked, k]);

  return (
    <Screen footer={<PrimaryButton label="Empezar de nuevo" variant="secondary" onPress={() => persist([])} />}>
      <Text style={styles.intro}>{list.intro}</Text>
      <Text style={styles.progress}>
        {checked.length} de {list.items.length}
      </Text>
      <View style={styles.list}>
        {list.items.map((it, i) => {
          const on = checked.includes(it.key);
          return (
            <Pressable key={it.key} onPress={() => toggle(it.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[styles.item, i > 0 && styles.border]}>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? COLORS.success : COLORS.border} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.text, on && styles.done]}>{it.text}</Text>
                {it.why && <Text style={styles.why}>{it.why}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = createStyles({
  intro: { color: COLORS.textMuted, fontSize: 15, lineHeight: 21 },
  progress: { color: COLORS.text, fontSize: 17, fontWeight: '600' },
  list: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, overflow: 'hidden' },
  item: { flexDirection: 'row', gap: 12, padding: SPACING.md, alignItems: 'flex-start' },
  border: { borderTopWidth: 0.5, borderTopColor: COLORS.border },
  text: { color: COLORS.text, fontSize: 16, lineHeight: 21 },
  done: { color: COLORS.textMuted },
  why: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
