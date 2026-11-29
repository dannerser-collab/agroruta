// Vista 1: inicio de sesión del gerente o del chofer (demo, sin servidor).
// La primera vez, el PIN queda guardado en este dispositivo.
import * as st from './storage.js';
import { $, $$ } from './ui.js';

let rol = 'gerente';

function huella(texto) {
  // Hash simple (djb2): suficiente para una demo sin servidor; no es seguridad real.
  let h = 5381;
  for (const c of texto) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

export function render(alEntrar) {
  $('#hoja').hidden = true;
  $('#arriba').hidden = true;
  const el = $('#login');
  el.hidden = false;
  el.innerHTML = `
    <div class="login-caja">
      <div class="login-logo">
        <img src="icons/icon.svg" alt="">
        <h1>AgroRuta</h1>
        <p>Trae tu soya a tiempo y sin gastar de más</p>
      </div>
      <div class="roles">
        <button class="rol ${rol === 'gerente' ? 'on' : ''}" data-rol="gerente">
          <span class="rol-ico">🏭</span><b>Soy gerente</b><small>Hago los pedidos</small>
        </button>
        <button class="rol ${rol === 'chofer' ? 'on' : ''}" data-rol="chofer">
          <span class="rol-ico">🚚</span><b>Soy chofer</b><small>Llevo la carga</small>
        </button>
      </div>
      <label class="campo">Tu nombre
        <input id="l-nombre" type="text" data-nombre autocomplete="name" placeholder="Ej.: María">
      </label>
      <label class="campo">PIN de 4 números
        <input id="l-pin" type="password" inputmode="numeric" data-pin autocomplete="off" placeholder="••••">
      </label>
      <p class="error" id="l-error" hidden></p>
      <button class="btn grande" id="l-entrar">Entrar</button>
      <p class="ayuda centro">La primera vez, el PIN que pongas queda guardado en este celular.</p>
      <p class="ayuda centro"><a href="presentacion.html">Ver la presentación del proyecto</a></p>
    </div>`;

  $$('[data-rol]', el).forEach((b) => (b.onclick = () => {
    rol = b.dataset.rol;
    $$('[data-rol]', el).forEach((x) => x.classList.toggle('on', x === b));
  }));

  $('#l-entrar').onclick = () => {
    const nombre = $('#l-nombre').value.trim();
    const pin = $('#l-pin').value;
    const error = (t) => { $('#l-error').textContent = t; $('#l-error').hidden = false; };
    if (nombre.length < 2) return error('Escribe tu nombre.');
    if (!/^\d{4}$/.test(pin)) return error('El PIN tiene que tener 4 números.');
    const cuentas = st.leer('cuentas', {});
    const clave = `${rol}:${nombre.toLowerCase()}`;
    if (cuentas[clave] && cuentas[clave] !== huella(pin)) return error('PIN incorrecto.');
    if (!cuentas[clave]) st.guardar('cuentas', { ...cuentas, [clave]: huella(pin) });
    st.sesion.guardar({ rol, nombre });
    el.hidden = true;
    alEntrar(rol);
  };
  $('#l-pin').onkeydown = (e) => { if (e.key === 'Enter') $('#l-entrar').click(); };
}
