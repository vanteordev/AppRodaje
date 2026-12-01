/**
 * Listas de comprobación (CLAUDE.md §4.10). Cada punto con su explicación.
 */
export type Checklist = {
  key: string;
  title: string;
  /** Para qué vehículos tiene sentido */
  for: 'todos' | 'coche' | 'moto';
  intro: string;
  items: { key: string; text: string; why?: string }[];
  premium?: boolean;
};

export const CHECKLISTS: Checklist[] = [
  {
    key: 'viaje',
    title: 'Antes de un viaje largo',
    for: 'todos',
    intro: 'Cinco minutos antes de salir evitan la mayoría de averías en carretera.',
    items: [
      { key: 'presion', text: 'Presión de los neumáticos en frío, con la carga del viaje', why: 'Con el coche cargado suele recomendarse más presión: mira la etiqueta de la puerta o la tapa del depósito.' },
      { key: 'dibujo', text: 'Dibujo y estado de los neumáticos (también el de repuesto)' },
      { key: 'aceite', text: 'Nivel de aceite' },
      { key: 'refrigerante', text: 'Nivel del refrigerante, con el motor frío' },
      { key: 'limpia', text: 'Líquido y escobillas del limpiaparabrisas' },
      { key: 'luces', text: 'Todas las luces, también las de freno' },
      { key: 'frenos', text: 'Que el freno no haga ruidos ni vibre' },
      { key: 'v16', text: 'Baliza V16 conectada con carga y chaleco a mano' },
      { key: 'docs', text: 'Seguro al día y teléfono de asistencia en carretera guardado' },
      { key: 'carga', text: 'Equipaje bien sujeto y lo pesado abajo' },
    ],
  },
  {
    key: 'invierno',
    title: 'Antes del invierno',
    for: 'todos',
    intro: 'El frío es la época de más averías de batería y de más accidentes por neumáticos gastados.',
    items: [
      { key: 'bateria', text: 'Batería revisada (si tiene más de 3 o 4 años, mídela en el taller)' },
      { key: 'anticongelante', text: 'Anticongelante en buen estado y al nivel' },
      { key: 'neumaticos', text: 'Neumáticos con al menos 3 mm de dibujo o neumáticos de invierno o todo tiempo', why: 'El mínimo legal es 1,6 mm, pero con menos de 3 mm la frenada en mojado empeora mucho.' },
      { key: 'cadenas', text: 'Cadenas o fundas si vas a zona de nieve, y practicar ponerlas' },
      { key: 'luces', text: 'Luces limpias y bien reguladas' },
      { key: 'limpia', text: 'Líquido limpiaparabrisas con anticongelante' },
      { key: 'climatizador', text: 'Desempañado y filtro de habitáculo en buen estado' },
    ],
  },
  {
    key: 'verano',
    title: 'Antes del verano',
    for: 'coche',
    intro: 'El calor castiga el refrigerante, los neumáticos y el aire acondicionado.',
    items: [
      { key: 'aire', text: 'Aire acondicionado: que enfríe y no huela mal' },
      { key: 'refrigerante', text: 'Nivel del refrigerante y estado de los manguitos' },
      { key: 'presion', text: 'Presión de los neumáticos en frío' },
      { key: 'agua', text: 'Agua para el viaje y parasol' },
    ],
  },
  {
    key: 'moto-invernaje',
    title: 'Moto: guardarla para el invierno',
    for: 'moto',
    intro: 'Si la moto va a estar parada semanas, así la encontrarás bien en primavera.',
    items: [
      { key: 'lavar', text: 'Lavarla y secarla bien, y engrasar la cadena' },
      { key: 'deposito', text: 'Depósito lleno (evita óxido dentro) o con estabilizador' },
      { key: 'bateria', text: 'Mantenedor de carga en la batería, o desconectarla' },
      { key: 'neumaticos', text: 'Neumáticos inflados un poco por encima y, si se puede, caballete' },
      { key: 'funda', text: 'Funda transpirable y lugar seco' },
      { key: 'seguro', text: 'Revisar si tu seguro tiene modalidad de baja temporal o por uso' },
    ],
  },
  {
    key: 'moto-primavera',
    title: 'Moto: puesta a punto de primavera',
    for: 'moto',
    intro: 'Antes de la primera salida después del invierno.',
    items: [
      { key: 'bateria', text: 'Batería cargada y bornes limpios' },
      { key: 'presion', text: 'Presión y estado de los neumáticos (grietas, fecha)' },
      { key: 'cadena', text: 'Cadena limpia, engrasada y con su holgura' },
      { key: 'frenos', text: 'Frenos: pastillas y líquido (si tiene más de 2 años, cámbialo)' },
      { key: 'niveles', text: 'Aceite y refrigerante' },
      { key: 'luces', text: 'Luces, intermitentes y claxon' },
      { key: 'equipo', text: 'Casco, guantes y ropa en buen estado' },
    ],
  },
  {
    key: 'usado',
    title: 'Después de comprar un vehículo usado',
    for: 'todos',
    intro: 'Lo que conviene hacer al comprar un vehículo de segunda mano si no sabes cómo se ha mantenido.',
    items: [
      { key: 'transferencia', text: 'Cambio de titularidad hecho en la DGT' },
      { key: 'seguro', text: 'Seguro a tu nombre desde el primer día' },
      { key: 'informe', text: 'Informe del vehículo de la DGT (cargas, ITV, km registrados)' },
      { key: 'aceite', text: 'Cambio de aceite y filtros para empezar de cero' },
      { key: 'distribucion', text: 'Saber cuándo se cambió la correa de distribución (si no hay factura, valorar cambiarla)' },
      { key: 'frenos', text: 'Líquido de frenos y revisión de frenos' },
      { key: 'neumaticos', text: 'Edad y estado de los neumáticos' },
      { key: 'llamadas', text: 'Comprobar si tiene llamadas a revisión pendientes' },
    ],
  },
];

export function checklistsFor(hasCar: boolean, hasMoto: boolean): Checklist[] {
  return CHECKLISTS.filter((c) => c.for === 'todos' || (c.for === 'coche' && hasCar) || (c.for === 'moto' && hasMoto));
}
