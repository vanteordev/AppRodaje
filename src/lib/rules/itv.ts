/**
 * Calendario de la ITV según el Real Decreto 920/2017, art. 6 (texto consolidado del BOE, revisado el
 * 2026-12-01: https://www.boe.es/buscar/act.php?id=BOE-A-2017-12841). Funciones puras →
 * __tests__/itv-test.ts.
 *
 * - La antigüedad se cuenta desde la primera matriculación (art. 6.1).
 * - Si se pasa en los 30 días anteriores al vencimiento, la siguiente se cuenta desde el vencimiento
 *   (art. 6.5).
 * - Desfavorable o negativa: 2 meses para volver (art. 11).
 * La fecha que manda es la de la tarjeta ITV o la pegatina: el usuario puede escribirla y sustituye
 * al cálculo.
 */
import { addMonths, daysBetween, fullYears } from '@/lib/dates';
import type { ItvCategory, ItvRecord, SpecialUse, Vehicle } from '@/lib/types';

export const ITV_SOURCE = 'Real Decreto 920/2017, art. 6 (BOE). Revisado el 1 de diciembre de 2026.';

/** Días antes del vencimiento en que se puede pasar sin perder días (art. 6.5) */
export const ITV_EARLY_DAYS = 30;
/** Meses para volver tras una ITV desfavorable o negativa (art. 11) */
export const ITV_REINSPECTION_MONTHS = 2;

type Rule = {
  /** Años exento desde la matriculación (0 = sin exención) */
  exemptYears: number;
  /** Tramos: a partir de `fromYears` de antigüedad, cada `months` meses */
  steps: { fromYears: number; months: number }[];
  text: string;
};

const RULES: Record<ItvCategory, Rule> = {
  L1e: { exemptYears: 3, steps: [{ fromYears: 3, months: 24 }], text: 'Ciclomotores: la primera a los 3 años y después cada 2 años.' },
  L: { exemptYears: 4, steps: [{ fromYears: 4, months: 24 }], text: 'Motos, triciclos y quads: la primera a los 4 años y después cada 2 años.' },
  M1: {
    exemptYears: 4,
    steps: [
      { fromYears: 4, months: 24 },
      { fromYears: 10, months: 12 },
    ],
    text: 'Turismos: la primera a los 4 años, cada 2 años hasta los 10 y después cada año.',
  },
  N1: {
    exemptYears: 2,
    steps: [
      { fromYears: 2, months: 24 },
      { fromYears: 6, months: 12 },
      { fromYears: 10, months: 6 },
    ],
    text: 'Furgonetas y vehículos de mercancías de hasta 3.500 kg: la primera a los 2 años, cada 2 años hasta los 6, cada año hasta los 10 y después cada 6 meses.',
  },
};

const SPECIAL: Record<Exclude<SpecialUse, 'ninguno'>, Rule> = {
  autoescuela: {
    exemptYears: 2,
    steps: [
      { fromYears: 2, months: 12 },
      { fromYears: 5, months: 6 },
    ],
    text: 'Autoescuela: la primera a los 2 años, cada año hasta los 5 y después cada 6 meses.',
  },
  taxi: { exemptYears: 0, steps: [{ fromYears: 0, months: 12 }, { fromYears: 5, months: 6 }], text: 'Taxis: cada año hasta los 5 años y después cada 6 meses.' },
  ambulancia: { exemptYears: 0, steps: [{ fromYears: 0, months: 12 }, { fromYears: 5, months: 6 }], text: 'Ambulancias: cada año hasta los 5 años y después cada 6 meses.' },
  escolar: { exemptYears: 0, steps: [{ fromYears: 0, months: 12 }, { fromYears: 5, months: 6 }], text: 'Transporte escolar y de menores: cada año hasta los 5 años y después cada 6 meses.' },
};

type ItvVehicle = Pick<Vehicle, 'itvCategory' | 'specialUse' | 'historic' | 'firstRegistration' | 'type'>;

/** Regímenes especiales (art. 6.1): autoescuela en L y M1; taxis, ambulancias y escolar en M1 */
function ruleFor(v: ItvVehicle): Rule {
  if (v.specialUse === 'autoescuela' && (v.itvCategory === 'M1' || v.itvCategory === 'L')) return SPECIAL.autoescuela;
  if (v.specialUse !== 'ninguno' && v.specialUse !== 'autoescuela' && v.itvCategory === 'M1') return SPECIAL[v.specialUse];
  return RULES[v.itvCategory];
}

/** Texto con la periodicidad que aplica a este vehículo */
export function itvRuleText(v: ItvVehicle): string {
  if (v.historic) return historicText(v);
  return ruleFor(v).text;
}

function historicText(v: ItvVehicle) {
  if (v.itvCategory === 'L1e') return 'Ciclomotor histórico: exento de ITV.';
  if (v.itvCategory === 'L') return 'Moto histórica: cada 4 años.';
  return 'Vehículo histórico: con menos de 30 años, como su categoría; de 30 a 40, cada 2 años; de 40 a 45, cada 3; con más de 45, cada 4; con más de 60, exento.';
}

