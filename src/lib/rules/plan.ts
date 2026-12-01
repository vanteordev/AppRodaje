/**
 * Plan base de mantenimiento: tareas e intervalos ORIENTATIVOS por tipo de vehículo, combustible,
 * transmisión y uso (CLAUDE.md §6.3). El manual del vehículo manda: cada intervalo se puede cambiar.
 * Funciones puras → __tests__/plan-test.ts.
 *
 * Fuentes: manuales de los fabricantes (intervalos habituales del mercado), RACE y RACC (consejos de
 * mantenimiento), fabricantes de neumáticos (Michelin, Continental, Pirelli), fabricantes de cadenas
 * de moto (DID, RK) y el Reglamento General de Vehículos (profundidad mínima del dibujo).
 * Revisado el 2026-12-01. Verificar y actualizar en cada versión.
 */
import type { TaskKind, Vehicle } from '@/lib/types';

export type TaskTemplate = {
  key: string;
  name: string;
  kind: TaskKind;
  km: number | null;
  months: number | null;
  /** Por qué se hace (se enseña en la ficha de la tarea) */
  why: string;
  source: string;
  /** El uso severo reduce el intervalo de km a la mitad (criterio habitual de los manuales) */
  severe?: boolean;
  /** Aviso destacado (p. ej. correa de distribución) */
  warning?: string;
  /** Viene desactivada (el usuario la activa si aplica) */
  off?: boolean;
  /** Se reprograma con el tiempo (engrase tras la lluvia) */
  weather?: 'lluvia';
};

const MANUAL = 'Intervalo habitual en los manuales de los fabricantes. El de tu manual manda.';
const RACE = 'Recomendación habitual de RACE y RACC y de los manuales de los fabricantes.';
const TYRES = 'Fabricantes de neumáticos (Michelin, Continental, Pirelli) y Reglamento General de Vehículos.';
const CHAIN = 'Recomendación de los fabricantes de cadenas de moto (DID, RK) y de los manuales.';

type PlanVehicle = Pick<Vehicle, 'type' | 'fuel' | 'automatic' | 'timing' | 'finalDrive' | 'twoStroke' | 'cvt' | 'severeUse'>;

const isCarLike = (t: Vehicle['type']) => t === 'turismo' || t === 'furgoneta' || t === 'autocaravana';

