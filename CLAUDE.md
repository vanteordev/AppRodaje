# Rodaje (mantenimiento de vehículos) — especificación inicial e instrucciones para Claude

> **Estado (2026-12-01):** **MVP completo programado y probado en el portátil** (69 pruebas, tsc, lint, expo-doctor y empaquetado iOS/Android en verde). Falta probarlo en móviles y el OCR en una development build. **Antes de nada lee [docs/PROYECTO.md](docs/PROYECTO.md) (decisiones vigentes, mandan sobre este archivo), [docs/BITACORA.md](docs/BITACORA.md) (qué se ha hecho y siguiente paso) y [docs/PRUEBAS.md](docs/PRUEBAS.md).** Este archivo queda como especificación inicial.
> **Nombre provisional:** "Rodaje" (carpeta y repo: "vehiculos"). Acento azul `#2457C5` (provisional).
> El usuario delegó en Claude el alcance del MVP ("deja volar tu imaginación, lo más completo posible y que se diferencie de la competencia"). Lo marcado **[A DECIDIR]** son suposiciones de Claude pendientes de revisar con él.

## Reglas técnicas de Expo
@AGENTS.md

---

## 0. Cómo empezar en una conversación nueva

1. Lee `../_comun/` (reglas, estilo, kit base, legal y publicación).
2. Lee este archivo entero, sobre todo el **§2 (limitaciones)**.
3. Si existen, lee `docs/PROYECTO.md`, `docs/BITACORA.md` y `docs/PRUEBAS.md`.

---

## 1. Idea del usuario (resumen de la conversación del 2026-12-01)

- Registrar **todos tus vehículos** (coches y motos) y su **mantenimiento**.
- Que lo **recuerde con notificaciones y recomendaciones** según marca, modelo, antigüedad y kilómetros.
- Lo obligatorio (ITV y demás) según la **DGT y las fuentes oficiales**. Las recomendaciones (engrasar y tensar la cadena, neumáticos, líquido de frenos, aceite…) según las **fuentes más fiables del mundo del motor**.
- Kilómetros **lo más automáticos y exactos posible**; como mínimo, introducidos a mano con un recordatorio periódico (por ejemplo, semanal).
- **OCR del permiso de circulación** para dar de alta el vehículo, con las mismas limitaciones que el resto de apps (todo local).
- Si se puede, **el tiempo en directo** para avisar, por ejemplo, de engrasar la cadena de la moto cuando ha llovido.
- Público: cualquiera que quiera llevar el mantenimiento, desde quien tiene **varios vehículos** y se lía, hasta quien tiene **una sola moto** y quiere despreocuparse.

---

## 2. Limitaciones (explicárselas al usuario)

### 2.1 Planes de mantenimiento por marca y modelo
- **No existe una base de datos oficial y gratuita** con el plan de mantenimiento de cada modelo. Las que hay (HaynesPro, Autodata, TecDoc) son de pago para talleres y prohibidas por la regla de todo local.
- **Solución honesta:**
  - un **plan base** por tipo de vehículo, combustible, transmisión y uso, con intervalos orientativos de fuentes fiables (§6.3), que la app explica y cita;
  - ajustado por **antigüedad** y **uso severo** (ciudad, trayectos cortos, remolque, polvo), como hacen los propios fabricantes en sus manuales;
  - cada intervalo se puede **cambiar por el del manual** del vehículo con un toque ("Según mi manual"), y la app lo dice claramente: "Los intervalos de tu manual mandan";
  - v2: planes concretos de los **modelos más vendidos en España**, sacados de los manuales públicos de los fabricantes (los intervalos son datos, no textos protegidos). [A DECIDIR]

### 2.2 Kilómetros automáticos
| Opción | Exactitud | Viable en v1 |
|---|---|---|
| A mano con **recordatorio semanal** | Exacta | Sí |
| **Foto del cuentakilómetros con OCR** en el dispositivo | Exacta (el usuario confirma) | Sí, con development build |
| **Estimación** con el ritmo de uso (km/día de los últimos registros) | Aproximada, siempre marcada como "estimado" | Sí |
| Cada repostaje o mantenimiento apunta los km | Exacta | Sí |
| GPS en segundo plano | ±1–3 %; gasta batería; permiso de ubicación "siempre" que Apple y Google revisan con lupa | v2 como mucho |
| Bluetooth del coche / OBD-II (ELM327) | El cuentakilómetros por OBD (PID A6) solo lo dan algunos coches recientes; las motos casi nunca | v2 a estudiar |
| Leerlo de la app del fabricante o del coche conectado | Necesitaría servidores y acuerdos | No |

