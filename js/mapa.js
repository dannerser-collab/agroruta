// Mapa de fondo (pantalla completa) con Leaflet. Las rutas y marcadores salen de
// archivos propios, así que se dibujan aunque los mosaicos no carguen sin internet.
let mapa = null;
let capa = null;

export function hayLeaflet() {
  return typeof window.L !== 'undefined';
}

export function iniciar(el) {
  if (!hayLeaflet()) {
    el.innerHTML = '<div class="sin-mapa">Mapa no disponible sin internet</div>';
    return;
  }
  const L = window.L;
  mapa = L.map(el, { zoomControl: false, attributionControl: true }).setView([-17.9, -63.3], 10);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
    className: 'mosaico',
  }).addTo(mapa);
  capa = L.layerGroup().addTo(mapa);
}

export function limpiar() {
  capa?.clearLayers();
}

function icono(html, clase, tam = 28) {
  return window.L.divIcon({ className: '', html: `<div class="pin ${clase}">${html}</div>`, iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2] });
}

export function destino(d) {
  if (!mapa) return;
  window.L.marker([d.lat, d.lon], { icon: icono('🏭', 'pin-destino', 34), zIndexOffset: 500 })
    .addTo(capa).bindTooltip(d.nombre, { direction: 'top', offset: [0, -14] });
}

export function silos(lista, seleccionado, alTocar) {
  if (!mapa) return;
  for (const s of lista) {
    const m = window.L.marker([s.lat, s.lon], { icon: icono('🌾', s.id === seleccionado ? 'pin-silo activo' : 'pin-silo', 30) })
      .addTo(capa).bindTooltip(s.nombre, { direction: 'top', offset: [0, -14] });
    if (alTocar) m.on('click', () => alTocar(s.id));
  }
}

const ESTILOS = {
  inicial: { color: '#0f7b4a', weight: 7, opacity: 0.95 },
  b: { color: '#e8890c', weight: 6, opacity: 0.95, dashArray: '10 10' },
  otra: { color: '#8b97a3', weight: 5, opacity: 0.6 },
  cerrada: { color: '#c62828', weight: 5, opacity: 0.55, dashArray: '2 8' },
};

/** lista: [{ coords: [[lon,lat]...], tipo: 'inicial'|'b'|'otra'|'cerrada' }] (se dibujan en orden). */
export function rutas(lista) {
  if (!mapa) return;
  const orden = ['otra', 'cerrada', 'b', 'inicial'];
  [...lista].sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo)).forEach((r) => {
    window.L.polyline(r.coords.map(([lon, lat]) => [lat, lon]), ESTILOS[r.tipo] || ESTILOS.otra).addTo(capa);
  });
}

export function eventos(lista) {
  if (!mapa) return;
  for (const e of lista) {
    const cerrado = e.codigo === 'd' || e.codigo === 'e';
    window.L.marker([e.lat, e.lon], { icon: icono(cerrado ? '⛔' : '⚠️', cerrado ? 'pin-cerrado' : 'pin-cuidado', 30), zIndexOffset: 800 })
      .addTo(capa).bindTooltip(e.texto || e.seccion, { direction: 'top', offset: [0, -14] });
  }
}

/** Encuadra puntos [[lat, lon], ...] dejando libre el espacio de la hoja inferior/lateral. */
export function encuadrar(puntos) {
  if (!mapa || !puntos.length) return;
  const escritorio = window.innerWidth >= 900;
  const hoja = document.getElementById('hoja');
  const alto = hoja ? hoja.getBoundingClientRect().height : 0;
  const opciones = escritorio
    ? { paddingTopLeft: [440, 90], paddingBottomRight: [40, 40] }
    : { paddingTopLeft: [30, 90], paddingBottomRight: [30, Math.min(alto, window.innerHeight * 0.62) + 20] };
  mapa.invalidateSize();
  mapa.fitBounds(window.L.latLngBounds(puntos), { ...opciones, maxZoom: 14 });
}
