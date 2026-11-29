// Vistas del gerente de la microempresa.
import { S, silo as getSilo, ruta as getRuta, empresaAlquiler, estadoRuta } from './estado.js';
import * as datos from './datos.js';
import * as costos from './costos.js';
import * as mapa from './mapa.js';
import * as msj from './mensajes.js';
import * as molinos from './molinos.js';
import { valorNumero } from './validar.js';
import { textoEvento } from './abc.js';
import { $, $$, esc, bs, num, fecha, hace, toast, hoja, arriba, chipRuta, chipPedido, iconoPedido, campoNumero } from './ui.js';
import { ir } from './app.js';

const ROL = 'gerente';
let b = null; // borrador del pedido en curso

function nuevoBorrador() {
  const emp = datos.empresa();
  return { paso: 'origen', busqueda: '', siloId: null, toneladas: '', tipo: null, inicial: null, rutaB: null, empresaId: null, placa: emp.camion_placa, chofer: emp.chofer_nombre };
}

function rutasConEstado(silo) {
  return silo.rutas.map((r) => ({ ruta: r, estado: estadoRuta(r) }));
}

function kmMinimo(silo) {
  return Math.min(...silo.rutas.map((r) => r.km));
}

// ======================= INICIO =======================

export function inicio() {
  b = null;
  arriba({ rol: ROL });
  const activo = datos.pedidos().find((p) => p.estado !== 'entregado');

  mapa.limpiar();
  mapa.silos(S.silos, null, (id) => { empezarPedido(id); });
  mapa.destino(S.destino);
  if (activo) {
    const r = getRuta(activo.rutaActiva === 'b' ? activo.rutaB : activo.rutaInicial) || getSilo(activo.siloId)?.rutas[0];
    if (r) mapa.rutas([{ coords: r.coords, tipo: 'inicial' }]);
  }

  hoja(`
    <button class="buscador" id="g-nuevo">
      <span class="lupa">🔍</span><span>¿De dónde traes la soya?</span>
    </button>
    ${activo ? tarjetaActivo(activo) : ''}
    <div class="atajos">
      <a class="atajo" href="#/g/historial"><span>📒</span>Mis pedidos</a>
      <a class="atajo" href="#/g/vecinos"><span>🤝</span>Vecinos</a>
      <a class="atajo" href="#/g/empresa"><span>🏭</span>Mi empresa</a>
    </div>`);
  $('#g-nuevo').onclick = () => empezarPedido(null);
  mapa.encuadrar([...S.silos.map((s) => [s.lat, s.lon]), [S.destino.lat, S.destino.lon]]);
}

function tarjetaActivo(p) {
  const s = getSilo(p.siloId);
  const quien = p.tipo === 'propio' ? `🚚 ${esc(p.chofer)} · ${esc(p.placa)}` : `🏢 ${esc(empresaAlquiler(p.empresaId)?.nombre || '')}`;
  const rutaTxt = p.tipo === 'propio' ? `<div class="suave">Va por: ${esc(getRuta(p.rutaActiva === 'b' ? p.rutaB : p.rutaInicial)?.nombre || '')}${p.rutaActiva === 'b' ? ' <span class="chip naranja">Plan B</span>' : ''}</div>` : '';
  return `
    <a class="tarjeta activo" href="#/g/historial">
      <div class="activo-ico">${iconoPedido(p.estado)}</div>
      <div class="crece">
        <div class="fila-entre"><b>${num(p.toneladas)} t de soya</b>${chipPedido(p.estado)}</div>
        <div>${esc(s?.nombre)} → ${esc(S.destino.nombre)}</div>
        <div class="suave">${quien}</div>
        ${rutaTxt}
      </div>
    </a>`;
}

function empezarPedido(siloId) {
  b = nuevoBorrador();
  if (siloId) b.siloId = siloId;
  if (location.hash === '#/g/pedido') pedido(); else ir('g/pedido');
}

// ======================= PEDIDO =======================

export function pedido() {
  if (!b) b = nuevoBorrador();
  const pasos = { origen: pasoOrigen, tipo: pasoTipo, propio: pasoPropio, alquiler: pasoAlquiler, listo: pasoListo };
  (pasos[b.paso] || pasoOrigen)();
}