### 2.3 OCR del permiso de circulación
- **Sí es posible y cumple la regla de todo local:** Apple Vision (iOS) y Google ML Kit (Android) reconocen el texto **en el propio móvil**. Librería prevista: `expo-text-extractor` (comprobar compatibilidad con el SDK 58 al instalarla). **Necesita development build**; en Expo Go se rellena a mano.
- El permiso sigue los códigos armonizados de la **Directiva 1999/37/CE**: A (matrícula), B (fecha de primera matriculación), C.1 (titular), D.1 (marca), D.2 (tipo, variante, versión), D.3 (denominación comercial), E (bastidor), F.1 (masa máxima), J (categoría), P.1 (cilindrada), P.2 (potencia en kW), P.3 (combustible), S.1 (plazas).
- La app propone los datos leídos y **el usuario los revisa** antes de guardar. La foto del permiso se puede guardar en Documentos (opcional). **No se guarda el titular** salvo que el usuario lo quiera (minimización).
- También sirve una **captura de la app miDGT** (permiso digital).

### 2.4 El tiempo
- No hay ninguna fuente meteorológica que funcione **sin conexión**. Opciones revisadas (2026-12-01):
  - **MET Norway** (api.met.no, instituto meteorológico noruego, la fuente de Yr): **gratuita también para apps de pago** (CC BY 4.0 / NLOD), sin clave, cobertura mundial. Condiciones: User-Agent identificativo con contacto, máximo 20 peticiones/s en total, respetar `Expires` e `If-Modified-Since`, coordenadas con 4 decimales como mucho, **no pedir datos con la app cerrada** y, si el tráfico crece mucho, poner un proxy con caché. Fuera de Escandinavia se actualiza cada 6 h. Solo da **previsión**, no lluvia observada.
  - **AEMET OpenData**: oficial y gratuita, pero exige una clave que quedaría expuesta en la app y no publica límites claros para apps.
  - **Open-Meteo**: gratis solo para uso no comercial.
  - **Apple WeatherKit**: incluido en la cuenta de Apple, pero en Android exige firmar con una clave privada desde un servidor.
- **Propuesta:** MET Norway, **opcional y desactivado por defecto** [A DECIDIR, es una excepción a la regla de todo local]:
  - la ubicación es **aproximada** (capital de provincia elegida de una lista, o la ubicación del móvil redondeada a 2 decimales, unos 1 km, pedida una sola vez);
  - se consulta **solo con la app abierta**, como mucho cada 3 h;
  - la app guarda la previsión por horas y, con ella, sabe si **ha llovido según la previsión** en las horas ya pasadas;
  - deja programados avisos locales a partir de la previsión ("Mañana se espera lluvia…", "Hoy ha llovido en tu zona: si has sacado la moto, engrasa la cadena cuando esté seca");
  - en la privacidad se dice qué sale (ubicación aproximada e IP, a MET Norway) y se cita la fuente ("Datos de MET Norway").

### 2.5 Avisos
- Son **notificaciones locales** programadas en el móvil. iOS permite **64 pendientes** por app: se programan las más próximas y se reprograman al abrir la app.
- Las tareas en segundo plano en iOS no están garantizadas. Todo lo importante se recalcula al abrir la app.

---

## 3. Qué es la app

**Para quién:** particulares en España con uno o varios vehículos: coches, motos, ciclomotores, furgonetas, autocaravanas y quads. Desde la familia con tres coches y una moto hasta quien tiene una sola scooter.

**Problemas que resuelve:**
1. **Olvidar fechas** que cuestan multas o averías: ITV, seguro, impuesto de circulación, carné de conducir, cambio de aceite, correa de distribución, líquido de frenos.
2. **No saber qué toca** ni cada cuánto, sobre todo con varios vehículos de tipos distintos.
3. **Papeles dispersos**: permiso, ficha técnica, póliza, facturas del taller, informes de la ITV.
4. **No saber cuánto cuesta** cada vehículo (mantenimiento, combustible, seguro…).
5. Al **vender**, no poder demostrar el mantenimiento.

