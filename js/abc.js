// Estado de los caminos según la ABC (vía github.com/mauforonda/transitabilidad-bolivia).
// 1) Respaldo sin internet: data/abc_snapshot.json (lo genera scripts/preparar_abc.py).
// 2) Con internet: baja solo el FINAL de data.csv y toma los eventos abiertos.
import * as storage from './storage.js';

const COLUMNAS = [
  'fecha_consulta', 'fecha_reporte', 'fecha_fin', 'latitud', 'longitud', 'estado', 'sección',
  'evento', 'clima', 'horario_de_corte', 'tipo_de_carretera',
  'alternativa_de_circulación_o_desvios', 'restricción_vehicular', 'sector',
  'trabajos_de_conservación_vial',
];
const RADIO_CERCANO_KM = 40;

export async function cargarSnapshot() {
  const r = await fetch('data/abc_snapshot.json');
  if (!r.ok) throw new Error('Falta data/abc_snapshot.json');
  return r.json();
}

/** Datos guardados de la ABC; si nunca se actualizó, el respaldo. */
export async function datosABC() {
  const guardado = storage.leer('abc', null);
  if (guardado && guardado.origen === 'github') return guardado;
  let snap;
  try {
    snap = await cargarSnapshot();
  } catch (e) {
    if (guardado) return guardado;
    throw e;
  }
  const datos = { ...snap, origen: 'respaldo', actualizado: snap.ultima_consulta_abc };
  storage.guardar('abc', datos);
  return datos;
}

/**
 * Baja el final del CSV y reemplaza los eventos activos.
 * GitHub manda el archivo comprimido y no deja leer su tamaño real, así que se usa el
 * último tamaño conocido (snapshot o última descarga). El CSV solo crece.
 */
export async function actualizarDesdeGitHub(cfg, tramos, lineas) {
  const url = cfg.abc.csv_url;
  const base = await datosABC();
  const conocido = storage.leer('abc_csv_bytes', 0) || base.csv_bytes || 0;
  if (!conocido) throw new Error('No se conoce el tamaño del CSV');
  let desde = Math.max(0, conocido - cfg.abc.bytes_finales);
  let r = await fetch(url, { headers: { Range: `bytes=${desde}-` }, cache: 'no-store' });
  if (r.status === 416) {
    desde = Math.max(0, desde - 2_000_000);
    r = await fetch(url, { headers: { Range: `bytes=${desde}-` }, cache: 'no-store' });
  }
  if (r.status !== 206) throw new Error(`GitHub respondió ${r.status}`);
  const buffer = await r.arrayBuffer();
  storage.guardar('abc_csv_bytes', desde + buffer.byteLength);

  const lineasCSV = new TextDecoder('utf-8').decode(buffer).split('\n');
  if (desde > 0) lineasCSV.shift(); // la primera viene cortada
  const filas = lineasCSV.filter(Boolean).map(parsearLineaCSV)
    .filter((c) => c.length === COLUMNAS.length)
    .map((c) => Object.fromEntries(COLUMNAS.map((k, i) => [k, c[i]])));
  if (!filas.length) throw new Error('No llegaron filas válidas');

  const activos = filas.filter((f) => !f.fecha_fin).map((f) => aEvento(f, tramos, lineas)).filter(Boolean);
  const datos = {
    ...base,
    eventos_activos: activos,
    ultima_consulta_abc: filas.reduce((m, f) => (f.fecha_consulta > m ? f.fecha_consulta : m), ''),
    origen: 'github',
    actualizado: new Date().toISOString(),
  };
  storage.guardar('abc', datos);
  return datos;
}

function aEvento(f, tramos, lineas) {
  let lat = Number(f.latitud) || 0;
  let lon = Number(f.longitud) || 0;
  const tramo = tramos.find((t) => f['sección'].includes(t.clave));
  if ((lat === 0 && lon === 0) || lon > 0) {
    if (!tramo) return null;
    ({ lat, lon } = tramo);
  }
  if (Math.min(...lineas.map((l) => kmARuta(lat, lon, l))) > RADIO_CERCANO_KM) return null;
  return {
    fecha_reporte: f.fecha_reporte, lat, lon,
    codigo: f.estado.slice(0, 1), estado: f.estado, seccion: f['sección'],
    evento: f.evento, alternativa: f['alternativa_de_circulación_o_desvios'],
    tramo: tramo ? tramo.nombre : null,
  };
}

