import { Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Notice from '@/components/Notice';
import Screen from '@/components/Screen';
import { legalDoc, type LegalBlock, type LegalDocId } from '@/lib/legal/documents';
import { missingOwnerFields } from '@/lib/legal/owner';
import { openLink } from '@/lib/support';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Política de privacidad (`/textos/privacidad`) y condiciones de uso (`/textos/condiciones`) */
export default function LegalScreen() {
  const { doc: param } = useLocalSearchParams<{ doc: string }>();
  const id: LegalDocId = param === 'condiciones' ? 'condiciones' : 'privacidad';
  const doc = legalDoc(id);
  const missing = missingOwnerFields();

  const renderBlock = (b: LegalBlock, i: number) => {
    if ('p' in b)
      return (
        <Text key={i} style={styles.p}>
          {b.p}
        </Text>
      );
    if ('list' in b)
      return (
        <View key={i} style={styles.list}>
          {b.list.map((item, j) => (
            <View key={j} style={styles.li}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.liText}>{item}</Text>
            </View>
          ))}
        </View>
      );
    if ('table' in b)
      return (
        <View key={i} style={styles.table}>
          {b.table.map(([k, v], j) => (
            <View key={j} style={[styles.tr, j > 0 && styles.trBorder]}>
              <Text style={styles.th}>{k}</Text>
              <Text style={styles.td}>{v}</Text>
            </View>
          ))}
        </View>
      );
    return (
      <View key={i} style={styles.list}>
        {b.links.map((l) => (
          <Pressable key={l.url} onPress={() => openLink(l.url)} accessibilityRole="link" style={styles.link} hitSlop={6}>
            <Text style={styles.linkText}>{l.label}</Text>
            <Ionicons name="open-outline" size={15} color={COLORS.primary} />
          </Pressable>
        ))}
      </View>
    );
  };

  return (
    <Screen gap={SPACING.md}>
      <Stack.Screen options={{ title: doc.title }} />
      {missing.length > 0 && <Notice variant="warning">Faltan datos del titular. Se rellenan antes de publicar la app.</Notice>}
      <Text style={styles.updated}>Última actualización: {doc.updated}</Text>
      <Text style={styles.intro}>{doc.intro}</Text>
      {doc.sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text style={styles.h} accessibilityRole="header">
            {s.heading}
          </Text>
          {s.blocks.map(renderBlock)}
        </View>
      ))}
    </Screen>
  );
}

const styles = createStyles({
  updated: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  intro: {
    color: COLORS.text,
    fontSize: 17,
    lineHeight: 24,
  },
  section: {
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  h: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '600',
  },
  p: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  list: {
    gap: 6,
  },
  li: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  bullet: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  liText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  table: {
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
  },
  tr: {
    paddingVertical: SPACING.sm + 2,
    gap: 2,
  },
  trBorder: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
  },
  th: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  td: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 21,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
  linkText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