**Propuesta de valor:** "Tus coches y motos al día: ITV, seguro y mantenimiento con avisos, sin cuentas y sin subir tus datos a ningún servidor".

**Competencia** (revisar a fondo antes de publicar): Drivvo, Fuelio, Simply Auto, aCar, CarFax Car Care y similares. Casi todas se centran en el **combustible** y los gastos, piden cuenta y sincronizan en la nube, y **no conocen la normativa española**.

**Diferenciación:**
- **Normativa española integrada**: calendario de la ITV calculado según el **RD 920/2017** (categoría, antigüedad, usos especiales, históricos, margen de 30 días, plazos tras una ITV desfavorable o negativa), baliza **V16 conectada**, **distintivo ambiental**, **carné de conducir**, seguro e impuesto.
- **Alta en segundos** con la foto del permiso de circulación (OCR en el móvil).
- **Plan de mantenimiento automático** por tipo de vehículo y uso, con cada recomendación **explicada y con su fuente**.
- **Pensada también para motos**: cadena (engrase tras la lluvia, tensión, kit), variador de scooters, horquilla, válvulas, invernaje y puesta a punto de primavera.
- **Kilómetros sin esfuerzo**: recordatorio semanal, foto del cuentakilómetros y estimación.
- **Historial para vender** en PDF, con las facturas.
- **Privacidad**: sin cuenta, todo en el móvil.

---

## 4. Alcance del MVP (v1)

### 4.1 Garaje (vehículos)
- **Tipos:** turismo, moto, ciclomotor, furgoneta, autocaravana y quad. El tipo decide la categoría de homologación por defecto (M1, L3e, L1e, N1…), que se puede cambiar (está en el campo J del permiso).
- **Datos:**
  - nombre corto ("El Golf", "La Vespa"), foto, color;
  - matrícula, marca, modelo, versión, bastidor (validado: 17 caracteres sin I, O ni Q);
  - **fecha de primera matriculación** (clave para la ITV y el distintivo);
  - combustible (gasolina, diésel, híbrido, híbrido enchufable, eléctrico, GLP, GNC), cilindrada, potencia (kW y CV);
  - caja (manual o automática);
  - **coches:** distribución por correa, cadena o no sé;
  - **motos:** transmisión final por cadena, correa o cardán; motor de 2 o 4 tiempos; variador (scooter);
  - **uso:** normal o severo (ciudad, trayectos cortos, remolque, caminos);
  - **uso especial** para la ITV: ninguno, taxi, autoescuela, ambulancia, transporte escolar; **vehículo histórico**;
  - fecha y km de compra;
  - medidas y presión de los neumáticos (de la etiqueta de la puerta o del manual);
  - notas.
- **Alta:** foto del permiso (OCR) o a mano, por pasos. Solo son obligatorios el tipo y el nombre.
- Archivar un vehículo vendido (con su historial).

### 4.2 Kilómetros
- **"Actualizar km"** en un toque desde Inicio, desde la ficha y desde el aviso semanal.
- **Foto del cuentakilómetros** con OCR (propone el número más probable; el usuario confirma).
- Historial de lecturas con fecha. Los km no pueden bajar (salvo corrección explícita, por ejemplo, un cambio de cuadro).
- **Estimación**: km/día de las últimas lecturas, "Estimado hoy: 23.610 km". Sirve para prever cuándo tocará cada mantenimiento ("En unas 3 semanas").
- **Recordatorio semanal** (día y hora elegibles; se puede quitar o pasar a quincenal o mensual). No se envía si ya se han actualizado los km esa semana.

### 4.3 Plan de mantenimiento
- Se **genera solo** al dar de alta el vehículo (§6.3) y se recalcula si cambian sus datos.
- Cada tarea tiene: nombre, explicación de por qué, intervalo en **km y/o meses (lo que antes llegue)**, fuente, última vez (fecha y km) y **próxima vez**.
- **Estado:** al día, pronto (menos del 10 % del intervalo o 30 días), vencido.
- **Primer uso:** para cada tarea, "¿Cuándo se hizo por última vez?" (fecha y km, o "No lo sé": entonces se toma la fecha y los km de compra).
- Editar intervalos ("Según mi manual"), desactivar tareas o crear tareas propias.
- Tareas de **revisión** (mirar) y de **cambio** (sustituir).

