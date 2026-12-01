import { router } from 'expo-router';
import Screen from '@/components/Screen';
import { Row, Section } from '@/components/SettingsList';
import { useApp } from '@/context/App';
import { loadChecklists } from '@/db/settings';
import { listVehicles } from '@/db/vehicles';
import { useData } from '@/hooks/useData';
import { formatDate } from '@/lib/dates';
import { CHECKLISTS, checklistsFor } from '@/lib/rules/checklists';

/** Listas de comprobación. Gratis: la del viaje largo; el resto, premium. */
export default function Checklists() {
  const { isPremium, openPaywall } = useApp();
  const { data } = useData(async (db) => ({ vehicles: await listVehicles(db), state: await loadChecklists(db) }));
  if (!data) return null;
  const car = data.vehicles.some((v) => v.type === 'turismo' || v.type === 'furgoneta' || v.type === 'autocaravana');
  const moto = data.vehicles.some((v) => v.type === 'moto' || v.type === 'ciclomotor' || v.type === 'quad');
  const lists = data.vehicles.length ? checklistsFor(car, moto) : CHECKLISTS;
  return (
    <Screen>
      <Section footer="Marca cada punto al revisarlo. Puedes empezar de nuevo cuando quieras.">
        {lists.map((c) => {
          const s = data.state[c.key];
          const free = c.key === 'viaje';
          return (
            <Row
              key={c.key}
              icon={c.for === 'moto' ? 'bicycle-outline' : c.key === 'invierno' ? 'snow-outline' : c.key === 'verano' ? 'sunny-outline' : c.key === 'usado' ? 'pricetag-outline' : 'map-outline'}
              label={c.title}
              description={s?.checked.length ? `${s.checked.length} de ${c.items.length} · ${formatDate(s.updatedAt)}` : `${c.items.length} puntos`}
              value={!free && !isPremium ? 'Premium' : undefined}
              onPress={() => (free || isPremium ? router.push({ pathname: '/lista/[clave]', params: { clave: c.key } }) : openPaywall('listas'))}
            />
          );
        })}
      </Section>
    </Screen>
  );
}
