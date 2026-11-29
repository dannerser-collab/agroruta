// Vistas del chofer (transportista): ve la ruta que le mandó el gerente y avisa cambios.
import { S, silo as getSilo, ruta as getRuta, estadoRuta } from './estado.js';
import * as datos from './datos.js';
import * as costos from './costos.js';
import * as mapa from './mapa.js';
import * as msj from './mensajes.js';
import * as st from './storage.js';
import { $, $$, esc, bs, num, toast, hoja, arriba, chipRuta, chipPedido } from './ui.js';
import { listaAvisos } from './gerente.js';
import { ir } from './app.js';

const ROL = 'chofer';
const MOTIVOS = ['Bloqueo', 'Derrumbe', 'Camino en mal estado', 'Lluvia', 'Otro'];
let eligiendoMotivo = false;

function yo() {
  return st.sesion.leer()?.nombre || 'Chofer';
}

export function viaje() {
  arriba({ rol: ROL });
  const p = datos.pedidoActivoChofer();
  const emp = datos.empresa();
  mapa.limpiar();

  if (!p) {
    mapa.destino(S.destino);
    mapa.encuadrar([[S.destino.lat, S.destino.lon], ...S.silos.map((s) => [s.lat, s.lon])]);
    hoja(`
      <div class="vacio">
        <div class="vacio-ico">🚚</div>
        <p><b>No tienes viajes por ahora</b></p>
        <p class="suave">Cuando tu gerente te mande una ruta, va a aparecer aquí.</p>
      </div>
      ${misDatos(emp)}`);
    return;
  }

  const silo = getSilo(p.siloId);
  const rIni = getRuta(p.rutaInicial);
  const rB = p.rutaB ? getRuta(p.rutaB) : null;
  const enB = p.rutaActiva === 'b' && rB;
  const activa = enB ? rB : rIni;
  const otra = enB ? rIni : rB;
  const est = estadoRuta(activa);

  mapa.silos([silo], silo.id);
  mapa.destino(S.destino);
  mapa.rutas([
    ...(otra ? [{ coords: otra.coords, tipo: 'otra' }] : []),
    { coords: activa.coords, tipo: enB ? 'b' : 'inicial' },
  ]);
  mapa.eventos(est.eventos);
  mapa.encuadrar(activa.coords.map(([lon, lat]) => [lat, lon]));

  let alerta = '';
  if (est.nivel === 'cerrada') {
    const bLibre = !enB && rB && estadoRuta(rB).nivel !== 'cerrada';
    alerta = `<div class="alerta roja"><b>⛔ ${esc(est.texto)}</b>${bLibre ? `<br>Usa tu plan B: ${esc(rB.nombre)}.` : '<br>No hay otro camino. Espera y avisa a tu gerente.'}</div>`;
  } else if (est.nivel === 'precaucion') {
    alerta = `<div class="alerta amarilla">⚠️ ${esc(est.texto)}</div>`;
  }

  const botonPrincipal = p.estado === 'enviado'
    ? '<button class="btn grande" id="c-salir">Empezar viaje</button>'
    : '<button class="btn grande" id="c-llegue">Llegué ✅</button>';

  const botonRuta = rB
    ? (enB
      ? '<button class="btn grande sec" id="c-volver">Volver a la ruta inicial</button>'
      : `<button class="btn grande naranja" id="c-planb">↪️ Cambiar al plan B</button>`)
    : '';

  const motivos = eligiendoMotivo ? `
    <div class="tarjeta motivo">
      <b>¿Por qué cambias de ruta?</b>
      <div class="chips">${MOTIVOS.map((m) => `<button class="chip-btn" data-motivo="${m}">${m}</button>`).join('')}</div>
      <button class="btn chico sec" id="c-cancelar">Cancelar</button>
    </div>` : '';

  hoja(`
    ${alerta}
    <div class="fila-entre"><h2>${num(p.toneladas)} t de soya</h2>${chipPedido(p.estado)}</div>
    <div class="ruta-box">
      <div class="ruta-fila"><span class="punto origen"></span><div><b>${esc(silo.nombre)}</b> <span class="suave">· ${esc(silo.zona)}</span></div></div>
      <div class="ruta-fila"><span class="punto destino"></span><div><b>${esc(S.destino.nombre)}</b> <span class="suave">· ${esc(S.destino.zona)}</span></div></div>
    </div>
    <div class="ruta-card ${enB ? 'es-b' : 'es-inicial'}">
      <div class="fila-entre"><b>${enB ? 'Plan B: ' : ''}${esc(activa.nombre)}</b>${chipRuta(est)}</div>
      <div class="suave">🛣️ ${num(activa.km)} km · ⏱️ ${activa.min} min${costos.viajesNecesarios(p.toneladas, Number(emp.camion_capacidad_t)) > 1 ? ` · ${costos.viajesNecesarios(p.toneladas, Number(emp.camion_capacidad_t))} viajes` : ''}</div>
    </div>
    ${motivos}
    ${eligiendoMotivo ? '' : botonPrincipal}
    ${eligiendoMotivo ? '' : botonRuta}
    <a class="btn grande sec" href="${msj.enlaceGoogleMaps(activa)}" target="_blank" rel="noopener">🧭 Abrir en Google Maps</a>
    ${misDatos(emp)}`);

  const salir = $('#c-salir');
  if (salir) salir.onclick = () => {
    datos.cambiarPedido(p.id, { estado: 'en_camino' }, `${yo()} salió`);
    datos.avisar('gerente', `${yo()} salió con ${num(p.toneladas)} t de soya por ${activa.nombre}.`, { tipo: 'salio', pedidoId: p.id });
    toast('¡Buen viaje! Tu gerente ya sabe que saliste.');
    viaje();
  };
  const llegue = $('#c-llegue');
  if (llegue) llegue.onclick = () => {
    datos.cambiarPedido(p.id, { estado: 'entregado' }, `${yo()} llegó al molino`);
    datos.avisar('gerente', `${yo()} llegó al molino con ${num(p.toneladas)} t de soya ✅`, { tipo: 'llego', pedidoId: p.id });
    toast('¡Entregado! Gracias.');
    viaje();
  };
  const planb = $('#c-planb');
  if (planb) planb.onclick = () => { eligiendoMotivo = true; viaje(); };
  const cancelar = $('#c-cancelar');
  if (cancelar) cancelar.onclick = () => { eligiendoMotivo = false; viaje(); };
  $$('[data-motivo]').forEach((x) => (x.onclick = () => cambiarAPlanB(p, rIni, rB, emp, x.dataset.motivo)));
  const volver = $('#c-volver');
  if (volver) volver.onclick = () => {
    datos.cambiarPedido(p.id, { rutaActiva: 'inicial' }, `${yo()} volvió a la ruta inicial`);
    datos.avisar('gerente', `${yo()} volvió a la ruta inicial (${rIni.nombre}).`, { tipo: 'cambio', pedidoId: p.id });
    toast('Listo. Tu gerente ya sabe.');
    viaje();
  };
  const salirSesion = $('#c-cerrar');
  if (salirSesion) salirSesion.onclick = () => ir('salir');
}

