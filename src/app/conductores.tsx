import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Card from '@/components/Card';
import Notice from '@/components/Notice';
import PrimaryButton from '@/components/PrimaryButton';
import Screen from '@/components/Screen';
import SmallButton from '@/components/SmallButton';
import { Row, Section } from '@/components/SettingsList';
import { Field, TextField } from '@/components/form';
import { DateField, useDateField } from '@/components/inputs';
import { useApp } from '@/context/App';
import { deleteDriver, listDrivers, saveDriver } from '@/db/records';
import { useData } from '@/hooks/useData';
import { daysBetween, formatDate, relativeDays, todayISO } from '@/lib/dates';
import { LICENSE_RULES, LINKS } from '@/lib/rules/legal';
import { openLink } from '@/lib/support';
import type { Driver } from '@/lib/types';
import { COLORS, createStyles, SPACING } from '@/theme';

/** Conductores de la casa y la caducidad de su carné (aviso 3 meses antes) */
export default function Drivers() {
  const db = useSQLiteContext();
  const { changed } = useApp();
  const { data, reload } = useData(listDrivers);
  const [editing, setEditing] = useState<Partial<Driver> | null>(null);
  const [name, setName] = useState('');
  const [licenses, setLicenses] = useState('B');
  const expiry = useDateField(null);
  const today = todayISO();

  const open = (d: Partial<Driver>) => {
    setEditing(d);
    setName(d.name ?? '');
    setLicenses(d.licenses ?? 'B');
    expiry.setIso(d.expiry ?? null);
  };

  const save = async () => {
    if (!name.trim() || expiry.invalid) return;
    await saveDriver(db, { id: editing?.id, name: name.trim(), licenses: licenses.trim().toUpperCase() || 'B', expiry: expiry.iso, notes: null });
    setEditing(null);
    reload();
    changed();
  };

  return (
    <Screen>
      <Notice>{LICENSE_RULES}</Notice>
      {editing ? (
        <Card title={editing.id ? 'Editar conductor' : 'Nuevo conductor'} icon="person-outline">
          <Field label="Nombre" required>
            <TextField value={name} onChangeText={setName} placeholder="Nombre" />
          </Field>
          <Field label="Permisos" hint="Separados por comas: B, A2…">
            <TextField value={licenses} onChangeText={setLicenses} autoCapitalize="characters" placeholder="B" />
          </Field>
          <DateField label="Caduca el" field={expiry} hint="Campo 4b del carné. Te avisamos 3 meses antes." />
          <View style={styles.row}>
            <SmallButton label="Guardar" onPress={save} />
            <SmallButton label="Cancelar" onPress={() => setEditing(null)} />
            {editing.id && (
              <SmallButton
                label="Borrar"
                variant="danger"
                onPress={() =>
                  Alert.alert('¿Borrar el conductor?', undefined, [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Borrar',
                      style: 'destructive',
                      onPress: async () => {
                        await deleteDriver(db, editing.id!);
                        setEditing(null);
                        reload();
                        changed();
                      },
                    },
                  ])
                }
              />
            )}
          </View>
        </Card>
      ) : (
        <PrimaryButton label="Añadir conductor" icon="add" onPress={() => open({})} />
      )}
      {!!data?.length && (
        <Section title="Conductores">
          {data.map((d) => {
            const days = d.expiry ? daysBetween(today, d.expiry) : null;
            return <Row key={d.id} icon="id-card-outline" label={d.name} description={`${d.licenses}${d.expiry ? ` · caduca el ${formatDate(d.expiry)} (${relativeDays(days!)})` : ' · sin fecha de caducidad'}`} onPress={() => open(d)} />;
          })}
        </Section>
      )}
      <Section>
        <Row icon="open-outline" label="Puntos y renovación en la DGT" onPress={() => openLink(LINKS.dgtSede)} />
      </Section>
      <Text style={styles.small}>La renovación se puede hacer desde 3 meses antes de la caducidad en un centro de reconocimiento de conductores.</Text>
    </Screen>
  );
}

const styles = createStyles({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  small: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18 },
});
