/**
 * Utilidades para las pruebas de PANTALLAS: dibujan la pantalla real con la BD real (sql.js) y el
 * estado común de la app. Los simulacros de lo nativo están en jest.setup.tsx.
 */
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AppProvider } from '@/context/App';
import type { TestDb } from './sqlite';

type Globals = { __testDb?: TestDb; __testParams?: Record<string, string>; __files?: Map<string, string>; __notifications?: unknown[] };
export const g = globalThis as unknown as Globals;

export const setTestDb = (db: TestDb) => {
  g.__testDb = db;
};
export const setTestParams = (params: Record<string, string>) => {
  g.__testParams = params;
};

export function resetNativeMocks() {
  g.__files = new Map();
  g.__notifications = [];
  g.__testParams = {};
}

export function renderScreen(ui: ReactElement) {
  return render(<AppProvider>{ui}</AppProvider>);
}