function cambiarAPlanB(p, rIni, rB, emp, motivo) {
  eligiendoMotivo = false;
  const extra = Math.round(costos.extraPlanB(S.cfg, emp, rIni, rB));
  datos.cambiarPedido(p.id, { rutaActiva: 'b', costoActual: Math.round((p.costoActual ?? p.costo) + extra) }, `Cambio al plan B (${rB.nombre}) por ${motivo.toLowerCase()}`);
  datos.avisar('gerente', `${yo()} cambió al plan B: ${rB.nombre} (${num(rB.km)} km). Motivo: ${motivo}. El pedido sube ${bs(extra)}.`, { tipo: 'cambio', pedidoId: p.id });
  viaje();
  hojaAvisoEnviado(msj.textoCambioRuta(yo(), rB, motivo));
}

function hojaAvisoEnviado(texto) {
  const h = $('#hoja');
  const caja = document.createElement('div');
  caja.className = 'alerta verde';
  caja.innerHTML = `<b>✅ Tu gerente ya recibió el aviso.</b><br>Si no tiene la app abierta, mándale también un WhatsApp.
    <a class="btn wa" style="margin-top:10px" href="${msj.enlaceWhatsApp(texto)}" target="_blank" rel="noopener">Avisar por WhatsApp</a>`;
  h.insertBefore(caja, h.children[1]);
}

function misDatos(emp) {
  return `
    <details class="tarjeta mis-datos">
      <summary>👤 Mis datos</summary>
      <div class="dato"><span>Nombre</span><b>${esc(yo())}</b></div>
      <div class="dato"><span>Placa</span><b>${esc(emp.camion_placa || '—')}</b></div>
      <div class="dato"><span>Celular</span><b>${esc(emp.chofer_telefono || '—')}</b></div>
      <div class="dato"><span>Empresa</span><b>${esc(emp.nombre)}</b></div>
      <div class="dato"><span>Capacidad</span><b>${num(Number(emp.camion_capacidad_t))} t</b></div>
      <button class="btn chico sec" id="c-cerrar">Cerrar sesión</button>
    </details>`;
}

export function avisos() {
  const lista = datos.avisos(ROL);
  datos.marcarLeidos(ROL);
  arriba({ atras: 'c/viaje', titulo: 'Avisos', rol: ROL });
  mapa.limpiar();
  hoja(listaAvisos(lista), { completa: true });
}
