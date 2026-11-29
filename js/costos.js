// Cálculo de costos. Funciones puras: no tocan la pantalla ni el storage.
// cfg = data/config.json · emp = datos de Mi empresa · ruta = { km, ... }

/** Diésel de un viaje ida y vuelta por esa ruta, con el precio fijo del diésel. */
export function dieselViaje(cfg, km) {
  return km * 2 * cfg.consumo_l_km * cfg.diesel.precio_bs_litro;
}

/** Costo de UN viaje del camión propio. Con plan B, el chofer cobra el doble. */
export function viajePropio(cfg, emp, ruta, planB = false) {
  const diesel = dieselViaje(cfg, ruta.km);
  const chofer = Number(emp.chofer_pago_bs) * (planB ? cfg.multiplicador_chofer_plan_b : 1);
  const peaje = Number(emp.peaje_bs);
  return { diesel, chofer, peaje, total: diesel + chofer + peaje };
}

export function viajesNecesarios(toneladas, capacidad) {
  return Math.max(1, Math.ceil(toneladas / Math.max(1, capacidad)));
}

export function costoPropio(cfg, emp, ruta, toneladas) {
  const viajes = viajesNecesarios(toneladas, Number(emp.camion_capacidad_t));
  const v = viajePropio(cfg, emp, ruta);
  return { viajes, porViaje: v.total, total: viajes * v.total };
}

/** Cuánto sube el pedido si en un viaje el chofer pasa de la ruta inicial al plan B. */
export function extraPlanB(cfg, emp, rutaInicial, rutaB) {
  return viajePropio(cfg, emp, rutaB, true).total - viajePropio(cfg, emp, rutaInicial).total;
}

export function bolsas(cfg, toneladas) {
  return Math.ceil((toneladas * 1000) / cfg.kg_por_bolsa);
}

export function costoAlquiler(cfg, empresa, toneladas) {
  const b = bolsas(cfg, toneladas);
  return { bolsas: b, viajes: viajesNecesarios(toneladas, empresa.capacidad_t), total: b * empresa.bs_por_bolsa };
}

/**
 * Ordena las rutas para sugerir: primero las abiertas (libre antes que precaución), luego por km.
 * Devuelve { inicial, b } con ids (b puede ser null). Si todas están cerradas, ambos null.
 */
export function sugerirRutas(rutasConEstado) {
  const peso = { libre: 0, precaucion: 1, cerrada: 9 };
  const abiertas = rutasConEstado
    .filter((x) => x.estado.nivel !== 'cerrada')
    .sort((a, b) => peso[a.estado.nivel] - peso[b.estado.nivel] || a.ruta.km - b.ruta.km);
  return { inicial: abiertas[0]?.ruta.id || null, b: abiertas[1]?.ruta.id || null };
}