function atrasDe(paso) {
  return { origen: null, tipo: 'origen', propio: 'tipo', alquiler: 'tipo' }[paso];
}

function barraPedido(titulo) {
  arriba({ atras: 'g/inicio', titulo, rol: ROL });
  const anterior = atrasDe(b.paso);
  if (anterior) {
    const a = $('#arriba .redondo');
    a.removeAttribute('href');
    a.onclick = (e) => { e.preventDefault(); b.paso = anterior; pedido(); };
  }
}

function pasoOrigen() {
  barraPedido('Nuevo pedido');
  const emp = datos.empresa();
  const cap = Number(emp.camion_capacidad_t) || 13;
  const sel = b.siloId ? getSilo(b.siloId) : null;

  pintarMapaOrigen();
  hoja(`
    <h2>¿De dónde traes la soya?</h2>
    <div class="ruta-box">
      <div class="ruta-fila"><span class="punto origen"></span>
        <input id="g-buscar" type="text" placeholder="Buscar silo" value="${esc(sel ? sel.nombre : b.busqueda)}" autocomplete="off">
      </div>
      <div class="ruta-fila"><span class="punto destino"></span>
        <div><b>${esc(S.destino.nombre)}</b> <span class="suave">· ${esc(S.destino.zona)}</span></div>
      </div>
    </div>
    <div class="lista" id="g-silos"></div>
    <div id="g-ton" ${sel ? '' : 'hidden'}>
      <h3>¿Cuántas toneladas?</h3>
      ${campoNumero({ id: 'g-toneladas', valor: b.toneladas, unidad: 'toneladas', decimal: true, min: 1, max: 500 })}
      <div class="chips">
        ${[1, 2, 3].map((k) => `<button class="chip-btn" data-ton="${k * cap}">${k * cap} t</button>`).join('')}
      </div>
      <button class="btn grande" id="g-seguir">Continuar</button>
    </div>`);

  const pintarLista = () => {
    const q = b.busqueda.trim().toLowerCase();
    const lista = S.silos.filter((s) => !q || `${s.nombre} ${s.zona}`.toLowerCase().includes(q));
    $('#g-silos').innerHTML = lista.length ? lista.map((s) => `
      <button class="item ${s.id === b.siloId ? 'on' : ''}" data-silo="${s.id}">
        <span class="item-ico">🌾</span>
        <span class="crece"><b>${esc(s.nombre)}</b><small>${esc(s.zona)} · ${num(kmMinimo(s))} km</small></span>
        ${s.ejemplo ? '<span class="tag">ejemplo</span>' : ''}
      </button>`).join('') : '<p class="suave centro">No encontramos ese silo.</p>';
    $$('[data-silo]').forEach((x) => (x.onclick = () => { b.siloId = x.dataset.silo; b.busqueda = ''; pasoOrigen(); }));
  };
  pintarLista();

  $('#g-buscar').oninput = (e) => { b.busqueda = e.target.value; if (b.siloId) { b.siloId = null; $('#g-ton').hidden = true; pintarMapaOrigen(); } pintarLista(); };
  $('#g-buscar').onfocus = (e) => { if (b.siloId) e.target.select(); };
  if (sel) {
    const inp = $('#g-toneladas');
    inp.oninput = () => { b.toneladas = inp.value; };
    $$('[data-ton]').forEach((x) => (x.onclick = () => { inp.value = x.dataset.ton; b.toneladas = x.dataset.ton; }));
    $('#g-seguir').onclick = () => {
      const t = valorNumero(inp);
      if (t < 1) { toast('Escribe cuántas toneladas necesitas.'); inp.focus(); return; }
      b.toneladas = String(t);
      b.paso = 'tipo';
      pedido();
    };
  }
}

function pintarMapaOrigen() {
  mapa.limpiar();
  mapa.silos(S.silos, b.siloId, (id) => { b.siloId = id; pasoOrigen(); });
  mapa.destino(S.destino);
  const sel = b.siloId ? getSilo(b.siloId) : null;
  if (sel) {
    mapa.rutas(sel.rutas.map((r, i) => ({ coords: r.coords, tipo: i === 0 ? 'inicial' : 'otra' })));
    mapa.encuadrar([[sel.lat, sel.lon], [S.destino.lat, S.destino.lon]]);
  } else {
    mapa.encuadrar([...S.silos.map((s) => [s.lat, s.lon]), [S.destino.lat, S.destino.lon]]);
  }
}