### 4.4 Obligaciones legales (DGT y fuentes oficiales)
- **ITV** (§6.1): próxima fecha calculada, aviso 30 días antes (con la explicación de que se puede pasar hasta 30 días antes sin perder días), resultado de cada inspección (favorable, desfavorable, negativa), defectos y plazo de 2 meses para volver, foto del informe y de la pegatina.
- **Seguro obligatorio:** compañía, póliza, vencimiento, importe, **teléfono de asistencia en carretera** (llamada en un toque desde la ficha y desde Inicio).
- **Impuesto de circulación (IVTM):** municipal; el usuario apunta el mes de cobro y el importe.
- **Distintivo ambiental** (§6.2): estimado con el combustible y la fecha de matriculación, explicado, editable, y botón a la consulta oficial de la DGT.
- **Equipamiento obligatorio** (§6.4): baliza V16 conectada (turismos y furgonetas), chaleco, rueda de repuesto o kit. Con avisos de revisar las pilas de la V16.
- **Carné de conducir** de cada conductor (§6.5): tipo y caducidad, con aviso 3 meses antes.
- **Llamadas a revisión:** botón a la página de consulta por bastidor del fabricante (o a una búsqueda) en el navegador.

### 4.5 Historial y gastos
- **Visita al taller o mantenimiento propio:** fecha, km, tareas hechas (varias a la vez, marca el plan como hecho), taller, coste (piezas y mano de obra), fotos de la factura, notas.
- **Gastos:** mantenimiento, reparación, ITV, seguro, impuesto, combustible, neumáticos, accesorios, aparcamiento y peajes, lavado, multas, otros.
- **Repostajes y recargas:** litros o kWh, precio, km, depósito lleno o no. Consumo (l/100 km o kWh/100 km) por el método del depósito lleno y coste por km.
- **Talleres:** nombre, teléfono (llamada y WhatsApp), dirección y notas.

### 4.6 Avisos (locales, activables por tipo)
- mantenimiento pronto y vencido (por fecha, por km reales o por km estimados);
- ITV (30 días antes, 7 días antes y el día), plazo tras ITV desfavorable;
- seguro, impuesto, carné;
- recordatorio semanal de km;
- revisión mensual de la presión de los neumáticos [A DECIDIR si viene activado];
- tiempo (si está activado): cadena tras la lluvia, heladas (batería y neumáticos), calor extremo (presión);
- copia de seguridad.

### 4.7 Tiempo (opcional, §2.4)
- Activación con explicación previa y elección de la ubicación (provincia o ubicación aproximada).
- Panel pequeño en Inicio: hoy y mañana (lluvia y temperatura) y el consejo que toca.
- Avisos solo si hay motos con cadena (lluvia) o según el consejo.

### 4.8 Inicio
- **Estado de cada vehículo** con semáforo (al día, pronto, vencido), km y lo próximo que toca.
- **Próximos 30 días** de todos los vehículos.
- Botones: "Actualizar km", "Apuntar mantenimiento", "Repostaje".
- Asistencia en carretera en un toque (si hay seguro con teléfono).

### 4.9 Informes
- Por vehículo y año: **gasto total** por categoría, €/km, consumo medio, km recorridos, con gráficas.
- **Historial de mantenimiento en PDF** "para vender el vehículo": datos, ITV, mantenimientos con km y facturas (opcional).
- Exportación CSV.

### 4.10 Listas de comprobación y consejos
- **Antes de un viaje largo**, **invierno**, **verano**, **moto: invernaje** y **moto: puesta a punto de primavera**, **después de comprar un vehículo usado**.
- Cada punto con su explicación. Se marcan y se pueden reiniciar.

### 4.11 Documentos
- Por vehículo: permiso, ficha técnica, póliza, informes de ITV, facturas, otros. Fotos o PDF, con caducidad opcional que alimenta los avisos.

### 4.12 Comunes (kit base)
- Copia de seguridad (3 capas: muy importante aquí, porque el historial es lo que vale), bloqueo con PIN opcional, ayuda, legal, suscripción, ajustes.

---

## 5. Fuera de alcance (v1) y versiones futuras

- **Fuera por la regla de todo local:** sincronización entre dispositivos y compartir un vehículo con la familia, consulta automática de datos de la DGT por matrícula, precios de combustible en tiempo real, citas en talleres.
- **v2:** GPS de trayectos, OBD-II por Bluetooth, planes por modelo, OCR de facturas y tiques, widgets, guía de testigos del cuadro, qué hacer en un accidente (con fotos y parte amistoso), compartir el plan por archivo con otro móvil.

