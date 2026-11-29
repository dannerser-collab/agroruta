#!/usr/bin/env python3
"""Genera data/abc_snapshot.json (respaldo offline) a partir de data.csv de
mauforonda/transitabilidad-bolivia (datos de la ABC).

Guarda los eventos activos (sin fecha_fin) a menos de 40 km de alguna ruta de
data/rutas.json. Los eventos con coordenada (0, 0) se ubican en el inicio de su
tramo si el tramo está en data/tramos_ruta.json. La app decide en el navegador
qué eventos tocan cada ruta.

Uso:
    python scripts/preparar_abc.py               # descarga data.csv (16 MB)
    python scripts/preparar_abc.py ruta/data.csv # usa un CSV ya descargado
"""

import csv
import io
import json
import math
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
CONFIG = json.loads((DATA / "config.json").read_text(encoding="utf-8"))
TRAMOS = json.loads((DATA / "tramos_ruta.json").read_text(encoding="utf-8"))["tramos"]
RUTAS = json.loads((DATA / "rutas.json").read_text(encoding="utf-8"))
LINEAS = [r["coords"] for s in RUTAS["silos"] for r in s["rutas"]]
RADIO_CERCANO_KM = 40


def leer_csv():
    if len(sys.argv) > 1:
        crudo = Path(sys.argv[1]).read_bytes()
    else:
        print("Descargando data.csv ...")
        with urllib.request.urlopen(CONFIG["abc"]["csv_url"], timeout=120) as r:
            crudo = r.read()
    return list(csv.DictReader(io.StringIO(crudo.decode("utf-8")))), len(crudo)


def km_a_linea(lat, lon, linea):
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


def main():
    filas, csv_bytes = leer_csv()
    ultima = max(f["fecha_consulta"] for f in filas)
    activos = []
    for f in filas:
        if f["fecha_fin"]:
            continue
        lat, lon = float(f["latitud"] or 0), float(f["longitud"] or 0)
        tramo = next((t for t in TRAMOS if t["clave"] in f["sección"]), None)
        if (lat == 0 and lon == 0) or lon > 0:
            if not tramo:
                continue
            lat, lon = tramo["lat"], tramo["lon"]
        if min(km_a_linea(lat, lon, l) for l in LINEAS) > RADIO_CERCANO_KM:
            continue
        activos.append({
            "fecha_reporte": f["fecha_reporte"],
            "lat": lat,
            "lon": lon,
            "codigo": f["estado"][:1],
            "estado": f["estado"],
            "seccion": f["sección"],
            "evento": f["evento"],
            "alternativa": f["alternativa_de_circulación_o_desvios"],
            "tramo": tramo["nombre"] if tramo else None,
        })

    salida = {
        "generado": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "ultima_consulta_abc": ultima,
        "csv_bytes": csv_bytes,
        "fuente": "ABC vía github.com/mauforonda/transitabilidad-bolivia",
        "eventos_activos": activos,
    }
    destino = DATA / "abc_snapshot.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {destino} | {len(activos)} eventos activos cerca de las rutas | última consulta ABC {ultima}")


if __name__ == "__main__":
    main()
