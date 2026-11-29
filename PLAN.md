# Plan final del proyecto: soya para un molino pequeño, de Empresa Grano a Jorochito

> **Actualización (29/11/2026):** la app ahora se llama **AgroRuta**, es para microempresas con molino propio y tiene dos perfiles (gerente y chofer) con una interfaz de mapa a pantalla completa. Las vistas y el flujo actuales están en [README.md](README.md). Lo de abajo sigue valiendo para los costos, los datos de la ABC y el contexto de la entrevista.

Hackathon Regional 2026, Santa Cruz. **Reto 1: del campo al cliente.**

## 1. Enfoque

> Ayudamos a **la gerente de un molino pequeño en Jorochito** a **decidir cómo traer la soya que necesita (su camión de 13 t, un camión contratado o un préstamo de un molino vecino) al menor costo y riesgo**, en **la ruta Empresa Grano → Jorochito (57 km, Ruta 7)**, y lo comprobamos con **sus costos reales y el historial de bloqueos de la ABC en ese tramo**.

### Datos confirmados en la entrevista

| Dato | Valor |
|---|---|
| Ruta | Empresa Grano → Jorochito, 57 km de ida (114 km ida y vuelta) |
| Camión propio | 13 t. Diésel 1.500 Bs (ida y vuelta) + chofer 200 Bs + peaje 30 Bs = **1.730 Bs por viaje** |
| Viaje complicado | El chofer busca otra ruta y **se le paga el doble (400 Bs)** |
| Camión contratado | Hasta 30 t, **10 Bs por bolsa de 50 kg = 200 Bs/t** |
| Préstamos | Entre gerentes de molinos vecinos, en tiempos difíciles |
| Comunicación | WhatsApp, cuando hay señal |
| Precio del diésel | Bs 20,57 por litro (desde el 24/11/2026) |

### Lo que dicen los datos de la ABC sobre esta ruta

Datos de `mauforonda/transitabilidad-bolivia`, revisados el 29/11/2026:

| Tramo de la Ruta 7 | Qué registró la ABC |
|---|---|
| **El Torno – La Guardia** | **30 bloqueos** desde 2021. Duración mediana de 1 día; el más largo, **35 días**. En 40 registros figura "no se tiene alternativa de circulación". |
| **Angostura – El Torno** (tramo de Jorochito) | 13 bloqueos desde 2022. En 2026, 250 registros de "afectación de puente". **Hoy figura como "transitable con precaución".** |

Frase para la presentación: *"La ruta de su soya se bloqueó 30 veces desde 2021, y muchas veces sin desvío posible."*

## 2. Cómo decide la app

### Costos (en `js/costos.js`)

```
viaje_propio       = 1500 + 200 + 30 = 1.730 Bs
viaje_complicado   = 1730 + 200 (doble pago al chofer) + km_extra × 13,16 Bs
                     (13,16 Bs/km = 1.500 Bs ÷ 114 km)
contratado(t)      = redondear_arriba(t × 1000 / 50) × 10 Bs
prestamo(t)        = 0 Bs de flete + una deuda de t toneladas con el vecino
```

### Reglas de decisión

1. **Su camión conviene si lleva al menos 8,7 t.** Con menos carga, sale más barato contratar (1.730 ÷ 200 = 8,65 t).
2. **Si un desvío pasa de ~50 km extra, conviene contratar.** Con el camión lleno, contratar es más barato cuando el viaje propio pasa de 2.600 Bs: (2.600 − 1.730 − 200) ÷ 13,16 ≈ 51 km. Esto vale mientras el contratado no cobre más por el desvío (hay que confirmarlo).
3. **Si la ruta está cerrada sin alternativa**, ningún camión puede pasar. La app recomienda **pedir un préstamo al vecino** o esperar, según los días de soya que le queden al molino.

### Ejemplo con 39 t

| Escenario | 3 viajes con su camión | Su camión (13 t) + contratado (26 t) | Solo contratado (780 bolsas) | Recomendación |
|---|---|---|---|---|
| Camino libre | **5.190 Bs** | 6.930 Bs | 7.800 Bs | Su camión |
| Desvío de 30 km por viaje | **6.975 Bs** | 7.525 Bs | 7.800 Bs | Su camión |
| Desvío de 60 km por viaje | 8.158 Bs | 7.919 Bs | **7.800 Bs** | Contratar todo |
| Cerrado sin alternativa | — | — | — | **Préstamo del vecino** |

(Cifras verificadas con `js/costos.js`).

## 3. Arquitectura

**Página web instalable que funciona sin internet (PWA).** HTML + JavaScript sin framework, Leaflet para el mapa y `localStorage` para guardar datos. No usa servidor ni inicio de sesión.