function carTasks(v: PlanVehicle): TaskTemplate[] {
  const electric = v.fuel === 'electrico';
  const hybrid = v.fuel === 'hibrido' || v.fuel === 'enchufable';
  const combustion = !electric;
  const diesel = v.fuel === 'diesel';
  const t: TaskTemplate[] = [];

  if (combustion) {
    t.push({
      key: 'aceite',
      name: 'Aceite y filtro de aceite',
      kind: 'cambio',
      km: 15000,
      months: 12,
      severe: true,
      why: 'El aceite pierde sus propiedades con los km y con el tiempo, aunque el coche se use poco. Un aceite gastado desgasta el motor y el turbo.',
      source: `${MANUAL} Muchos motores modernos admiten intervalos largos (hasta 30.000 km o 2 años) con aceite "long life": compruébalo en el manual.`,
    });
    t.push({ key: 'filtro-aire', name: 'Filtro de aire', kind: 'cambio', km: 30000, months: 24, severe: true, why: 'Un filtro sucio hace que el motor respire peor y gaste más.', source: MANUAL });
    t.push({
      key: 'filtro-combustible',
      name: 'Filtro de combustible',
      kind: 'cambio',
      km: diesel ? 30000 : 60000,
      months: diesel ? 24 : null,
      why: diesel ? 'En los diésel retiene el agua y la suciedad del gasóleo, que dañan los inyectores.' : 'Retiene la suciedad del combustible. En muchos gasolina es de larga duración.',
      source: MANUAL,
    });
    if (!diesel) t.push({ key: 'bujias', name: 'Bujías', kind: 'cambio', km: 60000, months: 48, why: 'Unas bujías gastadas provocan tirones, más consumo y peor arranque.', source: `${MANUAL} Las de iridio o platino pueden durar más.` });
    if (v.timing === 'correa' || v.timing === 'nose') {
      t.push({
        key: 'distribucion',
        name: 'Correa de distribución y bomba de agua',
        kind: 'cambio',
        km: 120000,
        months: 72,
        why: 'Si se rompe, en la mayoría de motores las válvulas chocan con los pistones y el motor queda destrozado.',
        source: MANUAL,
        warning: 'El intervalo cambia muchísimo de un motor a otro (de 60.000 a 240.000 km). Compruébalo en el manual o pregunta en el taller con tu bastidor.',
      });
    }
    t.push({ key: 'correa-accesorios', name: 'Correa de accesorios', kind: 'revision', km: 60000, months: 48, why: 'Mueve el alternador y el aire acondicionado. Con grietas puede romperse y dejarte sin batería.', source: MANUAL });
    if (v.automatic) t.push({ key: 'aceite-caja', name: 'Aceite de la caja automática', kind: 'cambio', km: 60000, months: null, why: 'Alarga la vida de la caja. Algunos fabricantes lo dan como "de por vida" y otros no.', source: MANUAL });
  }

  t.push({ key: 'filtro-habitaculo', name: 'Filtro de habitáculo', kind: 'cambio', km: 15000, months: 12, why: 'Filtra el polen y la contaminación que entra en el coche, y evita que se empañen los cristales.', source: MANUAL });
  t.push({ key: 'liquido-frenos', name: 'Líquido de frenos', kind: 'cambio', km: null, months: 24, why: 'Absorbe humedad con el tiempo. Con agua hierve antes y el pedal se queda largo en una frenada fuerte.', source: RACE });
  t.push({ key: 'frenos', name: 'Pastillas y discos de freno', kind: 'revision', km: 15000, months: 12, why: 'Se gastan con el uso. Revisarlos evita estropear los discos y frenar peor.', source: RACE });
  t.push({
    key: 'refrigerante',
    name: electric ? 'Refrigerante de la batería y del motor' : 'Líquido refrigerante',
    kind: 'cambio',
    km: electric ? null : 120000,
    months: 60,
    why: 'Protege del calor, de las heladas y de la corrosión. Con los años pierde sus aditivos.',
    source: MANUAL,
  });
  if (hybrid) t.push({ key: 'sistema-hibrido', name: 'Revisión del sistema híbrido', kind: 'revision', km: 15000, months: 12, why: 'Ventilador y filtro de la batería híbrida, refrigerante del inversor y estado de la batería.', source: MANUAL });
  if (electric) t.push({ key: 'revision-general', name: 'Revisión general', kind: 'revision', km: 30000, months: 12, why: 'Los eléctricos necesitan poco, pero hay que revisar frenos, suspensión, batería de 12 V y software.', source: MANUAL });
  t.push({ key: 'bateria', name: electric ? 'Batería de 12 V' : 'Batería', kind: 'revision', km: null, months: 12, why: 'Suele durar de 4 a 5 años. Se revisa cada año a partir de los 3, sobre todo antes del invierno.', source: RACE });
  t.push({ key: 'presion', name: 'Presión de los neumáticos', kind: 'revision', km: null, months: 1, why: 'Con poca presión se gastan antes, gasta más y frena peor. Se mide en frío.', source: TYRES });
  t.push({
    key: 'neumaticos',
    name: 'Neumáticos: desgaste y edad',
    kind: 'revision',
    km: 10000,
    months: 12,
    why: 'El mínimo legal es 1,6 mm de dibujo en turismos y furgonetas. Con menos de 3 mm frenan bastante peor en mojado. La goma se endurece con los años: revísalos a fondo desde los 5 años y cámbialos como mucho a los 10.',
    source: TYRES,
  });
  t.push({ key: 'escobillas', name: 'Escobillas', kind: 'cambio', km: null, months: 12, why: 'El sol y el frío las endurecen. Si dejan marcas, no limpian bien con lluvia.', source: RACE });
  t.push({ key: 'amortiguadores', name: 'Amortiguadores y suspensión', kind: 'revision', km: 20000, months: 24, why: 'Unos amortiguadores gastados alargan la frenada y empeoran la estabilidad.', source: RACE });
  t.push({ key: 'aire-acondicionado', name: 'Aire acondicionado', kind: 'revision', km: null, months: 24, why: 'Pierde gas poco a poco y acumula humedad y bacterias.', source: RACE });
  return t;
}