---

## 6. Normativa y recomendaciones

> Centralizar en `src/lib/rules/` (un archivo por tema, con **fecha y fuente** de cada dato) y cubrir con pruebas. **Comprobar contra el BOE y la DGT en cada versión.**

### 6.1 ITV (Real Decreto 920/2017, art. 6; consolidado del BOE, revisado el 2026-12-01)
- La antigüedad se cuenta desde la **primera matriculación** (art. 6.1).

| Categoría | Periodicidad |
|---|---|
| L1e ciclomotores | exento hasta 3 años; después, cada 2 años |
| L resto (motos, triciclos, quads) | exento hasta 4 años; después, cada 2 años |
| M1 turismos (y autocaravanas M1) | exento hasta 4 años; de 4 a 10, cada 2 años; más de 10, cada año |
| N1 mercancías ≤ 3.500 kg (furgonetas, autocaravanas N1) | exento hasta 2 años; de 2 a 6, cada 2; de 6 a 10, cada año; más de 10, cada 6 meses |
| Autoescuela (L y M1) | exento hasta 2 años; de 2 a 5, cada año; más de 5, cada 6 meses |
| Taxis, ambulancias, transporte escolar (M1) | hasta 5 años, cada año; después, cada 6 meses |
| Históricos (art. 6.2) | motos: cada 4 años; resto: <30 años según su categoría; 30–40, cada 2; 40–45, cada 3; más de 45, cada 4; más de 60 años y ciclomotores históricos, exentos |

- **Adelantar (art. 6.5):** si se pasa en los 30 días naturales anteriores al vencimiento, la siguiente se cuenta desde la fecha de vencimiento, no desde el día de la inspección.
- **Resultados (arts. 9 y 11):** favorable (con defectos leves: repararlos en 2 meses, sin volver); **desfavorable** (defecto grave: solo se puede circular para ir al taller y volver a la ITV, en un plazo de 2 meses); **negativa** (defecto muy grave: no puede circular, se traslada por otros medios, 2 meses). Pasado el plazo, inspección completa.
- La app pide la **fecha de la última ITV favorable** si la hay; si no, calcula con la matriculación.

### 6.2 Distintivo ambiental (DGT; estimación, la consulta oficial manda)
- **0:** eléctricos (BEV, REEV), híbridos enchufables con 40 km o más de autonomía eléctrica, pila de combustible.
- **ECO:** híbridos no enchufables, enchufables con menos de 40 km, GLP y GNC (que cumplan los criterios de C).
- **C:** turismos y furgonetas ligeras de gasolina Euro 4 o posterior (matriculados desde 2006, orientativo) y diésel Euro 6 (desde septiembre de 2015); motos Euro 3 o posterior (orientativo, desde 2007).
- **B:** gasolina Euro 3 (desde 2001), diésel Euro 4 y 5 (desde 2006); motos Euro 2 (orientativo, desde 2003).
- Sin distintivo: el resto.
- Las fechas son aproximadas (la norma Euro depende de la homologación). La app dice "Estimado" y enlaza a la consulta de la DGT. Las restricciones (ZBE) las pone cada ayuntamiento.

### 6.3 Plan base de mantenimiento (orientativo; el manual del vehículo manda)
Fuentes a citar en la app: manuales de los fabricantes, RACE, RACC, fabricantes de neumáticos (Michelin, Continental, Pirelli) y de cadenas (DID, RK), y la DGT para los neumáticos. **Verificar y fechar cada valor al implementarlo.** Uso severo: intervalos de km × 0,5 en aceite y filtros (criterio habitual de los manuales).

