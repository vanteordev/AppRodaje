import { useCallback, useEffect, useRef, useState } from 'react';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useApp } from '@/context/App';

/**
 * Carga datos de la BD y los vuelve a cargar al volver a la pantalla y cuando cambian los datos
 * (useApp().changed()). Devuelve null mientras carga.
 */
export function useData<T>(load: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []): { data: T | null; reload: () => void } {
  const db = useSQLiteContext();
  const { dataVersion } = useApp();
  const [data, setData] = useState<T | null>(null);
  const alive = useRef(true);
  // Las dependencias llegan como lista; se comparan por su valor
  const key = JSON.stringify(deps);

  const reload = useCallback(
    () => {
      load(db)
        .then((d) => {
          if (alive.current) setData(d);
        })
        .catch(() => {});
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, key],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    reload();
  }, [reload, dataVersion]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, reload };
}