function motoTasks(v: PlanVehicle): TaskTemplate[] {
  const electric = v.fuel === 'electrico';
  const moped = v.type === 'ciclomotor';
  const t: TaskTemplate[] = [];
  const drive = v.finalDrive ?? (v.cvt ? 'correa' : 'cadena');

  if (drive === 'cadena') {
    t.push({
      key: 'cadena-engrase',
      name: 'Cadena: limpiar y engrasar',
      kind: 'revision',
      km: 500,
      months: 1,
      weather: 'lluvia',
      why: 'Una cadena seca o sucia se gasta muy rápido y se lleva por delante piñón y corona. Engrásala también después de la lluvia o de lavar la moto, con la cadena seca y templada.',
      source: CHAIN,
    });
    t.push({ key: 'cadena-tension', name: 'Cadena: tensión y holgura', kind: 'revision', km: 1000, months: 3, why: 'Muy tensa rompe rodamientos; muy floja puede salirse. La holgura correcta viene en el basculante o en el manual.', source: CHAIN });
    t.push({ key: 'kit-transmision', name: 'Kit de transmisión (cadena, piñón y corona)', kind: 'revision', km: 20000, months: null, why: 'Se cambia entero cuando los dientes están gastados o la cadena tiene puntos duros.', source: CHAIN });
  }
  if (drive === 'cardan') t.push({ key: 'cardan', name: 'Aceite del grupo cónico (cardán)', kind: 'cambio', km: 24000, months: 24, why: 'Lubrica el grupo final. Se cambia mucho menos que el aceite del motor.', source: MANUAL });
  if (v.cvt) t.push({ key: 'variador', name: 'Correa, variador y rodillos', kind: 'cambio', km: moped ? 10000 : 20000, months: null, severe: true, why: 'Si la correa se rompe, la moto se queda parada. Los rodillos gastados hacen que acelere peor.', source: MANUAL });

  if (!electric) {
    if (v.twoStroke) t.push({ key: 'aceite-mezcla', name: 'Aceite de mezcla (2 tiempos)', kind: 'revision', km: 500, months: 1, why: 'El motor de 2 tiempos se engrasa con este aceite. Si se acaba, el motor se gripa.', source: MANUAL });
    else t.push({ key: 'aceite', name: 'Aceite y filtro de aceite', kind: 'cambio', km: moped ? 3000 : 6000, months: 12, severe: true, why: 'En las motos el aceite también lubrica el cambio y el embrague, y trabaja a más vueltas: se cambia antes que en un coche.', source: `${MANUAL} Varía mucho: de 3.000 a 12.000 km.` });
    t.push({ key: 'filtro-aire', name: 'Filtro de aire', kind: 'cambio', km: moped ? 6000 : 12000, months: 24, severe: true, why: 'Un filtro sucio hace que el motor rinda menos y gaste más.', source: MANUAL });
    t.push({ key: 'bujias', name: 'Bujías', kind: 'cambio', km: moped ? 6000 : 12000, months: null, why: 'Unas bujías gastadas dan tirones y arranques difíciles.', source: MANUAL });
    if (!moped && !v.twoStroke) t.push({ key: 'valvulas', name: 'Holgura de válvulas', kind: 'revision', km: 24000, months: null, why: 'Con el uso cambia la holgura. Si se cierra, el motor pierde compresión y se pueden quemar las válvulas.', source: `${MANUAL} Varía de 12.000 a 40.000 km según el motor.` });
  }

  t.push({ key: 'liquido-frenos', name: 'Líquido de frenos', kind: 'cambio', km: null, months: 24, why: 'Absorbe humedad. En una moto un tacto esponjoso en una frenada fuerte es muy peligroso.', source: RACE });
  t.push({ key: 'frenos', name: 'Pastillas de freno', kind: 'revision', km: 5000, months: 12, why: 'Se gastan rápido, sobre todo la delantera. Mira el testigo de desgaste de la pastilla.', source: RACE });
  if (!moped) t.push({ key: 'refrigerante', name: 'Líquido refrigerante', kind: 'cambio', km: null, months: 24, why: 'Las motos refrigeradas por agua necesitan cambiarlo con más frecuencia que los coches. Si tu moto es de aire, desactiva esta tarea.', source: MANUAL });
  if (!moped) t.push({ key: 'horquilla', name: 'Aceite de horquilla', kind: 'cambio', km: 20000, months: 24, why: 'Con el aceite gastado la moto rebota y pierde estabilidad en las frenadas.', source: MANUAL });
  t.push({ key: 'presion', name: 'Presión de los neumáticos', kind: 'revision', km: null, months: 0.5, why: 'En moto la presión es aún más importante: cambia cómo entra en las curvas y cómo frena. Se mide en frío.', source: TYRES });
  t.push({
    key: 'neumaticos',
    name: 'Neumáticos: desgaste y edad',
    kind: 'revision',
    km: 5000,
    months: 6,
    why: 'Las ranuras principales del dibujo tienen que verse enteras. Mira también grietas y la fecha (código DOT): revísalos a fondo desde los 5 años.',
    source: TYRES,
  });
  t.push({ key: 'bateria', name: 'Batería', kind: 'revision', km: null, months: 12, why: 'Si la moto pasa semanas parada, un mantenedor de carga evita que se descargue del todo.', source: RACE });
  t.push({ key: 'cables', name: 'Cables, mandos y luces', kind: 'revision', km: 6000, months: 12, why: 'Un cable de embrague o de gas seco se endurece y puede romperse.', source: MANUAL });
  return t;
}