/** Meses hasta la siguiente ITV según la antigüedad en una fecha; null = exento en esa fecha */
export function periodMonthsAt(v: ItvVehicle, date: string): number | null {
  if (!v.firstRegistration) return null;
  const age = Math.max(0, fullYears(v.firstRegistration, date));
  if (v.historic) {
    if (v.itvCategory === 'L1e') return null;
    if (age >= 60) return null;
    if (v.itvCategory === 'L') return 48;
    if (age >= 45) return 48;
    if (age >= 40) return 36;
    if (age >= 30) return 24;
  }
  const rule = ruleFor(v);
  if (age < rule.exemptYears) return null;
  let months = rule.steps[0].months;
  for (const s of rule.steps) if (age >= s.fromYears) months = s.months;
  return months;
}

/** ¿Está exento para siempre? (histórico de más de 60 años o ciclomotor histórico) */
export function itvExemptForever(v: ItvVehicle, today: string): boolean {
  if (!v.historic || !v.firstRegistration) return false;
  return v.itvCategory === 'L1e' || fullYears(v.firstRegistration, today) >= 60;
}

/** Primera ITV: al acabar la exención (o al año si no hay exención) */
export function firstItvDue(v: ItvVehicle): string | null {
  if (!v.firstRegistration) return null;
  const rule = ruleFor(v);
  if (rule.exemptYears > 0) return addMonths(v.firstRegistration, rule.exemptYears * 12);
  return addMonths(v.firstRegistration, rule.steps[0].months);
}

/**
 * Siguiente vencimiento tras una ITV favorable en `passed`. `previousDue` es la fecha en que vencía la
 * anterior (si se conoce): si se pasó en los 30 días anteriores, se cuenta desde esa fecha.
 */
export function nextAfterPass(v: ItvVehicle, passed: string, previousDue: string | null): string | null {
  let base = passed;
  if (previousDue) {
    const d = daysBetween(passed, previousDue);
    if (d >= 0 && d <= ITV_EARLY_DAYS) base = previousDue;
  }
  // Si se pasa voluntariamente durante la exención, cuenta la periodicidad del primer tramo
  const months = periodMonthsAt(v, base) ?? (v.firstRegistration && !itvExemptForever(v, base) ? ruleFor(v).steps[0].months : null);
  if (!months) return null;
  return addMonths(base, months);
}

export type ItvStatus =
  | { kind: 'sin-datos'; text: string }
  | { kind: 'exento'; text: string }
  | { kind: 'reinspeccion'; due: string; days: number; result: 'desfavorable' | 'negativa'; text: string }
  | { kind: 'vigente' | 'pronto' | 'vencida'; due: string; days: number; estimated: boolean; source: 'manual' | 'ultima' | 'teorica'; text: string };

/**
 * Estado de la ITV hoy:
 * 1. si el usuario escribió la fecha de la tarjeta o la pegatina, esa manda;
 * 2. si hay registros, se calcula desde la última favorable (o el plazo de la desfavorable/negativa);
 * 3. si no hay nada, se calcula el calendario teórico desde la matriculación, suponiendo que se pasó
 *    a tiempo (se marca como estimada).
 */
export function itvStatus(v: ItvVehicle & Pick<Vehicle, 'itvNextOverride'>, records: Pick<ItvRecord, 'date' | 'result' | 'nextDue'>[], today: string): ItvStatus {
  if (itvExemptForever(v, today)) return { kind: 'exento', text: historicText(v) };
  const sorted = [...records].sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = sorted[0];
  if (last && last.result !== 'favorable') {
    const due = addMonths(last.date, ITV_REINSPECTION_MONTHS);
    const days = daysBetween(today, due);
    return {
      kind: 'reinspeccion',
      due,
      days,
      result: last.result,
      text:
        last.result === 'negativa'
          ? 'ITV negativa: el vehículo no puede circular. Hay que repararlo, llevarlo por otros medios y volver antes del plazo.'
          : 'ITV desfavorable: solo puedes circular para ir al taller y volver a la ITV, antes del plazo.',
    };
  }

  let due: string | null = null;
  let source: 'manual' | 'ultima' | 'teorica' = 'teorica';
  if (v.itvNextOverride) {
    due = v.itvNextOverride;
    source = 'manual';
  } else if (last) {
    due = last.nextDue ?? nextAfterPass(v, last.date, null);
    source = 'ultima';
  } else {
    due = theoreticalDue(v, today);
  }
  if (!due) {
    if (!v.firstRegistration) return { kind: 'sin-datos', text: 'Escribe la fecha de primera matriculación o la de tu última ITV para calcularla.' };
    return { kind: 'exento', text: itvRuleText(v) };
  }
  const days = daysBetween(today, due);
  const kind = days < 0 ? 'vencida' : days <= ITV_EARLY_DAYS ? 'pronto' : 'vigente';
  return { kind, due, days, estimated: source === 'teorica', source, text: itvRuleText(v) };
}

/** Calendario teórico: primera ITV y siguientes a su periodicidad, hasta la primera que no ha pasado */
export function theoreticalDue(v: ItvVehicle, today: string): string | null {
  let due = firstItvDue(v);
  let guard = 0;
  while (due && due < today && guard++ < 200) {
    const next = nextAfterPass(v, due, null);
    if (!next || next <= due) break;
    // Si la siguiente ya ha pasado seguimos; si no, la actual es la última vencida o la próxima
    if (next > today) {
      // La de `due` ya pasó: la próxima es `next`
      return next;
    }
    due = next;
  }
  return due;
}
