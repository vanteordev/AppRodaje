# Rodaje (vehículos): bitácora

Registro cronológico de lo hecho. Lo más reciente, abajo.

---

## Sesión 1 (2026-12-01): idea, carpeta común, especificación y MVP completo

### 1. Conversación con el usuario
- Pidió una app para registrar todos sus vehículos (coches y motos) y su mantenimiento, con avisos y recomendaciones por marca, modelo, antigüedad y km; lo obligatorio según la DGT y fuentes oficiales, y lo recomendado según las fuentes más fiables del motor. Km lo más automáticos y exactos posible (mínimo, a mano con recordatorio semanal). OCR del permiso de circulación con las mismas limitaciones que las otras apps. Si se puede, el tiempo para recordar engrasar la cadena tras la lluvia. Delegó el alcance ("lo más completo posible, que se diferencie").
- Pidió además **centralizar lo común** de todas las apps en una carpeta.

### 2. Carpeta común
- Creados `../_comun/` (README, REGLAS, ESTILO, KIT-BASE, LEGAL-Y-PUBLICACION, IDEAS, PLANTILLA-ESPECIFICACION) y `../CLAUDE.md` (se carga solo en cualquier conversación dentro de `Apps/` y apunta a `_comun/`).
- Memoria de Claude actualizada (carpeta común, esta app y el estado real de Aligera).

### 3. Investigación (fuentes oficiales, 2026-12-01)
- **ITV:** texto consolidado del RD 920/2017 en el BOE (art. 6 periodicidades, 6.2 históricos, 6.5 margen de 30 días, 9 y 11 resultados y plazos).
- **V16 conectada:** obligatoria desde el 1-1-2026 (nota de prensa de la DGT del 25-11-2025).
- **Distintivo ambiental:** criterios de la DGT (fechas orientativas por norma Euro).
- **Neumáticos:** 1,6 mm en M1, N1, O1 y O2 (anexo VII del RGV); en motos, ranuras principales visibles (las fuentes discrepan: verificar en el BOE).
- **Permiso de circulación:** códigos de la Directiva 1999/37/CE.
- **Tiempo:** MET Norway (gratis también comercial, CC BY 4.0, condiciones de uso revisadas el 5-11-2026: User-Agent, Expires, If-Modified-Since, 4 decimales, nada con la app cerrada, proxy si hay mucho tráfico). AEMET (clave expuesta, sin límites claros), Open-Meteo (no comercial) y WeatherKit (Android necesita servidor) descartados.
- **OCR:** `expo-text-extractor` 2.0.0 (Vision en iOS, ML Kit en Android, en el dispositivo).

### 4. Especificación
- `../CLAUDE.md` de la app con limitaciones (§2), diferenciación, alcance, normativa (§6), modelo de datos, pantallas, monetización y plan de arranque.

### 5. Proyecto y código
- Proyecto creado copiando la base de Aligera (configuración, componentes, tema, pruebas) y Basket Stats (ConfirmDeleteModal, patrón de copia de seguridad). `npm install` + `npx expo install expo-image-picker expo-document-picker expo-crypto expo-location` + `expo-text-extractor@2.0.0`.
- Lógica pura primero (`src/lib/rules/`, `overview`, `reminders`, `reports`), después BD (`src/db/`), servicios (avisos, tiempo, OCR, archivos, copia, PDF) y las 30 pantallas de PROYECTO.md §2.
- Textos legales y ayuda reescritos para esta app (sin anuncios, con MET Norway, OCR y avisos de "orientativo").

### 6. Verificación
- `npx.cmd tsc --noEmit`: sin errores.
- `npx.cmd expo lint`: sin problemas (se corrigieron: setState en efectos de `tarea/[id]` y `tiempo`, `Date.now()` en el render, lista de dependencias no literal en `useData`, importación de `AndroidImportance`).
- `npx.cmd jest`: **69 pruebas en verde** (7 archivos). Errores encontrados y corregidos con las pruebas:
  - el OCR tomaba "C.1 GARCIA LOPEZ…" como bastidor porque la etiqueta "E" casaba con "ESPAÑA": ahora la etiqueta tiene que ir seguida de un separador y el VIN debe acabar en 4 cifras;
  - pasar la ITV voluntariamente durante la exención no daba fecha siguiente;
  - en Testing Library 14 `fireEvent` es asíncrono: hay que esperarlo (apuntado en `_comun/KIT-BASE.md`).
- `npx.cmd expo-doctor`: 20/20.
- `npx.cmd expo export --platform android --platform ios`: correcto.

### Siguiente paso
1. Repasar con el usuario las suposiciones de PROYECTO.md §11 (sobre todo el tiempo con MET Norway y la monetización).
2. Probarla en Expo Go en su móvil (todo salvo el OCR) y anotar lo que quiera cambiar.
3. Confirmar el nombre del repositorio y subirlo a GitHub (privado).
4. Development build para probar el OCR del permiso y del cuentakilómetros con fotos reales.

## Sesión 1 (continuación, 2026-12-01): decisiones del usuario y repositorio

- **Confirmado por el usuario:**
  - el tiempo con MET Norway como excepción a "todo local" ("esos datos se pueden enviar sin problema");
  - la monetización propuesta (1 vehículo gratis, premium sin anuncios);
  - el repositorio se llama **AppRodaje**.
- **Pendiente:** el nombre comercial y el color se revisarán más adelante (de momento, Rodaje y azul `#2457C5`).
- Actualizados `docs/PROYECTO.md` (§5, §6, §8, §10 y §11) y `../_comun/REGLAS.md` (excepción confirmada).
- `gh repo create AppRodaje --private --source . --push`.

### Siguiente paso
1. Probarla en Expo Go en el móvil (docs/PRUEBAS.md §2) y anotar los cambios que quiera el usuario.
2. Development build para probar el OCR del permiso y del cuentakilómetros con fotos reales.

## Sesión 2 (2026-12-01): primera prueba en Expo Go (iPhone)

- **Error al abrir "Nuevo vehículo":** `Cannot find native module 'ExpoTextExtractor'`. El índice de `expo-text-extractor` llama a `requireNativeModule` al cargarse; aunque `lib/ocr.ts` lo capturaba con `try`, Metro lo mostraba como error en pantalla.
- **Solución:** `lib/ocr.ts` ya no importa el paquete; usa `requireOptionalNativeModule('ExpoTextExtractor')` de `expo` (devuelve null en Expo Go) y llama al módulo nativo con la ruta sin `file://`, como hace el paquete. En Expo Go se muestra el texto de "escribe los datos".
- Los avisos de `expo-notifications` en Expo Go son normales: los avisos remotos (push) no existen en Expo Go, pero la app solo usa avisos locales, que en iPhone funcionan. Desaparecen con la development build.
- Verificación: tsc y lint sin errores; 69 pruebas en verde.
- Siguiente paso: que el usuario siga el recorrido de PRUEBAS.md §2.