function pintarMapaRutas(silo, inicial, rutaB, conEstados) {
  mapa.limpiar();
  mapa.silos([silo], silo.id);
  mapa.destino(S.destino);
  mapa.rutas(conEstados.map(({ ruta, estado }) => ({
    coords: ruta.coords,
    tipo: ruta.id === inicial ? 'inicial' : ruta.id === rutaB ? 'b' : estado.nivel === 'cerrada' ? 'cerrada' : 'otra',
  })));
  const ev = [...new Map(conEstados.flatMap((x) => x.estado.eventos).map((e) => [`${e.lat},${e.lon}`, e])).values()];
  mapa.eventos(ev);
  mapa.encuadrar(silo.rutas.flatMap((r) => r.coords.map(([lon, lat]) => [lat, lon])));
}

function resumenPedidoHTML(silo) {
  return `<div class="resumen-mini"><b>${num(Number(b.toneladas))} t</b> · ${esc(silo.nombre)} → ${esc(S.destino.nombre)}</div>`;
}

function pasoTipo() {
  barraPedido('¿Cómo la traes?');
  const silo = getSilo(b.siloId);
  const t = Number(b.toneladas);
  const emp = datos.empresa();
  const conEstados = rutasConEstado(silo);
  const sug = costos.sugerirRutas(conEstados);
  pintarMapaRutas(silo, sug.inicial, sug.b, conEstados);

  if (!sug.inicial) {
    // Mostrar el problema que cierra TODAS las rutas (no el de una sola).
    const clave = (e) => `${e.codigo}|${e.lat}|${e.lon}`;
    const comun = conEstados[0].estado.eventos.find((e) => (e.codigo === 'd' || e.codigo === 'e')
      && conEstados.every((x) => x.estado.eventos.some((o) => clave(o) === clave(e))));
    const motivo = comun ? textoEvento(comun) : conEstados[0].estado.texto;
    hoja(`
      ${resumenPedidoHTML(silo)}
      <div class="alerta roja"><b>⛔ Hoy no se puede pasar</b><br>${esc(motivo)}. Ningún camión llega por ahora.</div>
      <p>Te conviene <b>pedir soya prestada a un molino vecino</b> hasta que se abra el camino.</p>
      <a class="btn grande" href="#/g/vecinos">🤝 Pedir a un vecino</a>`);
    return;
  }

  const propio = costos.costoPropio(S.cfg, emp, getRuta(sug.inicial), t);
  const ofertas = S.empresas.map((e) => ({ e, c: costos.costoAlquiler(S.cfg, e, t) })).sort((x, y) => x.c.total - y.c.total);
  const masBarato = ofertas[0];
  const conviene = propio.total <= masBarato.c.total ? 'propio' : 'alquiler';
  const ahorro = Math.abs(masBarato.c.total - propio.total);
  const minBolsa = Math.min(...S.empresas.map((e) => e.bs_por_bolsa));

  hoja(`
    ${resumenPedidoHTML(silo)}
    <h2>¿Cómo la traes?</h2>
    <button class="opcion ${conviene === 'propio' ? 'conviene' : ''}" data-tipo="propio">
      <span class="opcion-ico">🚚</span>
      <span class="crece"><b>Mi camión</b><small>${propio.viajes} ${propio.viajes === 1 ? 'viaje' : 'viajes'} · placa ${esc(emp.camion_placa)}</small></span>
      <span class="precio">${bs(propio.total)}</span>
      ${conviene === 'propio' ? '<span class="badge">Te conviene</span>' : ''}
    </button>
    <button class="opcion ${conviene === 'alquiler' ? 'conviene' : ''}" data-tipo="alquiler">
      <span class="opcion-ico">🏢</span>
      <span class="crece"><b>Alquilar camión</b><small>${S.empresas.length} empresas · desde ${num(minBolsa)} Bs por bolsa</small></span>
      <span class="precio"><small>desde</small> ${bs(masBarato.c.total)}</span>
      ${conviene === 'alquiler' ? '<span class="badge">Te conviene</span>' : ''}
    </button>
    <p class="ahorro">${conviene === 'propio' ? `Con tu camión ahorras <b>${bs(ahorro)}</b>` : `Alquilando ahorras <b>${bs(ahorro)}</b>`}</p>
    <p class="ayuda">Diésel a Bs ${num(S.cfg.diesel.precio_bs_litro, 2)} el litro (precio vigente desde ${esc(S.cfg.diesel.vigente_desde)}).</p>`);

  $$('[data-tipo]').forEach((x) => (x.onclick = () => {
    b.tipo = x.dataset.tipo;
    if (b.tipo === 'propio') { b.inicial = sug.inicial; b.rutaB = sug.b; b.paso = 'propio'; }
    else { b.empresaId = masBarato.e.id; b.paso = 'alquiler'; }
    pedido();
  }));
}