/** Tareas del plan base para un vehículo (con el uso severo ya aplicado) */
export function planFor(v: PlanVehicle): TaskTemplate[] {
  const base = isCarLike(v.type) ? carTasks(v) : motoTasks(v);
  if (!v.severeUse) return base;
  return base.map((t) => (t.severe && t.km ? { ...t, km: Math.round(t.km / 2) } : t));
}

/** Plantilla de una tarea por su clave (para mostrar el porqué y la fuente) */
export function templateFor(v: PlanVehicle, key: string): TaskTemplate | null {
  return planFor(v).find((t) => t.key === key) ?? null;
}

/** "cada mes", "cada 15 días", "cada 2 años", "cada 18 meses" */
export function monthsText(months: number): string {
  if (months < 1) return `cada ${Math.round(months * 30)} días`;
  if (months === 1) return 'cada mes';
  if (months === 12) return 'cada año';
  if (months % 12 === 0) return `cada ${months / 12} años`;
  return `cada ${months} meses`;
}

/** "Cada 15.000 km o cada año, lo que antes llegue" */
export function intervalText(km: number | null, months: number | null): string {
  const kmText = km ? `cada ${String(km).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} km` : null;
  const mText = months ? monthsText(months) : null;
  const text = kmText && mText ? `${kmText} o ${mText}, lo que antes llegue` : (kmText ?? mText ?? 'sin intervalo fijo');
  return text[0].toUpperCase() + text.slice(1);
}
