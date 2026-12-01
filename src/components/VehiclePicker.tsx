import { ChipGroup, Field } from '@/components/form';
import type { Vehicle } from '@/lib/types';

/** Elegir el vehículo cuando se llega a un formulario sin él (desde Inicio con varios vehículos) */
export default function VehiclePicker({ vehicles, value, onChange }: { vehicles: Vehicle[]; value: string | null; onChange: (id: string) => void }) {
  if (vehicles.length <= 1) return null;
  return (
    <Field label="Vehículo" required>
      <ChipGroup options={vehicles.map((v) => ({ value: v.id, label: v.name }))} value={value} onChange={(v) => v && onChange(v)} />
    </Field>
  );
}