function pasoPropio() {
  barraPedido('Mi camión');
  const silo = getSilo(b.siloId);
  const t = Number(b.toneladas);
  const emp = datos.empresa();
  const conEstados = rutasConEstado(silo);
  const sug = costos.sugerirRutas(conEstados);
  pintarMapaRutas(silo, b.inicial, b.rutaB, conEstados);

  const rIni = getRuta(b.inicial);
  const c = costos.costoPropio(S.cfg, emp, rIni, t);
  const extra = b.rutaB ? costos.extraPlanB(S.cfg, emp, rIni, getRuta(b.rutaB)) : 0;

  hoja(`
    ${resumenPedidoHTML(silo)}
    <div class="fila2">
      <label class="campo">Placa
        <input id="g-placa" type="text" data-placa autocomplete="off" placeholder="1234ABC" value="${esc(b.placa)}">
      </label>
      <label class="campo">Chofer
        <input id="g-chofer" type="text" data-nombre autocomplete="off" placeholder="Nombre" value="${esc(b.chofer)}">
      </label>
    </div>
    <h3>Elige tus rutas</h3>
    <p class="ayuda">Te sugerimos la más barata que está libre. El <b>plan B</b> es por si pasa algo en el camino.</p>
    ${conEstados.map(({ ruta, estado }) => {
      const v = costos.viajePropio(S.cfg, emp, ruta);
      const cerrada = estado.nivel === 'cerrada';
      const clase = ruta.id === b.inicial ? 'es-inicial' : ruta.id === b.rutaB ? 'es-b' : '';
      return `
      <div class="ruta-card ${clase} ${cerrada ? 'apagada' : ''}">
        <div class="fila-entre"><b>${esc(ruta.nombre)}</b>${chipRuta(estado)}</div>
        <div class="suave">${num(ruta.km)} km · ${ruta.min} min · ${bs(v.total)} el viaje</div>
        ${estado.nivel !== 'libre' ? `<div class="aviso-ruta ${estado.nivel}">${esc(estado.texto)}</div>` : ''}
        ${ruta.id === sug.inicial ? '<span class="tag verde">Sugerida</span>' : ''}
        <div class="dos">
          <button class="pill ${ruta.id === b.inicial ? 'on-ini' : ''}" data-ini="${ruta.id}" ${cerrada ? 'disabled' : ''}>Ruta inicial</button>
          <button class="pill ${ruta.id === b.rutaB ? 'on-b' : ''}" data-b="${ruta.id}" ${cerrada ? 'disabled' : ''}>Plan B</button>
        </div>
      </div>`;
    }).join('')}
    <div class="total">
      <div><span>Total</span><small>${c.viajes} ${c.viajes === 1 ? 'viaje' : 'viajes'} × ${bs(c.porViaje)}</small></div>
      <b>${bs(c.total)}</b>
    </div>
    ${b.rutaB ? `<p class="ayuda">Si el chofer usa el plan B en un viaje, sube <b>${bs(extra)}</b> (más km y el chofer cobra doble).</p>` : '<p class="ayuda">Sin plan B: si se cierra el camino, el chofer tendrá que esperar.</p>'}
    <button class="btn grande" id="g-enviar">Enviar ruta al chofer</button>`);

  $('#g-placa').oninput = (e) => { b.placa = e.target.value; };
  $('#g-chofer').oninput = (e) => { b.chofer = e.target.value; };
  $$('[data-ini]').forEach((x) => (x.onclick = () => {
    const id = x.dataset.ini;
    if (id === b.rutaB) b.rutaB = b.inicial;
    b.inicial = id;
    pasoPropio();
  }));
  $$('[data-b]').forEach((x) => (x.onclick = () => {
    const id = x.dataset.b;
    if (id === b.inicial) { b.inicial = b.rutaB || b.inicial; b.rutaB = b.rutaB ? id : null; }
    else b.rutaB = b.rutaB === id ? null : id;
    pasoPropio();
  }));
  $('#g-enviar').onclick = () => enviarPropio(silo, t, c.total);
}

