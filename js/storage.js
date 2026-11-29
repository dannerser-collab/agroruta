// Persistencia local (funciona sin internet). Datos compartidos en localStorage.
// La sesión va en sessionStorage: así una pestaña puede ser el gerente y otra el chofer.
const PREFIJO = 'agro:';

export function leer(clave, porDefecto) {
  try {
    const v = localStorage.getItem(PREFIJO + clave);
    return v === null ? porDefecto : JSON.parse(v);
  } catch {
    return porDefecto;
  }
}

export function guardar(clave, valor) {
  localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
}

export function borrar(clave) {
  localStorage.removeItem(PREFIJO + clave);
}

export function nuevoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Agrega al inicio de una lista y devuelve el ítem creado. */
export function agregar(clave, item) {
  const nuevo = { id: nuevoId(), fecha: new Date().toISOString(), ...item };
  guardar(clave, [nuevo, ...leer(clave, [])]);
  return nuevo;
}

export function actualizar(clave, id, cambios) {
  const lista = leer(clave, []).map((x) => (x.id === id ? { ...x, ...cambios } : x));
  guardar(clave, lista);
  return lista.find((x) => x.id === id);
}

export function esDeLaApp(claveStorage) {
  return typeof claveStorage === 'string' && claveStorage.startsWith(PREFIJO);
}

export const sesion = {
  leer() {
    try { return JSON.parse(sessionStorage.getItem(PREFIJO + 'sesion')); } catch { return null; }
  },
  guardar(s) { sessionStorage.setItem(PREFIJO + 'sesion', JSON.stringify(s)); },
  cerrar() { sessionStorage.removeItem(PREFIJO + 'sesion'); },
};
