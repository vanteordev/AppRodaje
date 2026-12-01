import type { SQLiteDatabase } from 'expo-sqlite';
import { listExpiringFiles } from '@/lib/files';
import { buildOverview, type Overview, type OverviewData } from '@/lib/overview';
import { listAllReadings, listDrivers, listInsurance, listItv, listObligations } from './records';
import { listAllActiveTasks, listVehicles } from './vehicles';

/** Lee todo lo necesario para el resumen */
export async function loadOverviewData(db: SQLiteDatabase): Promise<OverviewData> {
  const [vehicles, tasks, readings, itv, insurance, obligations, drivers, files] = await Promise.all([
    listVehicles(db),
    listAllActiveTasks(db),
    listAllReadings(db),
    listItv(db),
    listInsurance(db),
    listObligations(db),
    listDrivers(db),
    listExpiringFiles(db),
  ]);
  return { vehicles, tasks, readings, itv, insurance, obligations, drivers, files };
}

export async function loadOverview(db: SQLiteDatabase, today: string): Promise<Overview> {
  return buildOverview(await loadOverviewData(db), today);
}
