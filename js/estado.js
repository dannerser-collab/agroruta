// Datos fijos que carga la app al iniciar (todo sale de /data y funciona sin internet).
import * as abc from './abc.js';
import * as storage from './storage.js';

export const S = {
  cfg: null,
  destino: null,     // Mi molino
  silos: [],         // con sus rutas por carretera
  empresas: [],      // empresas de alquiler (ejemplo)
  molinos: [],       // molinos vecinos (ejemplo)
  tramos: [],
  abc: null,         // eventos de la ABC
  demo: new URLSearchParams(location.search).get('demo'), // ?demo=bloqueo | ?demo=cerrado
};

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo cargar ${url}`);
  return r.json();
}

export async function cargar() {
  const [cfg, rutas, empresas, molinos, tramos] = await Promise.all([
    json('data/config.json'),
    json('data/rutas.json'),
    json('data/transportistas.json'),
    json('data/molinos.json'),
    json('data/tramos_ruta.json'),
  ]);
  S.cfg = cfg;
  S.destino = rutas.destino;
  S.silos = rutas.silos;
  S.empresas = empresas.empresas;
  S.molinos = molinos.molinos;
  S.tramos = tramos.tramos;
  try { S.abc = await abc.datosABC(); } catch { S.abc = null; }
}

export function silo(id) {
  return S.silos.find((s) => s.id === id);
}

export function ruta(id) {
  for (const s of S.silos) {
    const r = s.rutas.find((x) => x.id === id);
    if (r) return r;
  }
  return null;
}

export function empresaAlquiler(id) {
  return S.empresas.find((e) => e.id === id);
}

/** Simulaciones activas: ?demo=... en la URL + las activadas con Ctrl+0 / Ctrl+1. */
export function simulaciones() {
  const activas = new Set(storage.leer('simulacion', []));
  if (S.demo) activas.add(S.demo);
  return [...activas];
}

/** Eventos de la ABC + eventos simulados para la presentación. */
export function eventosABC() {
  const reales = S.abc?.eventos_activos || [];
  return [...reales, ...simulaciones().flatMap((m) => abc.eventosDemo(m, S.silos, S.tramos))];
}

export function estadoRuta(r) {
  return abc.estadoDeRuta(r, eventosABC(), S.tramos, S.cfg.abc.radio_km);
}
