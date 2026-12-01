# Rodaje (vehículos): cómo se prueba

## 1. Pruebas automáticas (en el portátil)

```powershell
npx.cmd jest
```

- **Jest 30 + jest-expo**, **sql.js** (SQLite real compilado a WebAssembly) y **Testing Library 14**.
- Simulacros de lo nativo en `jest.setup.tsx`: BD, router, iconos, avisos (en memoria, `globalThis.__notifications`), archivos (en memoria, `globalThis.__files`), cámara, ubicación y OCR (no disponible, como en Expo Go).
- **En Testing Library 14, `render` y `fireEvent` son asíncronos: siempre `await renderScreen(...)` y `await fireEvent.press(...)`.**

| Archivo | Qué prueba |
|---|---|
| `rules-test.ts` | fechas, formato, ITV (todas las categorías, margen de 30 días, históricos, estado), distintivo, plan base, equipamiento y listas |
| `km-test.ts` | ritmo y estimación de km, lecturas, candidatos del OCR del cuadro, estado de las tareas, consumo |
| `permiso-test.ts` | bastidor, matrícula y lectura del permiso de circulación |
| `weather-test.ts` | respuesta de MET Norway, lluvia pasada y prevista, heladas, calor, aviso tras la lluvia |
| `db-test.ts` | alta con plan y lectura, revisión completa, cambio de combustible, mantenimientos que ponen al día y se deshacen, resumen, repostajes, copia de seguridad |
| `reports-test.ts` | informe anual, CSV, PDF del historial, plan de avisos, textos legales y ayuda |
| `screens-test.tsx` | Inicio vacío, alta a mano, nombre obligatorio, límite gratuito y premium, ficha, papeles, actualizar km |

## 2. Expo Go (casi todo)

```powershell
npx.cmd expo start
```

Funciona todo salvo la lectura de texto de fotos (OCR), que pide escribir los datos.

Recorrido recomendado:
1. Bienvenida, aceptar, añadir un coche a mano con fecha de matriculación y km.
2. Puesta al día: última ITV, seguro con teléfono de asistencia, algunas tareas.
3. Activar avisos (comprobar que llega el de prueba de km cambiando el día).
4. Inicio: "Pide atención", tarjeta del vehículo, llamar a la asistencia.
5. Ficha: tocar tareas, cambiar un intervalo "según mi manual", apuntar un mantenimiento con foto de la factura.
6. Papeles: ITV estimada, apuntar un resultado desfavorable y ver el plazo, distintivo, V16.
7. Km: actualizar, probar un número menor (debe rechazarlo).
8. Repostajes llenos para ver el consumo; informes; CSV.
9. Premium simulado: segundo vehículo (una moto de cadena), tiempo con una provincia, PDF del historial con facturas, listas.
10. Copia de seguridad: crear, borrar todos los datos, restaurar.

## 3. Development build (OCR)

```powershell
npx eas-cli@latest build --profile development --platform android
```

- Probar el permiso de circulación en papel (formatos antiguo y nuevo) y la captura de miDGT, con buena y mala luz.
- Probar el cuentakilómetros de varios coches y motos (digital y analógico).
- Apuntar en BITACORA.md los fallos de lectura para ajustar `src/lib/rules/permiso.ts` y `odometer.ts`.