```
Proyecto/
├── index.html              Estructura de la app y navegación entre vistas
├── manifest.webmanifest    Permite instalarla en el celular
├── sw.js                   Guarda la app y los datos para usarla sin internet
├── css/styles.css          Diseño para celular, adaptable a PC
├── js/
│   ├── app.js              Navegación (#inicio, #pedido…) y estado general
│   ├── costos.js           Cálculo de costos y recomendaciones (sin dependencias)
│   ├── abc.js              Descarga, lectura y filtro de los datos de la ABC + respaldo guardado
│   ├── mapa.js             Mapa Leaflet: ruta, eventos de la ABC y reportes propios
│   ├── molinos.js          Molinos vecinos y registro de préstamos
│   ├── mensajes.js         Mensajes de WhatsApp y SMS ya escritos
│   └── storage.js          Lectura y escritura en localStorage
├── data/
│   ├── config.json         Precios y capacidades (editables)
│   ├── ruta.geojson        Trazado de la ruta Grano → Jorochito
│   ├── tramos_ruta.json    Nombres de los tramos de la ABC que cruza la ruta
│   ├── abc_snapshot.json   Respaldo: eventos activos + historial de los tramos (lo genera el script)
│   └── molinos.json        Molinos vecinos de ejemplo (datos ficticios)
├── scripts/
│   └── preparar_abc.py     Lee data.csv → genera abc_snapshot.json
└── vendor/leaflet/         Copia local de Leaflet para que funcione sin internet
```

### De dónde salen los datos de la ABC

```
GitHub (data.csv, se actualiza cada 2 h)
        │
        ├── En la app, con internet → descarga solo el final del CSV
        │   (Range: bytes=N-, ~300 KB) → filtra eventos abiertos de los tramos de la ruta
        │   → guarda en localStorage con fecha y hora
        │
        └── Antes de la demo → scripts/preparar_abc.py → data/abc_snapshot.json
            (eventos activos + historial de bloqueos por tramo) = respaldo sin internet
```

- La descarga parcial ya se probó con `curl` (responde 206 y ~300 KB, con CORS abierto). **Falta probarla en el navegador.** Si falla, se usa solo el respaldo.
- Un evento afecta la ruta si su `sección` está en `tramos_ruta.json` **o** si su coordenada está a menos de 2 km de la ruta. Hay que buscar por las dos cosas porque algunas filas tienen coordenada (0, 0).
- El estado se traduce a colores: `b` = 🟡 con precaución · `c` = 🟡 con desvíos · `d`/`e` = 🔴 cerrado · `g`/`h` = 🟡 restricción.
- Si el campo `alternativa_de_circulación_o_desvios` dice "no se tiene alternativa", el cierre es sin desvío y se aplica la regla 3.

### Google Maps: cómo combinarlo

La API de Google Maps **no funciona sin internet**, y sus condiciones de uso **no permiten guardar mapas ni rutas** para usarlos después. Por eso la combinación es esta:

| Situación | Qué se usa |
|---|---|
| Mapa dentro de la app | **Leaflet + OpenStreetMap**: sin clave ni tarjeta de crédito. La ruta y los eventos se dibujan desde archivos propios, así que **la ruta se ve aunque no carguen los mapas de fondo**. |
| Indicaciones de camino para el chofer | Botón **"Abrir en Google Maps"** con un enlace `https://www.google.com/maps/dir/?api=1&origin=…&destination=…`. Abre la app oficial de Google Maps, y si el chofer **descargó antes la zona sin conexión** en esa app, la navegación funciona sin internet. |
| Si tienen una clave de Google Maps | Pueden cambiar el mapa de fondo de Leaflet por Google cuando haya conexión. No es necesario para la demo. |

Esto se explica en la presentación así: *"Usamos el mapa sin conexión de Google Maps, que es la función oficial, y nuestra app guarda lo que Google no guarda: los costos, el estado de la ABC y los préstamos."*

## 4. Vistas

Una sola página con navegación por `#`. En el celular, barra de navegación abajo.

| Vista | Qué muestra | Acciones |
|---|---|---|
| **#inicio** | Semáforo de la ruta hoy (🟢/🟡/🔴) con fecha de actualización, si hay o no internet, préstamos pendientes, último pedido | "Nuevo pedido", "Actualizar datos" |
| **#pedido** | Toneladas y fecha → tabla comparando su camión, su camión + contratado, contratado solo y préstamo, con total, Bs/t y la opción recomendada ⭐ | "Confirmar", "Enviar al chofer por WhatsApp" |
| **#ruta** | Mapa con la ruta, eventos de la ABC, reportes propios y riesgo histórico ("30 bloqueos desde 2021") | "Abrir en Google Maps", "Reportar problema" (tipo + km extra) → recalcula el pedido |
| **#molinos** | Molinos vecinos, préstamos (quién debe cuánto) y saldo | "Pedir préstamo" (WhatsApp/SMS), "Registrar", "Marcar devuelto" |
| **#historial** | Pedidos con lo estimado al lado de lo real | Anotar el costo real |
| **#ajustes** | Valores de `config.json` editables (diésel, chofer, peaje, Bs por bolsa…) | "Guardar", "Restablecer" |

### Cómo funciona sin internet

