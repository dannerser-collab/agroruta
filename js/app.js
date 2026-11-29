// Arranque y navegación. Rutas: #/login, #/g/... (gerente), #/c/... (chofer).
import { S, cargar, simulaciones } from './estado.js';
import * as st from './storage.js';
import * as abc from './abc.js';
import * as mapa from './mapa.js';
import * as datos from './datos.js';
import * as login from './login.js';
import * as gerente from './gerente.js';
import * as chofer from './chofer.js';
import { activarValidacion } from './validar.js';
import { $, toast, actualizarCampana } from './ui.js';

const VISTAS = {
  'g/inicio': gerente.inicio,
  'g/pedido': gerente.pedido,
  'g/historial': gerente.historial,
  'g/vecinos': gerente.vecinos,
  'g/empresa': gerente.empresa,
  'g/avisos': gerente.avisos,
  'c/viaje': chofer.viaje,
  'c/avisos': chofer.avisos,
};

const INICIO = { gerente: 'g/inicio', chofer: 'c/viaje' };

export function ir(ruta) {
  if (ruta === 'salir') {
    st.sesion.cerrar();
    ruta = 'login';
  }
  if (location.hash === `#/${ruta}`) mostrar(); else location.hash = `#/${ruta}`;
}

function rutaActual() {
  return location.hash.replace(/^#\/?/, '') || 'login';
}

function mostrar() {
  const s = st.sesion.leer();
  const r = rutaActual();
  if (!s) {
    login.render((rol) => ir(INICIO[rol]));
    return;
  }
  $('#login').hidden = true;
  const prefijo = s.rol === 'gerente' ? 'g/' : 'c/';
  if (!r.startsWith(prefijo) || !VISTAS[r]) {
    ir(INICIO[s.rol]);
    return;
  }
  document.body.dataset.rol = s.rol;
  VISTAS[r]();
}

/** Cuando la otra pestaña (gerente o chofer) cambia algo, se refresca esta. */
function alCambiarOtraPestana(e) {
  if (!st.esDeLaApp(e.key)) return;
  const s = st.sesion.leer();
  if (!s) return;
  if (e.key === 'agro:simulacion') {
    pintarSimulacion();
    toast(simulaciones().length ? '⚠️ Cambió el estado de los caminos' : 'Caminos normales otra vez');
    mostrar();
    return;
  }
  if (e.key === 'agro:avisos') {
    const nuevos = datos.avisos(s.rol).filter((a) => !a.leido);
    if (nuevos.length) toast(`🔔 ${nuevos[0].texto}`);
  }
  // No re-dibujar mientras el gerente llena un pedido (perdería lo escrito).
  if (rutaActual() !== 'g/pedido') mostrar();
  else actualizarCampana(s.rol);
}

async function actualizarABC() {
  if (!navigator.onLine) return;
  try {
    const lineas = S.silos.flatMap((s) => s.rutas.map((r) => r.coords));
    S.abc = await abc.actualizarDesdeGitHub(S.cfg, S.tramos, lineas);
    if (rutaActual() !== 'g/pedido') mostrar();
  } catch {
    // Sin conexión o GitHub no respondió: se usan los datos guardados.
  }
}

// ---------- Simulaciones para la presentación ----------
// Ctrl+0: bloqueo ficticio en la ruta principal (la app sugiere el plan B).
// Ctrl+1: desastre natural, derrumbe por lluvias en El Torno – La Guardia (cierra todas las rutas).
// (También Alt+0 / Alt+1.) Volver a apretar el mismo atajo la quita. Se guarda en localStorage para que la vea la otra pestaña.
const ATAJOS = {
  Digit0: { modo: 'bloqueo', on: '🚧 Bloqueo simulado en la ruta principal', off: 'Bloqueo simulado quitado' },
  Numpad0: { modo: 'bloqueo', on: '🚧 Bloqueo simulado en la ruta principal', off: 'Bloqueo simulado quitado' },
  Digit1: { modo: 'desastre', on: '🌧️ Derrumbe por lluvias en El Torno – La Guardia', off: 'Desastre simulado quitado' },
  Numpad1: { modo: 'desastre', on: '🌧️ Derrumbe por lluvias en El Torno – La Guardia', off: 'Desastre simulado quitado' },
};

function alApretarTecla(e) {
  const atajo = ATAJOS[e.code];
  // Alt también vale: en Chrome, Ctrl+1 cambia de pestaña y puede no llegar a la página.
  if (!atajo || !(e.ctrlKey || e.metaKey || e.altKey) || e.shiftKey) return;
  e.preventDefault();
  const activas = new Set(st.leer('simulacion', []));
  const encender = !activas.has(atajo.modo);
  if (encender) activas.add(atajo.modo); else activas.delete(atajo.modo);
  st.guardar('simulacion', [...activas]);
  toast(encender ? atajo.on : atajo.off);
  pintarSimulacion();
  if (st.sesion.leer()) mostrar();
}

function pintarSimulacion() {
  const activas = simulaciones();
  const el = $('#simulacion');
  const nombres = { bloqueo: '🚧 Bloqueo', desastre: '🌧️ Derrumbe', cerrado: '⛔ Cierre' };
  el.hidden = !activas.length;
  el.textContent = `Simulación: ${activas.map((m) => nombres[m] || m).join(' + ')}`;
}

function pintarConexion() {
  document.body.classList.toggle('sin-conexion', !navigator.onLine);
}

async function iniciar() {
  activarValidacion();
  await cargar();
  mapa.iniciar($('#mapa'));
  window.addEventListener('hashchange', mostrar);
  window.addEventListener('storage', alCambiarOtraPestana);
  window.addEventListener('online', () => { pintarConexion(); actualizarABC(); });
  window.addEventListener('offline', pintarConexion);
  window.addEventListener('keydown', alApretarTecla);
  pintarConexion();
  pintarSimulacion();
  mostrar();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  actualizarABC();
}

iniciar().catch((e) => {
  document.body.innerHTML = `<div style="padding:24px;font-family:system-ui"><b>No se pudo abrir la app.</b><p>${String(e.message)}</p><p>Ábrela con un servidor local (ver README.md), no con doble clic.</p></div>`;
});