function enviarPropio(silo, t, total) {
  const placa = b.placa.trim();
  const chofer = b.chofer.trim();
  if (!/^\d{3,4}[A-Z]{3}$/.test(placa)) { toast('Revisa la placa: 3 o 4 números y 3 letras (ej.: 1234ABC).'); $('#g-placa').focus(); return; }
  if (chofer.length < 2) { toast('Escribe el nombre del chofer.'); $('#g-chofer').focus(); return; }
  const emp = datos.empresa();
  datos.guardarEmpresa({ ...emp, camion_placa: placa, chofer_nombre: chofer });
  const p = datos.crearPedido({
    siloId: silo.id, toneladas: t, tipo: 'propio', placa, chofer, telefono: emp.chofer_telefono,
    rutaInicial: b.inicial, rutaB: b.rutaB, costo: Math.round(total),
  });
  datos.avisar('chofer', `Nuevo viaje: ${num(t)} t de soya, de ${silo.nombre} a ${S.destino.nombre}.`, { tipo: 'nuevo', pedidoId: p.id });
  b.pedidoId = p.id;
  b.paso = 'listo';
  pedido();
}

function pasoAlquiler() {
  barraPedido('Alquilar camión');
  const silo = getSilo(b.siloId);
  const t = Number(b.toneladas);
  const conEstados = rutasConEstado(silo);
  const sug = costos.sugerirRutas(conEstados);
  pintarMapaRutas(silo, sug.inicial, null, conEstados);
  const ofertas = S.empresas.map((e) => ({ e, c: costos.costoAlquiler(S.cfg, e, t) })).sort((x, y) => x.c.total - y.c.total);

  hoja(`
    ${resumenPedidoHTML(silo)}
    <h2>Elige una empresa</h2>
    <p class="ayuda">Cobran por bolsa de ${S.cfg.kg_por_bolsa} kg. Tu pedido son <b>${ofertas[0].c.bolsas} bolsas</b>.</p>
    ${ofertas.map(({ e, c }, i) => `
      <button class="opcion empresa ${e.id === b.empresaId ? 'elegida' : ''}" data-emp="${e.id}">
        <span class="opcion-ico">🏢</span>
        <span class="crece">
          <b>${esc(e.nombre)}</b>
          <small>⭐ ${num(e.estrellas)} · llega en ${e.llega_en_h} h · hasta ${e.capacidad_t} t</small>
          <small>${num(e.bs_por_bolsa)} Bs × ${c.bolsas} bolsas${c.viajes > 1 ? ` · ${c.viajes} viajes` : ''}</small>
        </span>
        <span class="precio">${bs(c.total)}</span>
        ${i === 0 ? '<span class="badge">Más barato</span>' : ''}
      </button>`).join('')}
    <p class="ayuda centro">Empresas de ejemplo.</p>
    <button class="btn grande" id="g-alquilar">Pedir a ${esc(empresaAlquiler(b.empresaId).nombre)}</button>`);

  $$('[data-emp]').forEach((x) => (x.onclick = () => { b.empresaId = x.dataset.emp; pasoAlquiler(); }));
  $('#g-alquilar').onclick = () => {
    const e = empresaAlquiler(b.empresaId);
    const c = costos.costoAlquiler(S.cfg, e, t);
    const p = datos.crearPedido({ siloId: silo.id, toneladas: t, tipo: 'alquiler', empresaId: e.id, bolsas: c.bolsas, rutaInicial: sug.inicial, costo: Math.round(c.total) });
    b.pedidoId = p.id;
    b.paso = 'listo';
    pedido();
  };
}