- `sw.js` guarda primero la estructura de la app, Leaflet y los archivos de `data/`. Los mapas de fondo que ya se vieron quedan guardados en el navegador.
- Todo el estado (pedidos, préstamos, reportes, últimos datos de la ABC) vive en `localStorage`.
- Un aviso arriba de la pantalla: "Sin conexión: datos de la ABC de hace 3 h".
- **WhatsApp** (`wa.me/?text=…`): WhatsApp guarda el mensaje y lo envía cuando vuelve la señal. **SMS** (`sms:?body=…`) como respaldo con señal débil.

## 5. Funciones por prioridad

| Prioridad | Función |
|---|---|
| Imprescindible | `costos.js` + vista de pedido con recomendación |
| Imprescindible | Estado de la ruta desde la ABC (respaldo guardado + actualización) |
| Imprescindible | "Reportar problema" → recalcula → la recomendación cambia |
| Imprescindible | Molinos + préstamo por WhatsApp/SMS + registro |
| Imprescindible | Funciona sin internet (service worker + localStorage) |
| Importante | Mapa Leaflet + "Abrir en Google Maps" |
| Importante | Historial con lo estimado al lado de lo real |
| Si sobra tiempo | Días de soya que le quedan al molino · lista de revisión del camión · instalar la app |

## 6. Cronograma (120 min, 4 personas)

| Min | A: lógica | B: datos y mapa | C: interfaz | D: datos reales y presentación |
|---|---|---|---|---|
| 0–15 | `costos.js` + pruebas en consola | Correr `preparar_abc.py`, `tramos_ruta.json` | Estructura `index.html`, navegación, CSS | Trazar `ruta.geojson`, confirmar la ubicación de Empresa Grano |
| 15–50 | Vista de pedido, comparación y recomendación | `abc.js`: respaldo + actualización parcial | Vistas de inicio y molinos | `molinos.json`, guion de la presentación |
| 50–80 | Reportar problema → recálculo | `mapa.js` + Google Maps | `mensajes.js` (WhatsApp/SMS), préstamos | Diapositivas: problema, cifras, datos de la ABC |
| 80–95 | Historial | `sw.js` + funcionamiento sin internet | Diseño para celular, ajustes | Probar en un celular real |
| 95–105 | Todos: pruebas de punta a punta con el caso real y correcciones | | | |
| 105–120 | Ensayo de la demo (2 veces) | | | Presenta |

## 7. Guion de la demo (3 min)

1. **Problema (30 s):** "Gerente de un molino en Jorochito. Su camión le cuesta 1.730 Bs por viaje y el diésel subió 110% en 66 días. La ruta se bloqueó 30 veces desde 2021."
2. **Pedido de 39 t, camino libre** → la app recomienda **3 viajes con su camión: 5.190 Bs**.
3. **Reporte: desvío de 60 km** → la app recalcula y ahora recomienda **contratar todo: 7.800 Bs, contra 8.158 con su camión**.
4. **Bloqueo sin alternativa** → la app recomienda **pedir un préstamo al vecino** → se manda por WhatsApp → queda registrado.
5. **Se apaga el wifi** → la app sigue funcionando con los datos de la ABC guardados.
6. **Cierre:** "Cada semana, una decisión con números en vez de a ojo."

## 8. Riesgos

| Riesgo | Qué hacer |
|---|---|
| La descarga parcial del CSV falla en el navegador | Usar solo `abc_snapshot.json` y presentar "actualizado a las HH:MM" |
| No se sabe dónde queda Empresa Grano | Preguntarlo; mientras tanto, usar un punto aproximado y decirlo |
| Leaflet desde CDN sin internet | Copiarlo a `vendor/leaflet/` |
| El contratado puede cobrar más por desvío | Opción en ajustes `contratado_cobra_desvio` (por defecto: no) |
| Los préstamos son de confianza | Presentar el registro como libreta personal de la gerente |

## 9. Preguntas pendientes

**Imprescindibles**
1. ¿**Dónde queda Empresa Grano**? (Dirección o zona, para trazar la ruta).
2. ¿El camión contratado **cobra más** si hay desvío o espera?
3. ¿Sobra diésel de los 1.500 Bs? (A 20,57 Bs/L son 73 L para 114 km, que parece mucho para un camión de 13 t).

**Importantes**
4. ¿Cuántas toneladas necesita el molino **por semana**? ¿Cuántos días aguanta con lo que tiene guardado?
5. ¿Cuántos viajes por día puede hacer su camión?
6. Préstamos: ¿se devuelven en soya o en dinero? ¿En cuánto tiempo? ¿Cuántos vecinos hay?
7. Cuando hubo bloqueos en El Torno – La Guardia, ¿qué hizo: esperó, pidió prestado, buscó otra ruta?

**Para la presentación**
8. ¿La soya es para sus pollos, para alimento balanceado que vende, o para las dos cosas?
9. ¿El molino se ha quedado parado alguna vez por falta de soya?
