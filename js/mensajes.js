// Enlaces para WhatsApp, SMS y Google Maps. WhatsApp guarda el mensaje y lo manda
// cuando vuelve la señal; el SMS sirve con señal débil.

export function enlaceWhatsApp(texto, telefono = '') {
  const tel = String(telefono).replace(/\D/g, '');
  const conPais = tel.length === 8 ? `591${tel}` : tel;
  return `https://wa.me/${conPais}?text=${encodeURIComponent(texto)}`;
}

export function enlaceSMS(texto, telefono = '') {
  return `sms:${String(telefono).replace(/\D/g, '')}?&body=${encodeURIComponent(texto)}`;
}

/**
 * Abre la ruta en la app de Google Maps, pasando por 3 puntos de nuestra ruta para que
 * siga el mismo camino. Si el chofer descargó la zona en Google Maps, funciona sin internet.
 */
export function enlaceGoogleMaps(ruta) {
  const c = ruta.coords;
  const p = ([lon, lat]) => `${lat},${lon}`;
  const medios = [0.25, 0.5, 0.75].map((f) => p(c[Math.floor(f * (c.length - 1))]));
  const q = new URLSearchParams({
    api: '1',
    origin: p(c[0]),
    destination: p(c[c.length - 1]),
    waypoints: medios.join('|'),
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${q}`;
}

export function textoViajeChofer(p, silo, destino, rutaInicial, rutaB) {
  return [
    `🚚 Nuevo viaje: ${p.toneladas} t de soya`,
    `De: ${silo.nombre} (${silo.zona})`,
    `A: ${destino.nombre} (${destino.zona})`,
    `Ruta: ${rutaInicial.nombre} (${rutaInicial.km} km)`,
    rutaB ? `Plan B: ${rutaB.nombre} (${rutaB.km} km)` : '',
    `Mapa: ${enlaceGoogleMaps(rutaInicial)}`,
  ].filter(Boolean).join('\n');
}

export function textoAlquiler(p, silo, destino, empresa) {
  return [
    `Hola, ${empresa.nombre}. Quiero alquilar transporte:`,
    `${p.toneladas} t de soya (${p.bolsas} bolsas de 50 kg)`,
    `De: ${silo.nombre} (${silo.zona}) a ${destino.nombre} (${destino.zona})`,
    `Precio: ${empresa.bs_por_bolsa} Bs por bolsa. ¿Cuándo pueden?`,
  ].join('\n');
}

export function textoCambioRuta(chofer, ruta, motivo) {
  return `⚠️ ${chofer} cambió de ruta: ahora va ${ruta.nombre} (${ruta.km} km). Motivo: ${motivo}.`;
}

export function textoPrestamo(molino, toneladas) {
  return `Hola, ${molino.nombre}. ¿Me podrías prestar ${toneladas} t de soya? El camino está complicado. Te la devuelvo apenas se normalice. ¡Gracias!`;
}