function pasoListo() {
  arriba({ rol: ROL });
  const p = datos.pedido(b.pedidoId);
  const silo = getSilo(p.siloId);
  let texto, tel, titulo, sub;
  if (p.tipo === 'propio') {
    texto = msj.textoViajeChofer(p, silo, S.destino, getRuta(p.rutaInicial), getRuta(p.rutaB));
    tel = p.telefono;
    titulo = 'Ruta enviada';
    sub = `${esc(p.chofer)} ya puede ver el viaje en su app.`;
  } else {
    const e = empresaAlquiler(p.empresaId);
    texto = msj.textoAlquiler(p, silo, S.destino, e);
    tel = e.telefono;
    titulo = 'Pedido listo';
    sub = `Confirma con ${esc(e.nombre)} por WhatsApp.`;
  }
  hoja(`
    <div class="listo">
      <div class="listo-ico">✅</div>
      <h2>${titulo}</h2>
      <p>${sub}</p>
      <div class="resumen-mini"><b>${num(p.toneladas)} t</b> · ${esc(silo.nombre)} → ${esc(S.destino.nombre)} · <b>${bs(p.costo)}</b></div>
    </div>
    <a class="btn grande wa" href="${msj.enlaceWhatsApp(texto, tel)}" target="_blank" rel="noopener">${p.tipo === 'propio' ? 'Mandar también por WhatsApp' : 'Escribir por WhatsApp'}</a>
    <a class="btn grande sec" href="#/g/inicio">Volver al inicio</a>`);
  b = null;
}

// ======================= MIS PEDIDOS =======================

export function historial() {
  arriba({ atras: 'g/inicio', titulo: 'Mis pedidos', rol: ROL });
  mapa.limpiar();
  const lista = datos.pedidos();
  const totalT = lista.reduce((s, p) => s + Number(p.toneladas), 0);
  const totalBs = lista.reduce((s, p) => s + Number(p.costoActual ?? p.costo), 0);

  hoja(`
    ${lista.length ? `
    <div class="resumen3">
      <div><b>${lista.length}</b><small>${lista.length === 1 ? 'pedido' : 'pedidos'}</small></div>
      <div><b>${num(totalT)} t</b><small>de soya</small></div>
      <div><b>${bs(totalBs)}</b><small>gastado</small></div>
    </div>
    ${lista.map(tarjetaHistorial).join('')}
    <button class="btn chico peligro" id="g-borrar">Borrar historial</button>` : `
    <div class="vacio">
      <div class="vacio-ico">📒</div>
      <p><b>Todavía no hiciste pedidos</b></p>
      <p class="suave">Aquí vas a ver cada pedido, cuánto costó y qué pasó en el camino.</p>
      <a class="btn grande" href="#/g/pedido">Hacer mi primer pedido</a>
    </div>`}`, { completa: true });

  $$('[data-llego]').forEach((x) => (x.onclick = () => {
    datos.cambiarPedido(x.dataset.llego, { estado: 'entregado' }, 'Llegó la soya');
    toast('¡Listo! Pedido marcado como entregado.');
    historial();
  }));
  const borrar = $('#g-borrar');
  if (borrar) borrar.onclick = () => {
    if (confirm('¿Borrar todos los pedidos de este celular? No se puede deshacer.')) { datos.borrarPedidos(); historial(); }
  };
}

