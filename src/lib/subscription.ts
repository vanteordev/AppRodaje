/**
 * Premium SIMULADO (como en Basket Stats y Aligera) hasta hacer la suscripción real con StoreKit /
 * Play Billing una vez para todos los proyectos (../_comun/KIT-BASE.md). Se guarda en ajustes; desde
 * Ajustes, Premium se puede activar y desactivar para probar las dos versiones.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, KEYS, setSetting } from '@/db/settings';

export type Plan = 'mensual' | 'anual' | 'vitalicio';

/** Vehículos en la versión gratuita */
export const FREE_VEHICLES = 1;

export async function getPremium(db: SQLiteDatabase): Promise<Plan | null> {
  const v = await getSetting(db, KEYS.premium);
  return v === 'mensual' || v === 'anual' || v === 'vitalicio' ? v : null;
}

export const setPremium = (db: SQLiteDatabase, plan: Plan | null) => setSetting(db, KEYS.premium, plan);

/** Precios orientativos (CLAUDE.md §9). Los definitivos se deciden al final. */
export const PLANS: { id: Plan; title: string; price: string; detail: string; trial?: string }[] = [
  { id: 'anual', title: 'Anual', price: '14,99 € al año', detail: 'Equivale a 1,25 € al mes', trial: '7 días gratis, después 14,99 € al año' },
  { id: 'mensual', title: 'Mensual', price: '2,49 € al mes', detail: 'Cancela cuando quieras' },
  { id: 'vitalicio', title: 'Para siempre', price: '29,99 € una vez', detail: 'Un solo pago, sin suscripción' },
];

export const PREMIUM_FEATURES: { icon: string; title: string; text: string }[] = [
  { icon: 'car-sport-outline', title: 'Todos tus vehículos', text: 'Coches, motos y furgonetas sin límite, cada uno con su plan.' },
  { icon: 'document-text-outline', title: 'Historial en PDF para vender', text: 'Mantenimientos, ITV y facturas en un documento que da confianza al comprador.' },
  { icon: 'stats-chart-outline', title: 'Informes y estadísticas', text: 'Cuánto te cuesta cada vehículo, coste por km y consumo.' },
  { icon: 'rainy-outline', title: 'Consejos según el tiempo', text: 'Engrasa la cadena después de la lluvia, heladas y calor.' },
  { icon: 'checkbox-outline', title: 'Todas las listas de comprobación', text: 'Viaje largo, invierno, verano, invernaje de la moto y más.' },
];
