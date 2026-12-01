# Rodaje (vehículos): documento de proyecto

> **Documento vivo.** Recoge todas las decisiones vigentes y manda sobre la especificación inicial (`../CLAUDE.md`). Antes de hacer nada, lee también [BITACORA.md](BITACORA.md) y [PRUEBAS.md](PRUEBAS.md), y las reglas comunes de `../../_comun/`.
> Última actualización: 2026-12-01 (sesión 1).
> El usuario delegó en Claude el alcance del MVP ("deja volar tu imaginación, lo más completo posible y que se diferencie"). Las suposiciones están en el §11; el tiempo, la monetización y el repositorio ya están confirmados.

---

## 1. Qué es la app

App para llevar el mantenimiento de **todos tus vehículos** (coches, motos, ciclomotores, furgonetas, autocaravanas y quads) en España: plan de mantenimiento automático, km, ITV y papeles según la normativa, gastos, repostajes, documentos y avisos. **Todo en el móvil**, sin cuentas.

- Nombre comercial **provisional: "Rodaje"** (carpeta `vehiculos`). Acento azul `#2457C5`. Identificadores `com.vanteordev.rodaje`, esquema `rodaje`.
- Diferencias frente a la competencia (Drivvo, Fuelio, Simply Auto…): normativa española integrada (ITV del RD 920/2017, V16, distintivo, carné), alta con foto del permiso (OCR en el móvil), plan con el porqué y la fuente de cada tarea, pensada también para motos (cadena, variador, invernaje), consejos según el tiempo, historial en PDF para vender, privacidad total.

## 2. Pantallas (orden en que las ve el usuario)

1. **Carga** (`app/index.tsx`): coche que avanza; reprograma los avisos y, si está activado, actualiza el tiempo.
2. **Bienvenida** (`bienvenida.tsx`): 3 diapositivas; `?repaso=1` desde Ajustes.
3. **¿Cómo quieres empezar?** (`empezar.tsx`): aceptar condiciones y privacidad; primer vehículo o restaurar copia.
4. **Alta del vehículo** (`vehiculo/editar.tsx`, `?primero=1`): foto del permiso (OCR) o a mano; tipo, nombre, datos del permiso, mecánica (correa/cadena, cambio; en motos transmisión, variador, 2T), uso exigente, uso especial, histórico, categoría ITV, km actuales, última revisión completa, compra, neumáticos, notas. Solo son obligatorios tipo y nombre. Con `?id=` edita.
5. **Puesta al día** (`puesta-al-dia.tsx`): última ITV y fecha de la pegatina, seguro (compañía, vencimiento, teléfono de asistencia) y la última vez de cada tarea.
6. **Avisos** (`permisos.tsx`): explicación, día del recordatorio de km y permiso.
7. **Pestañas** (nativas):
   - **Inicio:** atajos (km, mantenimiento, repostaje, gasto), consejos del tiempo, "Pide atención" (vencido, pronto y próximos 30 días), tarjetas de los vehículos con semáforo, asistencia en carretera en un toque, recordatorio de copia, invitación al tiempo si hay motos.
   - **Garaje:** vehículos con semáforo y lo más urgente; archivados; añadir (límite gratis).
   - **Historial:** mantenimientos, repostajes, gastos e ITV por meses con total, filtros por vehículo y tipo.
   - **Informes:** gasto del año y km (gratis); por categoría, por meses, €/km y consumo (premium); CSV siempre.
   - **Ajustes:** premium, conductores y carnés, talleres, listas, avisos, tiempo, copia de seguridad, privacidad, ayuda, contactar, valorar, bienvenida, condiciones.
8. **Ficha del vehículo** (`vehiculo/[id].tsx`): foto (tocar para cambiar), matrícula, semáforo, distintivo, km reales y estimados, km/día, consumo, atajos, papeles (ITV, seguro, documentos), plan con estado de cada tarea, tarea propia, últimos registros, datos, PDF del historial (premium), archivar y borrar (escribiendo el nombre).
9. **Tarea** (`tarea/[id].tsx`): estado y plazo, "Apuntar que se ha hecho", aviso destacado (distribución), por qué y fuente, intervalo editable ("Según mi manual" / "Volver al plan base"), última vez, historial, activar/desactivar, borrar si es propia. `tarea-nueva.tsx` para propias.
10. **Papeles** (`papeles/[id].tsx`): ITV (estado, norma que aplica, margen de 30 días, apuntar resultado, fecha de la pegatina, historial), distintivo (estimado y corregible, enlace DGT), seguro, impuesto y otras fechas, equipamiento obligatorio marcable (V16…), consultas oficiales (sede DGT, llamadas a revisión, BOE).
11. Formularios: `mantenimiento.tsx`, `repostaje.tsx`, `gasto.tsx`, `itv.tsx`, `seguro.tsx` (con "Lo he renovado"), `fecha.tsx` (con "Hecho: pasar a la próxima"), `km.tsx` (todos los vehículos a la vez, con foto del cuadro), `documentos/[id].tsx` (con caducidad).
12. Resto: `conductores`, `talleres` (llamar y WhatsApp), `avisos`, `tiempo`, `listas` y `lista/[clave]`, `copia-seguridad`, `suscripcion` (modal), `privacidad`, `ayuda`, `textos/[doc]`.