function tarjetaHistorial(p) {
  const s = getSilo(p.siloId);
  const quien = p.tipo === 'propio'
    ? `🚚 Mi camión · ${esc(p.chofer)} · ${esc(p.placa)}`
    : `🏢 Alquilado · ${esc(empresaAlquiler(p.empresaId)?.nombre || '')}`;
  const extra = (p.costoActual ?? p.costo) - p.costo;
  return `
    <div class="tarjeta ped">
      <div class="ped-ico ${p.estado}">${iconoPedido(p.estado)}</div>
      <div class="crece">
        <div class="fila-entre"><b>${num(p.toneladas)} t de soya</b>${chipPedido(p.estado)}</div>
        <div>${esc(s?.nombre)} → ${esc(S.destino.nombre)}</div>
        <div class="suave">${quien}</div>
        <div class="ped-precio">${bs(p.costoActual ?? p.costo)}</div>
        ${extra > 0 ? `<div class="aviso-ruta precaucion">Usó el plan B: +${bs(extra)}</div>` : ''}
        <details>
          <summary>¿Qué pasó?</summary>
          <ol class="linea">${(p.historia || []).map((h) => `<li><b>${esc(h.texto)}</b><small>${fecha(h.fecha)}</small></li>`).join('')}</ol>
        </details>
        ${p.tipo === 'alquiler' && p.estado !== 'entregado' ? `<button class="btn chico" data-llego="${p.id}">Ya llegó ✅</button>` : ''}
      </div>
    </div>`;
}

// ======================= VECINOS =======================

export function vecinos() {
  arriba({ atras: 'g/inicio', titulo: 'Molinos vecinos', rol: ROL });
  mapa.limpiar();
  mapa.destino(S.destino);
  const saldos = molinos.saldos();
  const lista = molinos.prestamos();
  const nombre = (id) => S.molinos.find((m) => m.id === id)?.nombre || '';

  hoja(`
    <p class="ayuda">Cuando el camino se cierra, pide soya prestada a un vecino.</p>
    ${S.molinos.map((m) => {
      const s = saldos[m.id] || 0;
      const saldo = s > 0 ? `<span class="chip naranja">Le debo ${num(s)} t</span>` : s < 0 ? `<span class="chip verde">Me debe ${num(-s)} t</span>` : '<span class="chip gris">Al día</span>';
      return `
      <div class="tarjeta">
        <div class="fila-entre"><b>${esc(m.nombre)}</b>${saldo}</div>
        <div class="suave">${esc(m.zona)} · tiene unas ${m.stock_t_aprox} t</div>
        ${campoNumero({ id: `v-${m.id}`, valor: '10', unidad: 'toneladas', decimal: true, min: 1, max: 500 })}
        <div class="dos">
          <a class="btn wa" data-pedir="${m.id}" href="#" rel="noopener">Pedir por WhatsApp</a>
          <button class="btn sec" data-recibi="${m.id}">Me prestó</button>
          <button class="btn sec" data-preste="${m.id}">Le presté</button>
        </div>
      </div>`;
    }).join('')}
    <h3>Préstamos</h3>
    ${lista.length ? lista.map((p) => `
      <div class="tarjeta fila-entre">
        <div><b>${p.tipo === 'recibido' ? 'Me prestó' : 'Le presté'} ${num(p.toneladas)} t</b><div class="suave">${esc(nombre(p.molinoId))} · ${fecha(p.fecha)}</div></div>
        ${p.devuelto ? '<span class="chip gris">Devuelto</span>' : `<button class="btn chico sec" data-dev="${p.id}">Devuelto</button>`}
      </div>`).join('') : '<p class="suave">Sin préstamos todavía.</p>'}
    <p class="ayuda centro">Molinos de ejemplo.</p>`, { completa: true });

  const ton = (id) => valorNumero($(`#v-${id}`));
  $$('[data-pedir]').forEach((x) => (x.onclick = (e) => {
    const m = S.molinos.find((y) => y.id === x.dataset.pedir);
    const t = ton(m.id);
    if (!t) { e.preventDefault(); toast('Escribe cuántas toneladas.'); return; }
    x.href = msj.enlaceWhatsApp(msj.textoPrestamo(m, num(t)), m.telefono);
    x.target = '_blank';
  }));
  $$('[data-recibi]').forEach((x) => (x.onclick = () => { const t = ton(x.dataset.recibi); if (!t) return toast('Escribe cuántas toneladas.'); molinos.registrar(x.dataset.recibi, t, 'recibido'); toast('Anotado.'); vecinos(); }));
  $$('[data-preste]').forEach((x) => (x.onclick = () => { const t = ton(x.dataset.preste); if (!t) return toast('Escribe cuántas toneladas.'); molinos.registrar(x.dataset.preste, t, 'dado'); toast('Anotado.'); vecinos(); }));
  $$('[data-dev]').forEach((x) => (x.onclick = () => { molinos.devolver(x.dataset.dev); vecinos(); }));
}

