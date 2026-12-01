import type { VehicleInput } from '@/db/vehicles';
import type { Vehicle } from '@/lib/types';

/** Datos de vehículo de ejemplo para las pruebas */
export function vehicleInput(p: Partial<VehicleInput> = {}): VehicleInput {
  return {
    type: 'turismo',
    itvCategory: 'M1',
    name: 'El Golf',
    color: null,
    photo: null,
    plate: '1234 BCD',
    brand: 'Volkswagen',
    model: 'Golf',
    version: null,
    vin: null,
    firstRegistration: '2018-03-15',
    fuel: 'gasolina',
    cc: 1498,
    powerKw: 110,
    automatic: false,
    timing: 'correa',
    finalDrive: null,
    twoStroke: false,
    cvt: false,
    severeUse: false,
    specialUse: 'ninguno',
    historic: false,
    purchaseDate: null,
    purchaseKm: null,
    tyreFront: null,
    tyreRear: null,
    pressureFront: null,
    pressureRear: null,
    evRangeKm: null,
    labelOverride: null,
    itvNextOverride: null,
    notes: null,
    ...p,
  };
}

export function vehicle(p: Partial<Vehicle> = {}): Vehicle {
  return { ...vehicleInput(), id: 'v1', archived: false, sort: 0, createdAt: '2026-01-01T00:00:00.000Z', ...p } as Vehicle;
}
