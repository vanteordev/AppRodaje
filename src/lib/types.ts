/**
 * Tipos del dominio (vehículos, tareas, registros). Las filas de la BD se convierten a estos tipos en
 * src/db/*.
 */

export type VehicleType = 'turismo' | 'moto' | 'ciclomotor' | 'furgoneta' | 'autocaravana' | 'quad';

/** Grupo de la ITV según la categoría de homologación (campo J del permiso) */
export type ItvCategory = 'M1' | 'N1' | 'L' | 'L1e';

export type Fuel = 'gasolina' | 'diesel' | 'hibrido' | 'enchufable' | 'electrico' | 'glp' | 'gnc';

export type SpecialUse = 'ninguno' | 'taxi' | 'autoescuela' | 'ambulancia' | 'escolar';

export type Timing = 'correa' | 'cadena' | 'nose';

export type FinalDrive = 'cadena' | 'correa' | 'cardan';

export type Vehicle = {
  id: string;
  type: VehicleType;
  itvCategory: ItvCategory;
  name: string;
  color: string | null;
  photo: string | null;
  plate: string | null;
  brand: string | null;
  model: string | null;
  version: string | null;
  vin: string | null;
  firstRegistration: string | null;
  fuel: Fuel;
  cc: number | null;
  powerKw: number | null;
  automatic: boolean;
  timing: Timing;
  finalDrive: FinalDrive | null;
  twoStroke: boolean;
  cvt: boolean;
  severeUse: boolean;
  specialUse: SpecialUse;
  historic: boolean;
  purchaseDate: string | null;
  purchaseKm: number | null;
  tyreFront: string | null;
  tyreRear: string | null;
  pressureFront: string | null;
  pressureRear: string | null;
  evRangeKm: number | null;
  labelOverride: string | null;
  itvNextOverride: string | null;
  archived: boolean;
  sort: number;
  notes: string | null;
  createdAt: string;
};

export type TaskKind = 'cambio' | 'revision';

export type Task = {
  id: string;
  vehicleId: string;
  key: string;
  name: string;
  kind: TaskKind;
  intervalKm: number | null;
  intervalMonths: number | null;
  active: boolean;
  custom: boolean;
  lastDate: string | null;
  lastKm: number | null;
  notes: string | null;
};

export type OdometerReading = { id: string; vehicleId: string; date: string; km: number; source: 'manual' | 'foto' | 'repostaje' | 'mantenimiento' | 'alta' };

export type Service = {
  id: string;
  vehicleId: string;
  date: string;
  km: number | null;
  workshopId: string | null;
  partsCents: number | null;
  laborCents: number | null;
  totalCents: number | null;
  diy: boolean;
  notes: string | null;
  taskIds: string[];
  taskNames: string[];
};

export type ExpenseCategory = 'mantenimiento' | 'reparacion' | 'itv' | 'seguro' | 'impuesto' | 'combustible' | 'neumaticos' | 'accesorios' | 'aparcamiento' | 'lavado' | 'multas' | 'otros';

export type Expense = { id: string; vehicleId: string; date: string; category: ExpenseCategory; amountCents: number; km: number | null; serviceId: string | null; notes: string | null };

export type FuelFill = { id: string; vehicleId: string; date: string; km: number; quantity: number; totalCents: number | null; full: boolean; notes: string | null };

export type ItvResult = 'favorable' | 'desfavorable' | 'negativa';

export type ItvRecord = { id: string; vehicleId: string; date: string; result: ItvResult; station: string | null; defects: string | null; costCents: number | null; nextDue: string | null };

export type Insurance = { vehicleId: string; company: string | null; policy: string | null; expiry: string | null; amountCents: number | null; assistancePhone: string | null; coverage: string | null };

export type Obligation = { id: string; vehicleId: string | null; kind: 'impuesto' | 'v16' | 'otro'; name: string; dueDate: string | null; periodMonths: number | null; amountCents: number | null };

export type Driver = { id: string; name: string; licenses: string; expiry: string | null; notes: string | null };

export type Workshop = { id: string; name: string; phone: string | null; address: string | null; notes: string | null };

export type FileOwner = 'vehicle' | 'service' | 'itv' | 'expense';

export type StoredFile = { id: string; ownerType: FileOwner; ownerId: string; kind: 'foto' | 'pdf'; path: string; title: string | null; expiry: string | null; createdAt: string };