// ======================= MI EMPRESA =======================

export function empresa() {
  arriba({ atras: 'g/inicio', titulo: 'Mi empresa', rol: ROL });
  mapa.limpiar();
  const e = datos.empresa();
  hoja(`
    <label class="campo">Nombre de la empresa
      <input id="e-nombre" type="text" maxlength="40" value="${esc(e.nombre)}">
    </label>
    <h3>🚚 Mi camión</h3>
    <div class="fila2">
      <label class="campo">Placa<input id="e-placa" type="text" data-placa placeholder="1234ABC" value="${esc(e.camion_placa)}"></label>
      <label class="campo">Capacidad${campoNumero({ id: 'e-cap', valor: e.camion_capacidad_t, unidad: 't', decimal: true, min: 1, max: 60 })}</label>
    </div>
    <h3>👤 Mi chofer</h3>
    <div class="fila2">
      <label class="campo">Nombre<input id="e-chofer" type="text" data-nombre value="${esc(e.chofer_nombre)}"></label>
      <label class="campo">Celular<input id="e-tel" type="text" inputmode="numeric" data-tel placeholder="70000000" value="${esc(e.chofer_telefono)}"></label>
    </div>
    <div class="fila2">
      <label class="campo">Pago por viaje${campoNumero({ id: 'e-pago', valor: e.chofer_pago_bs, unidad: 'Bs', min: 0, max: 5000 })}</label>
      <label class="campo">Peaje por viaje${campoNumero({ id: 'e-peaje', valor: e.peaje_bs, unidad: 'Bs', min: 0, max: 1000 })}</label>
    </div>
    <div class="fijo">⛽ Diésel: <b>Bs ${num(S.cfg.diesel.precio_bs_litro, 2)} el litro</b><small>Precio vigente desde ${esc(S.cfg.diesel.vigente_desde)} · ${esc(S.cfg.diesel.fuente)}</small></div>
    <button class="btn grande" id="e-guardar">Guardar</button>
    <button class="btn grande sec" id="e-salir">Cerrar sesión</button>`, { completa: true });

  $('#e-guardar').onclick = () => {
    const placa = $('#e-placa').value.trim();
    const tel = $('#e-tel').value.trim();
    if (placa && !/^\d{3,4}[A-Z]{3}$/.test(placa)) return toast('Revisa la placa: 3 o 4 números y 3 letras (ej.: 1234ABC).');
    if (tel && tel.length !== 8) return toast('El celular tiene que tener 8 números.');
    if (valorNumero($('#e-cap')) < 1) return toast('La capacidad tiene que ser de al menos 1 tonelada.');
    datos.guardarEmpresa({
      ...e,
      nombre: $('#e-nombre').value.trim() || e.nombre,
      camion_placa: placa,
      camion_capacidad_t: valorNumero($('#e-cap')),
      chofer_nombre: $('#e-chofer').value.trim(),
      chofer_telefono: tel,
      chofer_pago_bs: valorNumero($('#e-pago')),
      peaje_bs: valorNumero($('#e-peaje')),
    });
    toast('Guardado.');
  };
  $('#e-salir').onclick = () => ir('salir');
}

// ======================= AVISOS =======================

export function avisos() {
  const lista = datos.avisos(ROL);
  datos.marcarLeidos(ROL);
  arriba({ atras: 'g/inicio', titulo: 'Avisos', rol: ROL });
  mapa.limpiar();
  hoja(listaAvisos(lista), { completa: true });
}

export function listaAvisos(lista) {
  if (!lista.length) return '<div class="vacio"><div class="vacio-ico">🔔</div><p class="suave">No tienes avisos.</p></div>';
  const ico = { cambio: '↪️', nuevo: '🚚', llego: '✅', salio: '🛣️', info: 'ℹ️' };
  return lista.map((a) => `
    <div class="tarjeta aviso ${a.leido ? '' : 'nuevo'}">
      <span class="aviso-ico">${ico[a.tipo] || 'ℹ️'}</span>
      <div class="crece"><div>${esc(a.texto)}</div><small class="suave">${hace(a.fecha)}</small></div>
    </div>`).join('');
}
