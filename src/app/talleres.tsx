import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Card from '@/components/Card';
import EmptyState from '@/components/EmptyState';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { Row, Section } from '@/components/SettingsList';
import { Field, TextField } from '@/components/form';
import { useApp } from '@/context/App';
import { deleteWorkshop, listWorkshops, saveWorkshop } from '@/db/records';
import { useData } from '@/hooks/useData';
import type { Workshop } from '@/lib/types';
import { createStyles, SPACING } from '@/theme';

const digits = (p: string) => p.replace(/[^\d+]/g, '');
const waLink = (p: string) => `https://wa.me/${digits(p).replace(/^\+/, '').replace(/^(?=[6-9]\d{8}$)/, '34')}`;

/** Talleres de confianza: llamar o escribir por WhatsApp en un toque */
export default function Workshops() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { data, reload } = useData(listWorkshops);
  const [editing, setEditing] = useState<Partial<Workshop> | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });

  const open = (w: Partial<Workshop>) => {
    setEditing(w);
    setForm({ name: w.name ?? '', phone: w.phone ?? '', address: w.address ?? '', notes: w.notes ?? '' });
  };

  const save = async () => {
    if (!form.name.trim()) return;
    await saveWorkshop(db, { id: editing?.id, name: form.name.trim(), phone: form.phone.trim() || null, address: form.address.trim() || null, notes: form.notes.trim() || null });
    setEditing(null);
    reload();
    changed();
  };

  const actions = (w: Workshop) =>
    Alert.alert(w.name, w.address ?? undefined, [
      ...(w.phone
        ? [
            { text: 'Llamar', onPress: () => Linking.openURL(`tel:${digits(w.phone!)}`) },
            { text: 'WhatsApp', onPress: () => Linking.openURL(waLink(w.phone!)) },
          ]
        : []),
      { text: 'Editar', onPress: () => open(w) },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  return (
    <Screen>
      {editing ? (
        <Card title={editing.id ? 'Editar taller' : 'Nuevo taller'} icon="build-outline">
          <Field label="Nombre" required>
            <TextField value={form.name} onChangeText={(t) => setForm((f) => ({ ...f, name: t }))} placeholder="Taller" />
          </Field>
          <Field label="Teléfono">
            <TextField value={form.phone} onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))} keyboardType="phone-pad" placeholder="600 000 000" />
          </Field>
          <Field label="Dirección">
            <TextField value={form.address} onChangeText={(t) => setForm((f) => ({ ...f, address: t }))} placeholder="Dirección" />
          </Field>
          <Field label="Notas">
            <TextField value={form.notes} onChangeText={(t) => setForm((f) => ({ ...f, notes: t }))} placeholder="Horario, a quién preguntar…" />
          </Field>
          <View style={styles.row}>
            <SmallButton label="Guardar" onPress={save} />
            <SmallButton label="Cancelar" onPress={() => setEditing(null)} />
            {editing.id && (
              <SmallButton
                label="Borrar"
                variant="danger"
                onPress={async () => {
                  await deleteWorkshop(db, editing.id!);
                  setEditing(null);
                  reload();
                  changed();
                }}
              />
            )}
          </View>
        </Card>
      ) : (
        <PrimaryButton label="Añadir taller" icon="add" onPress={() => open({})} />
      )}
      {data && !data.length && !editing && <EmptyState icon="build-outline" title="Sin talleres" text="Añade tus talleres de confianza para llamarles en un toque y apuntarlos en cada mantenimiento." />}
      {!!data?.length && (
        <Section title="Talleres">
          {data.map((w) => (
            <Row key={w.id} icon="build-outline" label={w.name} description={[w.phone, w.address].filter(Boolean).join(' · ') || undefined} onPress={() => actions(w)} />
          ))}
        </Section>
      )}
    </Screen>
  );
}

const styles = createStyles({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
