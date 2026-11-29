// Ayudas de pantalla compartidas por todas las vistas.
import * as datos from './datos.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function bs(n) {
  return `${Math.round(n).toLocaleString('es-BO')} Bs`;
}

export function num(n, dec = 1) {
  return (Math.round(n * 10 ** dec) / 10 ** dec).toLocaleString('es-BO');
}

export function fecha(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' }) + ', ' +
    new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
}

export function hace(iso) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(min)) return '';
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.round(min / 60)} h`;
  return `hace ${Math.round(min / 1440)} días`;
}

let tToast;
export function toast(texto) {
  const t = $('#toast');
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(tToast);
  tToast = setTimeout(() => (t.hidden = true), 3500);
}

/** Cambia el contenido de la hoja (panel blanco sobre el mapa). */
export function hoja(html, { completa = false } = {}) {
  const h = $('#hoja');
  h.hidden = false;
  h.className = `hoja${completa ? ' completa' : ''}`;
  h.innerHTML = `<div class="asa"></div>${html}`;
  h.scrollTop = 0;
}

/** Barra flotante de arriba: botón atrás o logo, título y campana de avisos. */
export function arriba({ atras = null, titulo = '', rol = null } = {}) {
  const n = rol ? datos.sinLeer(rol) : 0;
  const izq = atras
    ? `<a class="redondo" href="#/${atras}" aria-label="Volver">←</a>`
    : '<div class="logo-chico"><img src="icons/icon.svg" alt=""><span>AgroRuta</span></div>';
  const der = rol
    ? `<a class="redondo campana" href="#/${rol === 'gerente' ? 'g' : 'c'}/avisos" aria-label="Avisos">🔔${n ? `<span class="punto-rojo">${n}</span>` : ''}</a>`
    : '';
  $('#arriba').innerHTML = `${izq}${titulo ? `<div class="titulo">${esc(titulo)}</div>` : '<div></div>'}${der}`;
  $('#arriba').hidden = false;
}

/** Actualiza solo el número de la campana (sin redibujar la vista). */
export function actualizarCampana(rol) {
  const c = $('#arriba .campana');
  if (!c) return;
  const n = datos.sinLeer(rol);
  c.innerHTML = `🔔${n ? `<span class="punto-rojo">${n}</span>` : ''}`;
}

const NIVEL = {
  libre: ['libre', '🟢', 'Libre'],
  precaucion: ['cuidado', '🟡', 'Con cuidado'],
  cerrada: ['cerrada', '🔴', 'Cerrada'],
};

export function chipRuta(estado) {
  const [clase, luz, txt] = NIVEL[estado.nivel];
  return `<span class="chip ${clase}">${luz} ${txt}</span>`;
}

const ESTADO_PEDIDO = {
  enviado: ['🕓', 'Enviado', 'gris'],
  en_camino: ['🚚', 'En camino', 'azul'],
  entregado: ['✅', 'Entregado', 'verde'],
};

export function chipPedido(estado) {
  const [ico, txt, clase] = ESTADO_PEDIDO[estado] || ESTADO_PEDIDO.enviado;
  return `<span class="chip ${clase}">${ico} ${txt}</span>`;
}

export function iconoPedido(estado) {
  return (ESTADO_PEDIDO[estado] || ESTADO_PEDIDO.enviado)[0];
}

/** Campo numérico con su unidad al lado. */
export function campoNumero({ id, valor = '', unidad, decimal = false, min = 0, max = 99999, placeholder = '0' }) {
  return `
    <div class="campo-num">
      <input id="${id}" type="text" inputmode="${decimal ? 'decimal' : 'numeric'}" autocomplete="off"
        data-num="${decimal ? 'decimal' : 'entero'}" data-min="${min}" data-max="${max}"
        value="${esc(valor)}" placeholder="${placeholder}">
      <span class="unidad">${esc(unidad)}</span>
    </div>`;
}
