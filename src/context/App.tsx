/**
 * Estado común: premium y una "versión" de los datos que sube cada vez que se guarda algo, para que
 * las pantallas abiertas se recarguen. Al cambiar datos también se reprograman los avisos.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { rescheduleAll } from '@/lib/notifications';
import { getPremium, setPremium as savePremium, type Plan } from '@/lib/subscription';

type AppState = {
  premium: Plan | null;
  isPremium: boolean;
  setPremium: (p: Plan | null) => Promise<void>;
  /** Sube cuando cambian los datos */
  dataVersion: number;
  /** Llamar después de guardar o borrar algo */
  changed: () => void;
  openPaywall: (reason?: string) => void;
};

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [premium, setPremiumState] = useState<Plan | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    getPremium(db).then((p) => {
      if (alive) setPremiumState(p);
    });
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [db]);

  const setPremium = useCallback(
    async (p: Plan | null) => {
      await savePremium(db, p);
      setPremiumState(p);
    },
    [db],
  );

  const changed = useCallback(() => {
    setDataVersion((v) => v + 1);
    // Los avisos se reprograman un momento después (varios cambios seguidos cuentan como uno)
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      rescheduleAll(db);
    }, 800);
  }, [db]);

  const value = useMemo<AppState>(
    () => ({
      premium,
      isPremium: premium != null,
      setPremium,
      dataVersion,
      changed,
      openPaywall: (reason?: string) => router.push({ pathname: '/suscripcion', params: reason ? { motivo: reason } : {} }),
    }),
    [premium, setPremium, dataVersion, changed],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de AppProvider');
  return v;
}
