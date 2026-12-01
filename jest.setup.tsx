/**
 * Configuración común de las pruebas (Jest). Sustituye los módulos NATIVOS (que solo existen en el
 * móvil) por versiones de prueba, para dibujar las pantallas reales en el portátil:
 * - expo-sqlite: la BD de prueba (sql.js) que fija cada test con setTestDb()
 * - expo-router: navegación simulada (se comprueba a dónde se intenta ir)
 * - avisos, archivos, cámara, ubicación, OCR: versiones en memoria
 * Las pruebas de lógica pura no usan nada de esto.
 */
import type { ReactNode } from 'react';

type G = {
  __testDb?: unknown;
  __testParams?: Record<string, string>;
  __files?: Map<string, string>;
  __notifications?: { identifier: string }[];
  __uuid?: number;
};

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => (globalThis as unknown as { __testDb: unknown }).__testDb,
  SQLiteProvider: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => {
    const g = globalThis as unknown as G;
    g.__uuid = (g.__uuid ?? 0) + 1;
    return `00000000-0000-4000-8000-${String(g.__uuid).padStart(12, '0')}`;
  },
}));

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
    useLocalSearchParams: () => (globalThis as unknown as G).__testParams ?? {},
    useNavigation: () => ({ setOptions: jest.fn() }),
    useFocusEffect: (cb: () => void | (() => void)) => React.useEffect(cb, [cb]),
    Stack: Object.assign(({ children }: { children?: ReactNode }) => children ?? null, { Screen: () => null }),
    Link: ({ children }: { children: ReactNode }) => children,
  };
});

jest.mock('expo-router/native-tabs', () => {
  const Trigger = Object.assign(() => null, { Label: () => null, Icon: () => null });
  return { NativeTabs: Object.assign(({ children }: { children: ReactNode }) => children, { Trigger }) };
});

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('@expo/vector-icons/Ionicons', () => {
  const { Text } = require('react-native');
  return ({ name }: { name: string }) => <Text>{`[${name}]`}</Text>;
});
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => {
  const { Text } = require('react-native');
  return ({ name }: { name: string }) => <Text>{`[${name}]`}</Text>;
});

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: (props: object) => <View testID="image" {...props} /> };
});

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0' } } }));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', WEEKLY: 'weekly' },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => (globalThis as unknown as G).__notifications ?? []),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    const g = globalThis as unknown as G;
    g.__notifications = (g.__notifications ?? []).filter((n) => n.identifier !== id);
  }),
  scheduleNotificationAsync: jest.fn(async (n: { identifier: string }) => {
    const g = globalThis as unknown as G;
    g.__notifications = [...(g.__notifications ?? []), n];
  }),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: () => {} })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn(async () => ({ canceled: true })) }));
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(async () => ({ uri: 'file:///cache/historial.pdf', numberOfPages: 1 })) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-location', () => ({
  Accuracy: { Lowest: 1 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 42.0123, longitude: -4.5321 } })),
}));
// Sin módulo nativo de OCR (como en Expo Go)
jest.mock('expo-text-extractor', () => {
  throw new Error('Módulo nativo no disponible');
});

// Sistema de archivos en memoria (globalThis.__files)
jest.mock('expo-file-system', () => {
  const gg = globalThis as unknown as G;
  const files = () => (gg.__files ??= new Map());
  const join = (parts: unknown[]) =>
    parts
      .map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri))
      .map((p, i) => (i === 0 ? p.replace(/\/+$/, '') : p.replace(/^\/+|\/+$/g, '')))
      .join('/');
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return files().has(this.uri);
    }
    async text() {
      return files().get(this.uri) ?? '';
    }
    async base64() {
      return files().get(this.uri) ?? '';
    }
    async write(content: string) {
      files().set(this.uri, content);
    }
    async copy(target: File) {
      files().set(target.uri, files().get(this.uri) ?? '');
    }
    create() {
      files().set(this.uri, files().get(this.uri) ?? '');
    }
    delete() {
      files().delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return true;
    }
    create() {}
    delete() {
      for (const k of [...files().keys()]) if (k.startsWith(this.uri)) files().delete(k);
    }
  }
  return { File, Directory, Paths: { document: new Directory('file:///docs'), cache: new Directory('file:///cache') } };
});
