/**
 * Otras obligaciones legales: equipamiento obligatorio, carné de conducir y enlaces oficiales.
 * Revisado el 2026-12-01. Funciones puras → __tests__/rules-test.ts.
 */
import type { VehicleType } from '@/lib/types';

export type EquipmentItem = { key: string; name: string; text: string; source: string };

const V16: EquipmentItem = {
  key: 'v16',
  name: 'Baliza V16 conectada',
  text: 'Obligatoria desde el 1 de enero de 2026. Los triángulos y las V16 que no están conectadas ya no valen para señalizar una avería. Comprueba de vez en cuando las pilas o la carga y la fecha de fin de la conexión.',
  source: 'Reglamento General de Vehículos; nota de prensa de la DGT del 25 de noviembre de 2025.',
};

/** Equipamiento obligatorio u orientativo según el tipo de vehículo */
export function equipmentFor(type: VehicleType): EquipmentItem[] {
  const car = type === 'turismo' || type === 'furgoneta' || type === 'autocaravana';
  if (car) {
    return [
      V16,
      { key: 'chaleco', name: 'Chaleco reflectante', text: 'Hay que ponérselo antes de bajar del vehículo en carretera. Llévalo a mano, no en el maletero.', source: 'Reglamento General de Circulación.' },
      { key: 'rueda', name: 'Rueda de repuesto o kit antipinchazos', text: 'Con las herramientas para cambiarla. Revisa la presión de la de repuesto y la fecha del kit.', source: 'Reglamento General de Vehículos.' },
      { key: 'documentacion', name: 'Permiso de circulación, ficha técnica y seguro', text: 'Se pueden llevar en papel o en la app miDGT. El justificante del seguro no es obligatorio llevarlo, pero ayuda en un accidente.', source: 'DGT.' },
    ];
  }
  return [
    { key: 'casco', name: 'Casco homologado', text: 'Obligatorio para el conductor y el pasajero, abrochado. Mira la etiqueta de homologación (ECE 22.06 en los nuevos).', source: 'Reglamento General de Circulación.' },
    { key: 'documentacion', name: 'Permiso de circulación, ficha técnica y seguro', text: 'Se pueden llevar en papel o en la app miDGT.', source: 'DGT.' },
    { key: 'chaleco', name: 'Chaleco o prenda reflectante', text: 'Recomendable para bajar de la moto en carretera.', source: 'DGT, recomendación.' },
  ];
}

/** Vigencia del carné según el Reglamento General de Conductores (RD 818/2009) */
export const LICENSE_RULES = 'Los carnés AM, A1, A2, A, B y B+E valen 10 años, y 5 años a partir de los 65. Los de camión y autobús (C y D) valen 5 años, y 3 a partir de los 65. La fecha de caducidad está en el campo 4b del carné.';

/** Días antes de la caducidad del carné para avisar (la renovación se puede hacer 3 meses antes) */
export const LICENSE_NOTICE_DAYS = 90;

/** Enlaces oficiales (se abren en el navegador). Comprobar que siguen vivos en cada versión. */
export const LINKS = {
  /** Sede electrónica de la DGT: informe del vehículo, puntos, renovación del carné */
  dgtSede: 'https://sede.dgt.gob.es/',
  dgtLabel: 'https://www.dgt.es/nuestros-servicios/tu-vehiculo/tus-vehiculos/distintivo-ambiental/',
  boeItv: 'https://www.boe.es/buscar/act.php?id=BOE-A-2017-12841',
  metNorway: 'https://www.met.no/en',
};

/** Búsqueda de llamadas a revisión de la marca (cada fabricante tiene su consulta por bastidor) */
export const recallSearchUrl = (brand: string | null) => `https://www.google.com/search?q=${encodeURIComponent(`${brand ?? ''} consulta llamada a revisión bastidor`.trim())}`;
