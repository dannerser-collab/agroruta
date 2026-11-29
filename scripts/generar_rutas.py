#!/usr/bin/env python3
"""Genera data/rutas.json: hasta 3 rutas por carretera de cada silo a Mi molino.

Usa el servidor público de OSRM (datos de OpenStreetMap):
- la ruta más rápida y las alternativas que devuelve OSRM, y
- rutas forzadas por los puntos de `desvios` de data/silos.json.
Solo se guarda una alternativa si DE VERDAD se separa de las demás (al menos 2,5 km en algún
tramo, en ambos sentidos: no vale la principal con una vuelta de ida y regreso) y si no es
mucho más larga (máximo 35 % más que la principal).

Ojo: según OpenStreetMap, entre La Guardia, El Torno y Jorochito hay UNA sola carretera.
Las alternativas sirven para esquivar problemas antes de La Guardia (ciudad y accesos).

Uso:
    python scripts/generar_rutas.py
"""

import json
import math
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
OSRM = "https://router.project-osrm.org/route/v1/driving/"
MAX_RUTAS = 3
SEPARACION_KM = 2.5
LARGO_MAX = 1.35


def pedir(puntos, alternativas=False):
    coords = ";".join(f"{p['lon']},{p['lat']}" for p in puntos)
    url = f"{OSRM}{coords}?overview=full&geometries=geojson&steps=true&alternatives={'true' if alternativas else 'false'}"
    req = urllib.request.Request(url, headers={"User-Agent": "hackathon-prototype"})
    with urllib.request.urlopen(req, timeout=60) as r:
        datos = json.load(r)
    time.sleep(1)  # respetar el servidor público
    if datos.get("code") != "Ok":
        raise RuntimeError(datos.get("message", "OSRM falló"))
    return datos["routes"]


def km_punto_linea(lat, lon, linea):
    k = 111.32
    cos = math.cos(math.radians(lat))
    px, py = lon * k * cos, lat * k
    mejor = float("inf")
    for (lon1, lat1), (lon2, lat2) in zip(linea, linea[1:]):
        ax, ay, bx, by = lon1 * k * cos, lat1 * k, lon2 * k * cos, lat2 * k
        dx, dy = bx - ax, by - ay
        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1)))
        mejor = min(mejor, math.hypot(px - (ax + t * dx), py - (ay + t * dy)))
    return mejor


def separacion(a, b):
    """Cuánto se aleja la línea a de la línea b (km, máximo), muestreando cada 5 puntos."""
    return max(km_punto_linea(lat, lon, b) for lon, lat in a[::5])


def distinta(r, otras):
    ca = r["geometry"]["coordinates"]
    for o in otras:
        cb = o["geometry"]["coordinates"]
        if separacion(ca, cb) < SEPARACION_KM or separacion(cb, ca) < SEPARACION_KM:
            return False
    return True


def calles(ruta):
    km = defaultdict(float)
    for tramo in ruta["legs"]:
        for paso in tramo["steps"]:
            nombre = paso.get("name") or paso.get("ref") or ""
            if nombre:
                km[nombre] += paso["distance"]
    return km


def main():
    entrada = json.loads((DATA / "silos.json").read_text(encoding="utf-8"))
    destino = entrada["destino"]
    salida = {"destino": destino, "silos": []}

    for silo in entrada["silos"]:
        candidatas = pedir([silo, destino], alternativas=True)
        principal = candidatas[0]
        for d in entrada.get("desvios", []):
            try:
                r = pedir([silo, d, destino])[0]
                r["_via"] = d["nombre"]
                candidatas.append(r)
            except Exception as e:  # noqa: BLE001
                print(f"  sin ruta por {d['nombre']}: {e}")

        elegidas = [principal]
        for r in sorted(candidatas[1:], key=lambda r: r["duration"]):
            if len(elegidas) >= MAX_RUTAS:
                break
            if r["distance"] > principal["distance"] * LARGO_MAX:
                continue
            if distinta(r, elegidas):
                elegidas.append(r)

        todas = [calles(r) for r in elegidas]
        rutas = []
        for i, (r, c) in enumerate(zip(elegidas, todas)):
            otras = set().union(*(set(o) for j, o in enumerate(todas) if j != i)) if len(todas) > 1 else set()
            propias = sorted(((v, k) for k, v in c.items() if k not in otras), reverse=True)
            if i == 0:
                nombre = "Ruta principal"
            elif propias:
                nombre = f"Por {propias[0][1]}"
            else:
                nombre = f"Por {r.get('_via', 'otra vía')}"
            rutas.append({
                "id": f"{silo['id']}-{i + 1}",
                "nombre": nombre,
                "km": round(r["distance"] / 1000, 1),
                "min": round(r["duration"] / 60),
                "coords": [[round(x, 5), round(y, 5)] for x, y in r["geometry"]["coordinates"]],
            })
        salida["silos"].append({**silo, "rutas": rutas})
        print(f"{silo['nombre']}: " + " | ".join(f"{r['nombre']} {r['km']} km {r['min']} min" for r in rutas))

    (DATA / "rutas.json").write_text(json.dumps(salida, ensure_ascii=False) + "\n", encoding="utf-8")
    print("OK: data/rutas.json")


if __name__ == "__main__":
    main()