## 3. Reglas y cálculos (todo en `src/lib/rules/`, con fuente y fecha, y con pruebas)

- **ITV** (`itv.ts`): RD 920/2017 art. 6 (consolidado del BOE revisado el 2026-12-01). Categorías M1, N1, L, L1e; regímenes de autoescuela, taxi, ambulancia y escolar; históricos; margen de 30 días (art. 6.5); desfavorable o negativa, 2 meses (art. 11). Manda: fecha escrita por el usuario > último registro > calendario teórico desde la matriculación (marcado como estimado). Si se pasa voluntariamente durante la exención, cuenta la periodicidad del primer tramo.
- **Distintivo** (`label.ts`): estimación por combustible y fecha (0, ECO, C, B, sin); el usuario lo corrige; enlace a la consulta de la DGT.
- **Plan** (`plan.ts`): tareas por coche (combustión, híbrido, eléctrico; correa o cadena; automático) y moto (cadena, correa, cardán, variador, 2T, ciclomotor). Uso exigente: km de aceite y filtros a la mitad. Cada tarea con porqué y fuente.
- **Estado** (`status.ts`): vence por km (con la estimación de hoy) o por tiempo, lo que antes llegue; "pronto" a 30 días o al 10 % del intervalo (mínimo 100 km); fecha prevista por ritmo de km. Sin datos, se toma la compra o la primera lectura como punto de partida.
- **Km** (`odometer.ts`): ritmo con las lecturas de los últimos 180 días (mínimo 7 días entre ellas), estimación hasta 120 días; lecturas que bajan se rechazan; aviso si más de 1.500 km/día; candidatos del OCR del cuadro.
- **Consumo** (`fuel.ts`): método del depósito lleno.
- **Permiso** (`permiso.ts`, `vin.ts`): códigos de la Directiva 1999/37/CE; nunca se guarda el titular.
- **Tiempo** (`weather.ts`): lluvia de las últimas 24 h según la previsión (≥0,5 mm) solo si hay motos de cadena; heladas (≤0 °C) y calor (≥35 °C) en 48 h; capitales de provincia.
- **Legal** (`legal.ts`): equipamiento (V16 desde el 1-1-2026), vigencia del carné (RD 818/2009), enlaces oficiales.

## 4. Avisos (locales, `lib/reminders.ts` + `lib/notifications.ts`)

- Cada elemento de la agenda: aviso previo (14 días tareas, 15 impuesto, 30 ITV, seguro y documentos, 90 carné) y el día. Como mucho 50 pendientes (límite de iOS: 64). Se reprograman al abrir la app y al guardar algo (`useApp().changed()`).
- Km: 4 avisos futuros el día elegido cada 7, 14 o 30 días; si ya se actualizaron, se salta el periodo.
- Tiempo: aviso una hora después de que acabe la lluvia prevista (entre 9:00 y 22:00), solo con motos de cadena.

## 5. Tiempo (excepción a "todo local", **confirmada por el usuario el 2026-12-01**)

MET Norway Locationforecast 2.0 (gratis también para uso comercial, CC BY 4.0). Opcional, premium y desactivado por defecto. Ubicación aproximada (provincia o 2 decimales), solo con la app abierta, como mucho cada 3 h o lo que diga `Expires`, `If-Modified-Since`, User-Agent con el nombre de la app y contacto. Si el tráfico creciera mucho, MET pide un proxy con caché.

## 6. Monetización (confirmada por el usuario el 2026-12-01; los precios finales se deciden al final)

- **Gratis:** 1 vehículo con todo lo esencial, OCR, copia de seguridad, lista "viaje largo", gasto anual y CSV.
- **Premium:** vehículos sin límite, informes completos, PDF del historial, tiempo, todas las listas.
- Sin anuncios. Precios orientativos: 2,49 €/mes, 14,99 €/año (7 días gratis), 29,99 € para siempre. Compras **simuladas** (`lib/subscription.ts`).

