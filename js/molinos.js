// Préstamos de soya entre molinos vecinos.
// { id, fecha, molinoId, toneladas, tipo: 'recibido' | 'dado', devuelto }
import * as st from './storage.js';

export function prestamos() {
  return st.leer('prestamos', []);
}

export function registrar(molinoId, toneladas, tipo) {
  return st.agregar('prestamos', { molinoId, toneladas: Number(toneladas), tipo, devuelto: false });
}

export function devolver(id) {
  return st.actualizar('prestamos', id, { devuelto: true, fechaDevuelto: new Date().toISOString() });
}

/** Saldo por molino en t: positivo = le debo; negativo = me debe. */
export function saldos(lista = prestamos()) {
  const s = {};
  for (const p of lista) {
    if (p.devuelto) continue;
    s[p.molinoId] = (s[p.molinoId] || 0) + (p.tipo === 'recibido' ? p.toneladas : -p.toneladas);
  }
  return s;
}
