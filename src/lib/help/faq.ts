/**
 * Ayuda y preguntas frecuentes (Ajustes, Ayuda). Textos puros → __tests__/legal-test.ts.
 * Respuestas honestas: lo que la app hace, lo que no puede hacer y por qué.
 */
import { normalizeForCompare } from '@/lib/text';

export type Faq = { q: string; a: string };
export type FaqGroup = { title: string; items: Faq[] };

export const FAQ: readonly FaqGroup[] = [
  {
    title: 'Mantenimiento',
    items: [
      { q: '¿De dónde salen los intervalos del plan?', a: 'Son los intervalos habituales de los manuales de los fabricantes y las recomendaciones de RACE, RACC y los fabricantes de neumáticos y cadenas. Cada tarea dice su fuente. No hay una base de datos oficial y gratuita con el plan de cada modelo, así que el de tu manual manda: entra en la tarea, toca el intervalo y pon el tuyo.' },
      { q: '¿Qué es el uso exigente?', a: 'Mucha ciudad, trayectos cortos, remolque, caminos de tierra o mucho calor. Los fabricantes acortan entonces los intervalos de aceite y filtros. Si lo activas, la app los divide por dos.' },
      { q: '¿Por qué una tarea dice "Sin datos"?', a: 'Porque no sabemos cuándo se hizo por última vez. Entra en ella y escribe la fecha y los km, o apunta un mantenimiento que la incluya.' },
      { q: '¿Qué pasa si no sé cuándo se cambió la correa de distribución?', a: 'Si no hay factura que lo demuestre, lo prudente es preguntar en el taller con el bastidor y, si toca por km o por años, cambiarla: si se rompe, puede destrozar el motor.' },
      { q: '¿Cómo funciona el aviso de engrasar la cadena?', a: 'Si activas los consejos según el tiempo, la app descarga la previsión de tu zona. Cuando ha llovido, según la previsión, te recuerda limpiar y engrasar la cadena de la moto cuando esté seca.' },
    ],
  },
  {
    title: 'Kilómetros',
    items: [
      { q: '¿Por qué tengo que actualizar los km?', a: 'Porque ningún móvil puede leer el cuentakilómetros solo sin aparatos extra. Con una lectura a la semana, la app calcula tu ritmo y estima los km de cada día, así los avisos llegan a tiempo.' },
      { q: '¿Qué significa "km estimados"?', a: 'Son los km que calculamos para hoy con tu ritmo de uso desde la última lectura. Cuando escribes los reales, se corrige.' },
      { q: '¿Puedo leer los km con una foto?', a: 'Sí, en la versión instalada desde la tienda. Haz una foto del cuadro y la app propone el número que ha leído; tú lo confirmas. La foto se lee en tu móvil.' },
      { q: '¿Los repostajes cuentan como lectura?', a: 'Sí. Cada repostaje y cada mantenimiento con km actualizan el cuentakilómetros.' },
    ],
  },
  {
    title: 'ITV y papeles',
    items: [
      { q: '¿Cómo se calcula la ITV?', a: 'Con el Real Decreto 920/2017: la categoría del vehículo, la fecha de primera matriculación y la de tu última ITV. Si escribes la fecha de la tarjeta o de la pegatina, esa es la que manda.' },
      { q: '¿Puedo pasar la ITV antes de que caduque?', a: 'Sí. Si la pasas en los 30 días anteriores al vencimiento, la siguiente se cuenta desde la fecha en que vencía, así que no pierdes días.' },
      { q: '¿Qué pasa si la ITV sale desfavorable?', a: 'Solo puedes circular para ir al taller y volver a la estación, y tienes 2 meses para volver. Si es negativa, el vehículo no puede circular. La app te recuerda el plazo.' },
      { q: '¿El distintivo ambiental es exacto?', a: 'Es una estimación con el combustible y la fecha de matriculación. El distintivo depende de la norma Euro de la homologación: consúltalo en la DGT con la matrícula y, si no coincide, corrígelo en la app.' },
      { q: '¿Es obligatoria la baliza V16?', a: 'Sí, la V16 conectada es obligatoria desde el 1 de enero de 2026 en turismos y furgonetas. Los triángulos ya no valen para señalizar una avería. Las motos no están obligadas.' },
    ],
  },
  {
    title: 'Privacidad y copias',
    items: [
      { q: '¿Dónde están mis datos?', a: 'Solo en tu móvil. La app no tiene cuentas ni servidores. Por eso es importante hacer copias de seguridad.' },
      { q: '¿Cómo paso mis datos a otro móvil?', a: 'En Ajustes, Copia de seguridad, crea una copia y guárdala en Drive, iCloud o envíatela. En el móvil nuevo, al empezar, elige "Restaurar una copia de seguridad".' },
      { q: '¿Se guarda el titular del permiso de circulación?', a: 'No. Al leer el permiso, la app solo usa los datos del vehículo.' },
      { q: '¿Qué se envía para la previsión del tiempo?', a: 'Solo una ubicación aproximada (la capital de provincia que elijas o tu ubicación redondeada a 1 km), al Instituto Meteorológico de Noruega. Es opcional y está desactivado hasta que lo activas.' },
    ],
  },
  {
    title: 'Premium',
    items: [
      { q: '¿Qué incluye la versión gratuita?', a: 'Un vehículo con todo lo esencial: plan de mantenimiento, ITV, seguro, avisos, km, historial, gastos, lectura del permiso y copia de seguridad.' },
      { q: '¿Qué pasa con mis datos si no renuevo premium?', a: 'Nada: puedes seguir viéndolos y exportándolos siempre.' },
      { q: '¿Cómo cancelo la suscripción?', a: 'Desde los ajustes de suscripciones de tu cuenta de Apple o de Google, al menos 24 horas antes de la renovación.' },
    ],
  },
];

/** Preguntas que contienen todas las palabras buscadas (sin distinguir mayúsculas ni tildes) */
export function searchFaq(query: string, groups: readonly FaqGroup[] = FAQ): FaqGroup[] {
  const words = normalizeForCompare(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...groups];
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => words.every((w) => normalizeForCompare(`${i.q} ${i.a}`).includes(w))) }))
    .filter((g) => g.items.length > 0);
}
