/**
 * Distintivo ambiental de la DGT: ESTIMACIÓN a partir del combustible y la fecha de primera
 * matriculación. El distintivo real depende de la norma Euro de la homologación y lo asigna la DGT:
 * la app lo dice siempre y enlaza a la consulta oficial. Funciones puras → __tests__/rules-test.ts.
 *
 * Criterios (dgt.es, distintivo ambiental; revisado el 2026-12-01):
 * - 0: eléctricos, de autonomía extendida, de pila de combustible e híbridos enchufables con 40 km o más
 *   de autonomía eléctrica.
 * - ECO: híbridos no enchufables, enchufables con menos de 40 km, GLP y GNC.
 * - C: gasolina Euro 4 o posterior (en la práctica, matriculados desde 2006) y diésel Euro 6 (desde
 *   septiembre de 2015). Motos y ciclomotores Euro 3 o posterior (aprox. desde 2007).
 * - B: gasolina Euro 3 (desde 2001) y diésel Euro 4 y 5 (desde 2006). Motos Euro 2 (aprox. desde 2003).
 */
import type { Fuel, Vehicle } from '@/lib/types';

export type EnvLabel = '0' | 'ECO' | 'C' | 'B' | 'sin';

export const LABEL_SOURCE = 'Criterios de la DGT para el distintivo ambiental. Revisado el 1 de diciembre de 2026.';
export const DGT_LABEL_URL = 'https://www.dgt.es/nuestros-servicios/tu-vehiculo/tus-vehiculos/distintivo-ambiental/';

export const LABEL_INFO: Record<EnvLabel, { title: string; color: string; text: string }> = {
  '0': { title: 'Cero emisiones', color: '#1F6FD1', text: 'Eléctricos, de autonomía extendida, de hidrógeno e híbridos enchufables con 40 km o más de autonomía eléctrica.' },
  ECO: { title: 'ECO', color: '#1A8F7A', text: 'Híbridos, híbridos enchufables con menos de 40 km de autonomía, y vehículos de gas (GLP o GNC).' },
  C: { title: 'C (verde)', color: '#248A3D', text: 'Gasolina desde 2006 aproximadamente, diésel desde septiembre de 2015 y motos desde 2007.' },
  B: { title: 'B (amarilla)', color: '#B88A00', text: 'Gasolina desde 2001, diésel desde 2006 y motos desde 2003, aproximadamente.' },
  sin: { title: 'Sin distintivo', color: '#6E6E73', text: 'Vehículos anteriores a esas fechas. Pueden tener restricciones en las zonas de bajas emisiones.' },
};

type LabelVehicle = Pick<Vehicle, 'fuel' | 'firstRegistration' | 'type' | 'evRangeKm'>;

const isLight2Wheels = (t: Vehicle['type']) => t === 'moto' || t === 'ciclomotor' || t === 'quad';

/** Distintivo estimado, o null si falta la fecha */
export function estimateLabel(v: LabelVehicle): EnvLabel | null {
  const f: Fuel = v.fuel;
  if (f === 'electrico') return '0';
  if (f === 'enchufable') return v.evRangeKm != null && v.evRangeKm >= 40 ? '0' : 'ECO';
  if (f === 'hibrido' || f === 'glp' || f === 'gnc') return 'ECO';
  if (!v.firstRegistration) return null;
  const d = v.firstRegistration;
  if (isLight2Wheels(v.type)) {
    if (d >= '2007-01-01') return 'C';
    if (d >= '2003-01-01') return 'B';
    return 'sin';
  }
  if (f === 'diesel') {
    if (d >= '2015-09-01') return 'C';
    if (d >= '2006-01-01') return 'B';
    return 'sin';
  }
  if (d >= '2006-01-01') return 'C';
  if (d >= '2001-01-01') return 'B';
  return 'sin';
}
