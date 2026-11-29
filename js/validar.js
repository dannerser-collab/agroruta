// Control de lo que se escribe en los campos. Se activa con atributos data-*:
//   data-num="entero" | "decimal"   solo números (sin signo menos); data-max, data-min
//   data-placa                       placa boliviana: letras y números en mayúscula, máx. 7
//   data-tel                         teléfono: 8 números
//   data-pin                         PIN: 4 números
//   data-nombre                      letras y espacios, máx. 40

function limpiar(el) {
  const v = el.value;
  let n = v;
  if (el.dataset.num === 'entero') {
    n = v.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  } else if (el.dataset.num === 'decimal') {
    n = v.replace(',', '.').replace(/[^\d.]/g, '');
    const [ent, ...resto] = n.split('.');
    n = resto.length ? `${ent}.${resto.join('').slice(0, 1)}` : ent;
    n = n.replace(/^0+(?=\d)/, '');
  } else if ('placa' in el.dataset) {
    n = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  } else if ('tel' in el.dataset) {
    n = v.replace(/\D/g, '').slice(0, 8);
  } else if ('pin' in el.dataset) {
    n = v.replace(/\D/g, '').slice(0, 4);
  } else if ('nombre' in el.dataset) {
    n = v.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü ]/g, '').replace(/\s{2,}/g, ' ').slice(0, 40);
  }
  if (el.dataset.num && el.dataset.max && n !== '' && Number(n) > Number(el.dataset.max)) {
    n = el.dataset.max;
  }
  if (n !== v) el.value = n;
}

function alSalir(el) {
  if (el.dataset.num && el.dataset.min && el.value !== '' && Number(el.value) < Number(el.dataset.min)) {
    el.value = el.dataset.min;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

const SELECTOR = '[data-num],[data-placa],[data-tel],[data-pin],[data-nombre]';

export function activarValidacion() {
  document.addEventListener('input', (e) => { if (e.target.matches?.(SELECTOR)) limpiar(e.target); }, true);
  document.addEventListener('blur', (e) => { if (e.target.matches?.(SELECTOR)) alSalir(e.target); }, true);
  document.addEventListener('keydown', (e) => {
    if (e.target.matches?.('[data-num]') && ['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
  }, true);
}

/** Lee un campo numérico como número (0 si está vacío). */
export function valorNumero(el) {
  const n = Number(String(el?.value ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
