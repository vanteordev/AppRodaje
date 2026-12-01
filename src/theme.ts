/**
 * Colores, medidas y estilos de toda la app. Mismo estilo que Basket Stats (el que le gusta al
 * usuario), basado en las Human Interface Guidelines de Apple:
 * - Colores Apple en apariencia clara: fondo agrupado gris muy claro con bloques blancos, sin bordes.
 * - Acento azul (#2457C5: 6,2:1 con texto blanco).
 * - Letra y formas Apple: escala oficial de letra, listas tipo Ajustes, botones cápsula.
 *
 * Los estilos se crean con createStyles() (en vez de StyleSheet.create): ajusta solos los tamaños y
 * pesos de letra a la escala de Apple y quita los bordes de las tarjetas.
 */
import { StyleSheet } from 'react-native';

export const COLORS = {
  /** Fondo de la pantalla (systemGroupedBackground) */
  background: '#F2F2F7',
  /** Bloques y tarjetas sobre el fondo */
  surface: '#FFFFFF',
  surfacePressed: '#E5E5EA',
  /** Separadores */
  border: '#C6C6C8',
  /** Relleno suave de botones secundarios, chips… */
  fill: 'rgba(118,118,128,0.12)',
  primary: '#2457C5',
  /** Fondo suave del acento (chips, anillos, barras vacías) */
  primarySoft: '#E6EDFA',
  /** Texto sobre el color principal */
  primaryText: '#FFFFFF',
  text: '#000000',
  /** Texto secundario (más oscuro que el de Apple para llegar a 4,5:1) */
  textMuted: '#6E6E73',
  /** Avisos que no son errores (poco espacio, batería caliente) */
  warning: '#B25E00',
  /** Premium */
  gold: '#A86E00',
  danger: '#E5302F',
  /** Cosas que van bien */
  success: '#248A3D',
};

/** Texto de la barra de estado (hora, batería): oscuro sobre el fondo claro */
export const STATUS_BAR_STYLE = 'dark';

/** Márgenes de 16–20 pt (Apple) */
export const SPACING = { xs: 4, sm: 8, md: 16, lg: 20, xl: 32 };

export const RADIUS = { md: 10, lg: 16, pill: 999 };

/**
 * Escala de letra de Apple (HIG → Typography, tamaño "Large" por defecto): tamaño / interlineado / peso.
 * Para usar en componentes nuevos: `...TYPE.body`.
 */
export const TYPE = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption1: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '400' },
} as const;

/** Tamaños de la escala de Apple (las cifras grandes de marcadores, etc., no se tocan) */
const APPLE_SIZES = [11, 12, 13, 15, 16, 17, 20, 22, 28, 34];
const SNAP_MAX = 30;

/** ¿Es una tarjeta? (fondo de tarjeta con borde fino; los botones llevan borde más grueso) */
function isCard(s: Record<string, unknown>) {
  return s.backgroundColor === COLORS.surface && s.borderColor === COLORS.border && typeof s.borderWidth === 'number' && s.borderWidth > 0 && s.borderWidth <= 1.5;
}

/** Ajusta un estilo a la letra y formas de Apple (ver createStyles) */
export function appleStyle<T extends Record<string, unknown>>(s: T): T {
  const out: Record<string, unknown> = { ...s };
  // Apple: pesos Regular, Medium, Semibold o Bold; nada de Heavy/Black
  if (out.fontWeight === '800' || out.fontWeight === '900') out.fontWeight = '700';
  const size = out.fontSize;
  if (typeof size === 'number' && size <= SNAP_MAX) {
    const snapped = size < 11 ? 11 : APPLE_SIZES.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a));
    out.fontSize = snapped;
    if (typeof out.lineHeight === 'number') out.lineHeight = Math.round((out.lineHeight * snapped) / size);
  }
  // Tarjetas sin borde: los bloques se separan por el color del fondo
  if (isCard(out)) out.borderWidth = 0;
  return out as T;
}

type StylesInput = Parameters<typeof StyleSheet.create>[0];

/** Igual que StyleSheet.create, pero con la letra y las formas de Apple (ver arriba) */
export function createStyles<S extends StylesInput>(styles: S & StylesInput): Readonly<S> {
  const adjusted: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(styles)) adjusted[k] = appleStyle(v as Record<string, unknown>);
  return StyleSheet.create(adjusted as S & StylesInput);
}

/** Opciones de cabecera comunes para las pantallas que muestran barra superior con "atrás" */
export const HEADER_OPTIONS = {
  headerShown: true,
  headerStyle: { backgroundColor: COLORS.background },
  headerTintColor: COLORS.primary,
  headerTitleStyle: { color: COLORS.text, fontWeight: '600' },
  headerShadowVisible: false,
  // Apple: botón "atrás" estándar (flecha), sin texto
  headerBackButtonDisplayMode: 'minimal',
  animation: 'default',
} as const;

/** Ancho máximo del contenido en tablets, para que no quede estirado */
export const MAX_CONTENT_WIDTH = 560;

/**
 * Colores de las gráficas (series distinguibles también con daltonismo; verde y rojo solo para
 * "bien / mal"). El orden es el de las categorías del almacenamiento.
 */
export const CHART_COLORS = {
  /** Categorías de gasto (orden fijo; distinguibles con daltonismo) */
  series: ['#2457C5', '#C2410C', '#0E7C86', '#8E44AD', '#B88A00', '#5C6B7A', '#D6336C', '#2F9E44'],
  line: '#2457C5',
  grid: '#E5E5EA',
};

/** Colores del semáforo de estado */
export const LIGHT_COLORS = { rojo: '#E5302F', ambar: '#C27C0E', verde: '#248A3D', gris: '#8E8E93' } as const;