## 7. Privacidad y legal

- Todo en el dispositivo salvo el tiempo (si se activa). Textos en `lib/legal/documents.ts` (adaptados de Basket Stats y Aligera), **faltan los datos del titular** (`lib/legal/owner.ts`).
- Avisos de "orientativo" en ITV, distintivo, plan y condiciones.

## 8. Tecnología

| Pieza | Elección |
|---|---|
| Base | Expo SDK 58, React Native 0.88, TypeScript, Expo Router (`src/app/`, `@/`, `typedRoutes`), pestañas nativas |
| BD | SQLite `rodaje.db`, versión 1: `settings`, `vehicles`, `odometer`, `tasks`, `workshops`, `services`, `service_tasks`, `expenses`, `fuel`, `itv`, `insurance`, `obligations`, `drivers`, `files`, `weather` |
| OCR | `expo-text-extractor` 2.0 (Vision / ML Kit en el móvil). Módulo nativo: solo en development build; se carga con `require` dentro de un `try` (`lib/ocr.ts`) |
| Archivos | `expo-image-picker`, `expo-image-manipulator` (1600 px, JPEG 70 %), `expo-document-picker`, `expo-file-system` (rutas relativas `files/<uuid>`) |
| Avisos | `expo-notifications` (solo locales) |
| Ubicación | `expo-location` (solo primer plano, precisión mínima; ubicación precisa y en segundo plano bloqueadas en Android) |
| PDF / compartir | `expo-print`, `expo-sharing` |
| Pruebas | Jest 30 + jest-expo, sql.js, Testing Library 14 (ver [PRUEBAS.md](PRUEBAS.md)) |
| Control de versiones | Git + repositorio **privado** https://github.com/vanteordev/AppRodaje (rama `main`), autoría noreply |

## 9. Estructura del código

```
vehiculos/
├─ src/
│  ├─ app/                 ← pantallas (§2)
│  ├─ components/          ← kit (PrimaryButton, SmallButton, form, Notice, EmptyState, Screen, TabScreen, SettingsList, StatTile, Card, ConfirmDeleteModal) + vehicle, inputs, Charts, FileStrip, VehiclePicker
│  ├─ context/App.tsx      ← premium y versión de los datos (recarga y reprograma avisos)
│  ├─ db/                  ← database (migraciones), settings, vehicles, records, overview
│  ├─ hooks/useData.ts     ← carga con recarga al volver y al cambiar datos
│  ├─ lib/
│  │  ├─ rules/            ← normativa y cálculos puros (itv, label, plan, status, odometer, fuel, permiso, vin, weather, legal, checklists)
│  │  ├─ overview, reminders, reports (puros) · notifications, weatherService, ocr, files, system, support
│  │  └─ backup/, pdf/, legal/, help/, dates, format, id, subscription, types, text
│  └─ theme.ts             ← estilo común con acento #2457C5
├─ __tests__/              ← 69 pruebas
└─ test-utils/             ← sql.js, pantallas, datos de ejemplo
```

## 10. Pendiente

- Probar en móviles reales: Expo Go para casi todo; **development build** (EAS) para el OCR.
- Ajustar la lectura del permiso con fotos reales de permisos (formato antiguo y nuevo) y de miDGT.
- Suscripción real, datos del titular, web con los textos legales, icono y nombre definitivos.
- v2: GPS de trayectos, OBD-II, planes por modelo, OCR de facturas, widgets, guía de testigos y de accidente.

## 11. Suposiciones de Claude (revisar con el usuario)

Confirmado el 2026-12-01: tiempo con MET Norway (§5), monetización (§6) y repositorio `AppRodaje`. Nombre y color: se revisan más adelante.

1. Nombre **Rodaje**, color azul `#2457C5` (provisionales; el usuario los revisará más tarde).
2. Precios orientativos del §6.
3. (Confirmado) Tiempo con MET Norway.
4. Intervalos del plan base (CLAUDE.md §6.3) como orientativos; el usuario los ajusta a su manual.
5. Avisos a las 10:00, recordatorio de km los domingos (elegible).
6. La lectura del permiso no guarda al titular.
7. Bloqueo con PIN: no en el MVP (los datos son poco sensibles). Se puede añadir del kit si el usuario lo quiere.
8. Equipamiento obligatorio y vigencia del carné con la normativa revisada el 2026-12-01.