/** Parser CSV de una línea (comillas y comas dentro de comillas). */
export function parsearLineaCSV(linea) {
  const out = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (comillas) {
      if (ch === '"' && linea[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === ',') { out.push(campo); campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  out.push(campo);
  return out;
}

/** Distancia aproximada (km) de un punto a una línea [[lon, lat], ...]. */
export function kmARuta(lat, lon, linea) {
  const k = 111.32;
  const cos = Math.cos((lat * Math.PI) / 180);
  const px = lon * k * cos, py = lat * k;
  let mejor = Infinity;
  for (let i = 0; i < linea.length - 1; i++) {
    const [lon1, lat1] = linea[i], [lon2, lat2] = linea[i + 1];
    const ax = lon1 * k * cos, ay = lat1 * k, bx = lon2 * k * cos, by = lat2 * k;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    mejor = Math.min(mejor, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return mejor;
}

const TIPO = {
  b: 'Pasar con cuidado', c: 'Hay desvío', d: 'Camino cerrado', e: 'Bloqueo',
  g: 'Paso restringido', h: 'Paso restringido', i: 'Trabajos en la vía',
};

export function textoEvento(e) {
  if (e.demo && !e.tramo) return 'Bloqueo en el camino (simulación)';
  if (e.demo && e.codigo === 'd') return `Derrumbe por lluvias en ${e.tramo} (simulación)`;
  if (e.demo) return `Bloqueo en ${e.tramo} (simulación)`;
  const lugar = e.tramo || tituloSeccion(e.seccion);
  const causa = e.evento && !['ningun evento', 'bloqueo por motivos sociales'].includes(e.evento) ? ` (${e.evento})` : '';
  return `${TIPO[e.codigo] || 'Aviso'} en ${lugar}${causa}`;
}

function tituloSeccion(s) {
  return String(s || '').split(' - ').map((p) => p.replace(/\(.*?\)/g, '').trim()).filter(Boolean).slice(0, 2)
    .map((p) => p.replace(/\b\w/g, (c) => c.toUpperCase())).join(' – ');
}

/** Eventos que tocan una ruta y su nivel: 'libre' | 'precaucion' | 'cerrada'. */
export function estadoDeRuta(ruta, eventos, tramos, radio) {
  const enTodas = new Set(tramos.filter((t) => t.en_todas_las_rutas).map((t) => t.nombre));
  const suyos = eventos.filter((e) => (e.tramo && enTodas.has(e.tramo)) || kmARuta(e.lat, e.lon, ruta.coords) <= radio);
  const cierre = suyos.find((e) => e.codigo === 'd' || e.codigo === 'e');
  if (cierre) return { nivel: 'cerrada', texto: textoEvento(cierre), eventos: suyos };
  if (suyos.length) return { nivel: 'precaucion', texto: textoEvento(suyos[0]), eventos: suyos };
  return { nivel: 'libre', texto: 'Camino libre', eventos: [] };
}

/**
 * Eventos simulados para la presentación (solo con ?demo= en la URL):
 * - 'bloqueo': bloquea la ruta principal de Empresa Grano en el punto más alejado de su
 *   alternativa (así el plan B sirve).
 * - 'cerrado': bloquea El Torno – La Guardia, por donde pasan todas las rutas.
 */
export function eventosDemo(modo, silos, tramos) {
  const base = { fecha_reporte: 'simulación', codigo: 'e', estado: 'e - bloqueo (simulación)', evento: 'bloqueo por motivos sociales', alternativa: 'no se tiene alternativa de circulación', demo: true };
  if (modo === 'cerrado') {
    const t = tramos.find((x) => x.en_todas_las_rutas);
    return [{ ...base, lat: t.lat, lon: t.lon, seccion: t.clave, tramo: t.nombre }];
  }
  if (modo === 'desastre') {
    // Derrumbe por lluvias en El Torno – La Guardia (como el de noviembre de 2025 en los valles).
    const t = tramos.find((x) => x.en_todas_las_rutas);
    return [{
      ...base, codigo: 'd', estado: 'd - no transitable, trafico cerrado (simulación)',
      evento: 'derrumbe por lluvias', lat: t.lat, lon: t.lon, seccion: t.clave, tramo: t.nombre,
    }];
  }
  if (modo !== 'bloqueo') return [];
  const out = [];
  // Solo en la ruta del primer silo (Empresa Grano, el caso real): un bloqueo por silo se pisaría
  // con las rutas de los demás, porque todas cruzan la ciudad.
  for (const s of silos.slice(0, 1)) {
    const [principal, alternativa] = s.rutas;
    if (!principal || !alternativa) continue;
    // El punto de la ruta principal más alejado de la primera alternativa: así el plan B queda libre.
    let mejor = null, distMejor = -1;
    for (const [lon, lat] of principal.coords) {
      const d = kmARuta(lat, lon, alternativa.coords);
      if (d > distMejor) { distMejor = d; mejor = { lat, lon }; }
    }
    if (mejor && distMejor > 3) out.push({ ...base, ...mejor, seccion: 'bloqueo simulado', tramo: null, texto: 'Bloqueo (simulación)' });
  }
  return out;
}