**Coche de combustión**
| Tarea | Intervalo por defecto |
|---|---|
| Aceite y filtro de aceite | 15.000 km o 12 meses |
| Filtro de aire | 30.000 km o 24 meses |
| Filtro de habitáculo | 15.000 km o 12 meses |
| Filtro de combustible | diésel 30.000 km o 24 meses; gasolina 60.000 km |
| Bujías (gasolina) | 60.000 km o 48 meses |
| Líquido de frenos | 24 meses |
| Pastillas y discos (revisión) | 15.000 km o 12 meses |
| Refrigerante | 120.000 km o 60 meses |
| Correa de distribución y bomba de agua (si es de correa) | 120.000 km o 72 meses. **Aviso fuerte:** varía de 60.000 a 240.000 km según el motor y su rotura puede destrozarlo: compruébalo en el manual |
| Correa de accesorios (revisión) | 60.000 km o 48 meses |
| Batería (revisión) | cada 12 meses a partir de los 3 años |
| Neumáticos: presión | cada mes |
| Neumáticos: desgaste y edad (revisión) | 10.000 km o 12 meses; mínimo legal 1,6 mm (turismos y furgonetas); revisar a fondo desde los 5 años y cambiar como mucho a los 10 |
| Escobillas | 12 meses |
| Amortiguadores (revisión) | 20.000 km |
| Aire acondicionado (revisión) | 24 meses |
| Aceite de la caja automática | 60.000 km (desactivada si es manual; según manual) |

**Coche eléctrico:** sin aceite, filtros de motor, bujías ni distribución. Filtro de habitáculo, líquido de frenos (24 meses), refrigerante de la batería (según manual), neumáticos (se gastan antes por el peso), batería de 12 V, revisión general anual.
**Híbrido:** el plan de combustión más el refrigerante del sistema híbrido (según manual).

**Moto**
| Tarea | Intervalo por defecto |
|---|---|
| Cadena: limpiar y engrasar | 500 km, y después de la lluvia o de lavarla |
| Cadena: revisar tensión y holgura | 1.000 km |
| Kit de transmisión (revisión de desgaste) | 20.000 km |
| Aceite y filtro | 6.000 km o 12 meses |
| Filtro de aire | 12.000 km o 24 meses |
| Bujías | 12.000 km |
| Líquido de frenos | 24 meses |
| Pastillas (revisión) | 5.000 km o 12 meses |
| Refrigerante | 24 meses |
| Holgura de válvulas | 24.000 km |
| Aceite de horquilla | 20.000 km o 24 meses |
| Neumáticos: presión | cada 15 días |
| Neumáticos: desgaste y edad (revisión) | 5.000 km o 6 meses; las ranuras principales deben verse enteras; revisar a fondo desde los 5 años |
| Batería (revisión) | 12 meses; mantenedor si está parada en invierno |
| Scooter: correa, variador y rodillos | 20.000 km |
| Cardán: aceite del grupo | 24.000 km o 24 meses |

**Ciclomotor:** como la moto, con intervalos más cortos de aceite (3.000 km) y, en 2 tiempos, aceite de mezcla (revisar nivel cada repostaje).

### 6.4 Equipamiento obligatorio
- **Baliza V16 conectada:** obligatoria desde el **1 de enero de 2026** en turismos, furgonetas, autobuses y camiones (Reglamento General de Vehículos; nota de prensa de la DGT del 25-11-2025). Los triángulos y las V16 no conectadas ya no valen. Las motos no están obligadas. Recordar revisar las pilas o la carga.
- Chaleco reflectante, rueda de repuesto o kit antipinchazos, documentación.

### 6.5 Carné de conducir (RD 818/2009, Reglamento General de Conductores)
- AM, A1, A2, A, B y B+E: **10 años**; desde los 65, **5 años**.
- C1, C, D1, D y sus +E: **5 años**; desde los 65, **3 años**.
- Aviso 3 meses antes. Comprobar la vigencia de estos plazos al implementar.

---

## 7. Modelo de datos (SQLite, migraciones con `PRAGMA user_version`)

IDs UUID, fechas ISO, importes en céntimos, km enteros.

