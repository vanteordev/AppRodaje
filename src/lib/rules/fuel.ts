/**
 * Consumo por el método del depósito lleno: entre dos repostajes con el depósito lleno, el consumo es
 * lo que se ha echado después del primero (incluido el segundo) dividido entre los km recorridos.
 * Funciones puras → __tests__/fuel-test.ts.
 */
import type { FuelFill } from '@/lib/types';

export type Consumption = {
  /** l/100 km (o kWh/100 km) medio de todos los tramos válidos */
  average: number | null;
  /** Último tramo */
  last: number | null;
  /** Tramos (para la gráfica) */
  segments: { date: string; km: number; value: number }[];
  /** € por km con lo repostado entre el primer y el último lleno */
  costPerKm: number | null;
};

export function consumption(fills: Pick<FuelFill, 'date' | 'km' | 'quantity' | 'totalCents' | 'full'>[]): Consumption {
  const sorted = [...fills].sort((a, b) => a.km - b.km || (a.date < b.date ? -1 : 1));
  const segments: Consumption['segments'] = [];
  let lastFull: (typeof sorted)[number] | null = null;
  let acc = 0;
  let accCents = 0;
  let totalQty = 0;
  let totalKm = 0;
  let totalCents = 0;
  let centsKnown = true;
  for (const f of sorted) {
    if (lastFull) {
      acc += f.quantity;
      if (f.totalCents == null) centsKnown = false;
      accCents += f.totalCents ?? 0;
    }
    if (f.full) {
      if (lastFull) {
        const km = f.km - lastFull.km;
        if (km > 0 && acc > 0) {
          const value = (acc / km) * 100;
          if (value < 100) {
            segments.push({ date: f.date, km: f.km, value });
            totalQty += acc;
            totalKm += km;
            totalCents += accCents;
          }
        }
      }
      lastFull = f;
      acc = 0;
      accCents = 0;
    }
  }
  return {
    average: totalKm > 0 ? (totalQty / totalKm) * 100 : null,
    last: segments.length ? segments[segments.length - 1].value : null,
    segments,
    costPerKm: totalKm > 0 && centsKnown && totalCents > 0 ? totalCents / totalKm : null,
  };
}
