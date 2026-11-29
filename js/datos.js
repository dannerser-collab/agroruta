// Datos que cambian: empresa, pedidos y avisos. Se comparten entre el gerente y el chofer
// del mismo dispositivo (localStorage). Para varios celulares hace falta un servidor.
import * as st from './storage.js';
import { S } from './estado.js';

// ---------- Mi empresa ----------

export function empresa() {
  return { ...S.cfg.empresa_por_defecto, ...st.leer('empresa', {}) };
}

export function guardarEmpresa(datos) {
  st.guardar('empresa', datos);
}

// ---------- Pedidos ----------
// { id, fecha, siloId, toneladas, tipo: 'propio'|'alquiler',
//   placa, chofer, telefono, rutaInicial, rutaB, rutaActiva: 'inicial'|'b',
//   empresaId, costo, costoActual, estado: 'enviado'|'en_camino'|'entregado', historia: [{fecha, texto}] }

export function pedidos() {
  return st.leer('pedidos', []);
}

export function pedido(id) {
  return pedidos().find((p) => p.id === id);
}

export function pedidoActivoChofer() {
  return pedidos().find((p) => p.tipo === 'propio' && p.estado !== 'entregado') || null;
}

export function crearPedido(datos) {
  return st.agregar('pedidos', {
    ...datos,
    estado: 'enviado',
    rutaActiva: 'inicial',
    costoActual: datos.costo,
    historia: [{ fecha: new Date().toISOString(), texto: 'Pedido enviado' }],
  });
}

export function cambiarPedido(id, cambios, textoHistoria) {
  const p = pedido(id);
  if (!p) return null;
  const historia = textoHistoria ? [...(p.historia || []), { fecha: new Date().toISOString(), texto: textoHistoria }] : p.historia;
  return st.actualizar('pedidos', id, { ...cambios, historia });
}

export function borrarPedidos() {
  st.borrar('pedidos');
}

// ---------- Avisos (notificaciones) ----------
// { id, fecha, para: 'gerente'|'chofer', texto, tipo, pedidoId, leido }

export function avisar(para, texto, { tipo = 'info', pedidoId = null } = {}) {
  return st.agregar('avisos', { para, texto, tipo, pedidoId, leido: false });
}

export function avisos(rol) {
  return st.leer('avisos', []).filter((a) => a.para === rol);
}

export function sinLeer(rol) {
  return avisos(rol).filter((a) => !a.leido).length;
}

export function marcarLeidos(rol) {
  st.guardar('avisos', st.leer('avisos', []).map((a) => (a.para === rol ? { ...a, leido: true } : a)));
}
