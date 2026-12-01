import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import { TextField } from '@/components/form';
import { searchFaq } from '@/lib/help/faq';
import { contactUs } from '@/lib/support';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

/** Ayuda y preguntas frecuentes: buscador, preguntas que se despliegan y "Escríbenos" */
export default function Ayuda() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const groups = searchFaq(query);

  return (
    <Screen>
      <TextField value={query} onChangeText={setQuery} placeholder="Buscar en la ayuda" accessibilityLabel="Buscar en la ayuda" clearButtonMode="while-editing" />

      {groups.length === 0 && <Text style={styles.muted}>No hay preguntas con esas palabras. Prueba con otras o escríbenos.</Text>}

      {groups.map((g) => (
        <View key={g.title} style={styles.group}>
          <Text style={styles.groupTitle}>{g.title}</Text>
          <View style={styles.card}>
            {g.items.map((item, i) => {
              const expanded = open === item.q || query.trim().length > 0;
              return (
                <View key={item.q} style={[styles.item, i > 0 && styles.itemBorder]}>
                  <Pressable
                    onPress={() => setOpen((o) => (o === item.q ? null : item.q))}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    style={({ pressed }) => [styles.question, pressed && { opacity: 0.6 }]}
                  >
                    <Text style={styles.q}>{item.q}</Text>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.textMuted} />
                  </Pressable>
                  {expanded && <Text style={styles.a}>{item.a}</Text>}
                </View>
              );
            })}
          </View>
        </View>
      ))}

      <View style={styles.contact}>
        <Text style={styles.contactTitle}>¿No encuentras lo que buscas?</Text>
        <Text style={styles.muted}>Escríbenos con tu duda o tu sugerencia. Leemos todos los mensajes.</Text>
        <PrimaryButton label="Escríbenos" icon="mail-outline" variant="secondary" onPress={() => contactUs()} />
      </View>

      <Section title="Documentos">
        <Row icon="shield-checkmark-outline" label="Política de privacidad" onPress={() => router.push({ pathname: '/textos/[doc]', params: { doc: 'privacidad' } })} />
        <Row icon="reader-outline" label="Condiciones de uso" onPress={() => router.push({ pathname: '/textos/[doc]', params: { doc: 'condiciones' } })} />
      </Section>
    </Screen>
  );
}

const styles = createStyles({
  muted: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 21,
  },
  group: {
    gap: SPACING.sm,
  },
  groupTitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    textTransform: 'uppercase',
    marginLeft: SPACING.md,
  },
  card: {
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
  },
  item: {
    paddingVertical: SPACING.sm,
  },
  itemBorder: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
  },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
  },
  q: {
    flex: 1,
    color: COLORS.text,
    fontSize: 17,
  },
  a: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 21,
    paddingBottom: SPACING.sm,
  },
  contact: {
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
  contactTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '600',
  },
});