| Tabla | Campos principales |
|---|---|
| `vehicles` | id, tipo, categoría, nombre, color, foto, matrícula, marca, modelo, versión, bastidor, primera_matriculación, combustible, cilindrada, potencia_kw, caja, distribución, transmisión_final, tiempos, variador, uso_severo, uso_especial, histórico, compra_fecha, compra_km, neumáticos (JSON), distintivo_manual, archivado, orden, notas |
| `odometer` | id, vehicle_id, fecha, km, origen (manual/foto/repostaje/mantenimiento), corrección |
| `tasks` | id, vehicle_id, clave (de la plantilla o propia), nombre, tipo (cambio/revisión), intervalo_km, intervalo_meses, activa, personalizada, última_fecha, última_km, notas |
| `services` | id, vehicle_id, fecha, km, taller_id, coste_piezas, coste_mano_obra, notas |
| `service_tasks` | service_id, task_id |
| `expenses` | id, vehicle_id, fecha, categoría, importe, km, service_id, notas |
| `fuel` | id, vehicle_id, fecha, km, cantidad (ml o Wh), precio_total, lleno, notas |
| `itv` | id, vehicle_id, fecha, resultado, estación, defectos, fecha_límite, coste |
| `insurance` | vehicle_id, compañía, póliza, vencimiento, importe, teléfono_asistencia, modalidad |
| `obligations` | id, vehicle_id, tipo (impuesto/v16/otro), nombre, próxima_fecha, periodicidad_meses, importe |
| `drivers` | id, nombre, fecha_nacimiento, carné (tipos), caducidad |
| `workshops` | id, nombre, teléfono, dirección, notas |
| `files` | id, owner_type, owner_id, tipo, ruta_relativa, título, caducidad |
| `checklists` | id, clave, vehicle_id, marcados (JSON), fecha |
| `weather` | hora, precipitación_mm, temperatura (caché de la previsión) |
| `notifications` | clave, id_notificación, fecha |
| `settings` | clave/valor |

---

## 8. Pantallas y flujo (propuesta)

1. **Carga.**
2. **Bienvenida:** 3 diapositivas (todos tus vehículos al día; ITV, seguro y mantenimiento con avisos; todo en tu móvil).
3. **¿Cómo quieres empezar?** Añadir mi primer vehículo / Restaurar una copia. Aceptar condiciones y privacidad.
4. **Alta de vehículo:** foto del permiso o a mano, tipo, datos, km actuales, "¿Cuándo se hizo por última vez…?" (ITV y tareas principales), seguro.
5. **Permiso de avisos** (con explicación) y día del recordatorio de km.
6. **Pestañas:**
   - **Inicio:** panel (§4.8).
   - **Garaje:** lista de vehículos y ficha de cada uno (estado, plan, ITV y papeles, historial, gastos, repostajes, documentos, datos).
   - **Historial:** todos los mantenimientos, gastos y repostajes con filtros, y "Añadir".
   - **Informes:** gastos, consumo y PDF.
   - **Ajustes:** conductores y carnés, talleres, avisos, tiempo, listas de comprobación, copia de seguridad, bloqueo, suscripción, privacidad, ayuda.

---

## 9. Monetización [A DECIDIR]

- **Gratis:** 1 vehículo con todo lo esencial (plan, ITV, seguro, avisos, km, historial, gastos, OCR del permiso), copia de seguridad.
- **Premium:** vehículos ilimitados, informes y PDF de historial para vender, consumo y estadísticas, avisos del tiempo, listas de comprobación completas, documentos ilimitados.
- Sin anuncios.
- Precios orientativos: 2,49 €/mes, 14,99 €/año (7 días gratis), 29,99 € para siempre. Se deciden al final.

---

## 10. Legal y privacidad (específico)

- Todo en el móvil salvo, si se activa, la previsión del tiempo (§2.4).
- Matrícula, bastidor y datos del titular son datos personales del usuario: no salen del móvil. El titular no se guarda salvo que el usuario lo pida.
- Avisos: "Información orientativa. Los intervalos de tu manual y la normativa vigente mandan. La app no sustituye la revisión de un profesional".
- Atribución de MET Norway en la pantalla del tiempo y en la privacidad.

---

## 11. Reutilización

Kit base de `../_comun/KIT-BASE.md`: tema, componentes, imágenes, PDF, copia de seguridad, bloqueo, legal, ayuda, suscripción simulada, avisos, ajustes, pruebas.

Librerías nuevas: `expo-text-extractor` (OCR, development build), `expo-location` (ubicación aproximada, opcional), `expo-image-picker`, `expo-document-picker`, `expo-notifications`.

---

## 12. Plan de arranque

1. Crear el proyecto en esta carpeta con la base de `../_comun/REGLAS.md` §6.
2. Copiar y adaptar el kit base.
3. `docs/PROYECTO.md`, `docs/BITACORA.md`, `docs/PRUEBAS.md`.
4. Lógica pura con pruebas primero (`src/lib/rules/`: ITV, distintivo, carné, plan, estados, estimación de km, consumo, parser del permiso).
5. Pantallas en el orden del §8.
6. Git y repositorio privado (confirmar el nombre con el usuario).
