# AgroRuta

Para **microempresas que tienen su propio molino**. El **gerente** pide la soya, elige entre su camión o uno alquilado, y deja asignada una ruta inicial y un plan B. El **chofer** ve en su app la ruta que le asignaron y avisa al gerente si tiene que cambiar de camino. Usa el estado de los caminos de la ABC y funciona sin internet.

## Enlaces

| | |
|---|---|
| **Demo (Vercel)** | https://agroruta-lilac.vercel.app |
| **Presentación** | https://agroruta-lilac.vercel.app/presentacion |
| **Demo de respaldo (GitHub Pages)** | https://dannerser-collab.github.io/agroruta/ |
| **Presentación de respaldo** | https://dannerser-collab.github.io/agroruta/presentacion.html |
| **Código** | https://github.com/dannerser-collab/agroruta |

## Observaciones: cómo probar la demo

1. **No hay usuarios fijos.** Elige *Soy gerente* o *Soy chofer*, escribe **cualquier nombre** y un **PIN de 4 números**. La primera vez queda guardado en ese navegador; después hay que usar el mismo PIN para ese nombre.
2. **Para ver los dos perfiles**, abre **dos pestañas del mismo navegador**: una como gerente y otra como chofer (por ejemplo "Carlos", el chofer por defecto). Los pedidos y avisos pasan de una pestaña a la otra al instante. *Sin servidor, solo se comparten dentro del mismo navegador.*
3. **Recorrido sugerido:** gerente → "¿De dónde traes la soya?" → Empresa Grano → 13 t → Mi camión → Enviar ruta al chofer → en la pestaña del chofer: Empezar viaje → Cambiar al plan B → Bloqueo → el gerente recibe el aviso con el nuevo costo.
4. **Simulaciones** (apretar otra vez para quitarlas): **Ctrl+0** = bloqueo en la ruta principal (aparece el plan B); **Ctrl+1** = derrumbe por lluvias en El Torno – La Guardia (todo cerrado → préstamo de un molino vecino). Si Chrome cambia de pestaña con Ctrl+1, usar **Alt+1**.
5. **Datos de ejemplo:** Empresa Grano tiene ubicación aproximada; los demás silos, las empresas de alquiler y los molinos vecinos son ficticios (la app lo indica). El estado de los caminos sí es real (ABC).

## Cómo correrla

```powershell
python -m http.server 8080
```

Abrir http://localhost:8080. Para probar los dos perfiles **en el mismo navegador**: una pestaña entra como gerente y otra como chofer. Los avisos pasan de una a otra al instante.

> Sin servidor, los datos solo se comparten dentro del mismo navegador. Para que el gerente y el chofer usen celulares distintos hace falta un servidor (por ejemplo Firebase). En la demo, el botón de WhatsApp cumple ese papel.

### Modos para la presentación

**Atajos de teclado** (apretar otra vez el mismo atajo lo quita; se ve en las dos pestañas al mismo tiempo):

| Atajo | Qué simula |
|---|---|
| **Ctrl+0** (o Alt+0) | Bloqueo ficticio en la ruta principal de Empresa Grano → la app sugiere el plan B |
| **Ctrl+1** (o Alt+1) | Desastre natural: derrumbe por lluvias en El Torno – La Guardia → se cierran todas las rutas y la app recomienda pedir a un vecino |

En Chrome, Ctrl+1 cambia a la primera pestaña y puede no llegar a la app: si pasa, usen **Alt+1**.

También por URL:

| URL | Qué simula |
|---|---|
| `/?demo=bloqueo` | Bloqueo en la ruta principal de Empresa Grano → la app sugiere el plan B |
| `/?demo=cerrado` | Bloqueo en El Torno – La Guardia (por ahí pasan todas las rutas) → la app recomienda pedir a un molino vecino |

## Flujo

**Gerente:** inicio de sesión → "¿De dónde traes la soya?" → elige silo y toneladas → "Mi camión" o "Alquilar" (la app marca cuál conviene) →
- Mi camión: placa, chofer, ruta inicial y plan B (sugeridas según la ABC) → se envía al chofer.
- Alquilar: empresas con su cotización por bolsa de 50 kg → pedido por WhatsApp.

Además: Mis pedidos (historial con lo que pasó), Vecinos (préstamos de soya), Mi empresa (camión, chofer, pagos) y Avisos.

**Chofer:** ve el mapa con la ruta asignada, los avisos de la ABC, y los botones "Empezar viaje", "Cambiar al plan B" (elige el motivo y se avisa al gerente con el nuevo costo), "Llegué" y "Abrir en Google Maps".

## Datos

| Archivo | Qué es |
|---|---|
| `data/config.json` | Precio fijo del diésel (Bs 20,57, ANH, desde 24/11/2026), consumo, datos por defecto de la empresa |
| `data/silos.json` | Silos de origen (Empresa Grano **aproximada**; los demás son **ejemplos**) y puntos de desvío |
| `data/rutas.json` | Rutas por carretera de cada silo (se genera con `scripts/generar_rutas.py`, OSRM/OpenStreetMap) |
| `data/transportistas.json` | Empresas de alquiler **de ejemplo** (base 10 Bs por bolsa) |
| `data/molinos.json` | Molinos vecinos **de ejemplo** |
| `data/abc_snapshot.json` | Respaldo de la ABC (se genera con `scripts/preparar_abc.py`) |

Para regenerar:

```powershell
python scripts/generar_rutas.py
```

```powershell
python scripts/preparar_abc.py
```

**Plan B, con honestidad:** según OpenStreetMap, entre La Guardia, El Torno y Jorochito hay una sola carretera. Las rutas alternativas esquivan problemas en la ciudad y en los accesos. Si el bloqueo es en ese tramo, la app recomienda el préstamo de un vecino.

## Código

| Archivo | Qué hace |
|---|---|
| `js/app.js` | Arranque y navegación (`#/login`, `#/g/...`, `#/c/...`) |
| `js/login.js`, `js/gerente.js`, `js/chofer.js` | Vistas |
| `js/costos.js` | Costos (funciones puras) |
| `js/abc.js` | Estado de los caminos (ABC) y simulaciones |
| `js/estado.js`, `js/datos.js`, `js/storage.js` | Datos fijos, pedidos/avisos y guardado local |
| `js/validar.js` | Campos que solo aceptan números (sin negativos), placa, celular y PIN |
| `js/mapa.js`, `js/mensajes.js`, `js/molinos.js`, `js/ui.js` | Mapa, WhatsApp/SMS/Google Maps, préstamos, ayudas de pantalla |
