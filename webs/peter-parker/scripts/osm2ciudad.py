# Convierte el mapa de OpenStreetMap de Midtown (Manhattan) en los datos de la ciudad 3D de la portada.
# Uso: python3 -I scripts/osm2ciudad.py <carpeta con t1.osm..t4.osm> public/ciudad/datos.json
# Los cuatro trozos se bajan de la API de OSM, uno por cuadrante de BBOX (la API no da más de 0,25 grados² ni 50 000 nodos):
#   https://api.openstreetmap.org/api/0.6/map?bbox=<oeste>,<sur>,<este>,<norte>
#   t1 = SO, t2 = SE, t3 = NO, t4 = NE, partiendo BBOX por su centro.
# Datos © colaboradores de OpenStreetMap, licencia ODbL: el crédito va en el pie de la web.
# Ejes: x hacia el East River, -z hacia uptown (la cuadrícula de Manhattan gira 29° sobre el norte). Metros.
import sys, json, math, re, glob, hashlib
import xml.etree.ElementTree as ET

carpeta, salida = sys.argv[1], sys.argv[2]
LAT0, LON0, ANG = 40.7535, -73.9872, math.radians(29)
BBOX = (40.7435, -73.9975, 40.7635, -73.9770)
KX, KY = math.cos(math.radians(LAT0)) * 111320, 110574

def local(lat, lon):
    e, n = (lon - LON0) * KX, (lat - LAT0) * KY
    return (e * math.cos(ANG) - n * math.sin(ANG), -(e * math.sin(ANG) + n * math.cos(ANG)))

nodos, vias, rels = {}, {}, {}
for f in sorted(glob.glob(carpeta + "/t*.osm")):
    raiz = ET.parse(f).getroot()
    for n in raiz.iter("node"): nodos[n.get("id")] = (float(n.get("lat")), float(n.get("lon")))
    for w in raiz.iter("way"):
        vias[w.get("id")] = ([nd.get("ref") for nd in w.findall("nd")], {t.get("k"): t.get("v") for t in w.findall("tag")})
    for r in raiz.iter("relation"):
        rels[r.get("id")] = ([(m.get("type"), m.get("ref"), m.get("role")) for m in r.findall("member")], {t.get("k"): t.get("v") for t in r.findall("tag")})

def metros(v):
    if not v: return None
    v = v.strip().replace(",", ".")
    m = re.match(r"^([\d.]+)\s*(m|ft|')?", v)
    if not m: return None
    x = float(m.group(1))
    return x * 0.3048 if m.group(2) in ("ft", "'") else x

def alturas(t):
    h = metros(t.get("height")) or (float(t["building:levels"]) * 3.6 + 2 if re.match(r"^[\d.]+$", t.get("building:levels", "")) else None) or 14
    hmin = metros(t.get("min_height")) or (float(t["building:min_level"]) * 3.6 if re.match(r"^[\d.]+$", t.get("building:min_level", "")) else 0)
    return h, hmin

def anillo(ids):
    pts = [local(*nodos[i]) for i in ids if i in nodos]
    if len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
    return pts

def unir(tramos):
    """Une tramos de vía (listas de ids) en anillos cerrados."""
    tramos = [list(t) for t in tramos if t]
    anillos = []
    while tramos:
        a = tramos.pop()
        cambio = True
        while a[0] != a[-1] and cambio:
            cambio = False
            for k, b in enumerate(tramos):
                if b[0] == a[-1]: a += b[1:]
                elif b[-1] == a[-1]: a += b[::-1][1:]
                elif b[-1] == a[0]: a = b + a[1:]
                elif b[0] == a[0]: a = b[::-1] + a[1:]
                else: continue
                tramos.pop(k); cambio = True; break
        if a[0] == a[-1]: anillos.append(a)
    return anillos

def area(p): return 0.5 * sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))

def dp(p, tol):
    """Douglas-Peucker sobre un anillo (sin repetir el primero)."""
    if len(p) < 5: return p
    def rec(a):
        if len(a) < 3: return a
        (x0, z0), (x1, z1) = a[0], a[-1]
        L = math.hypot(x1 - x0, z1 - z0) or 1e-9
        dmax, k = 0, 0
        for i in range(1, len(a) - 1):
            d = abs((x1 - x0) * (z0 - a[i][1]) - (x0 - a[i][0]) * (z1 - z0)) / L
            if d > dmax: dmax, k = d, i
        return rec(a[: k + 1])[:-1] + rec(a[k:]) if dmax > tol else [a[0], a[-1]]
    q = rec(p + [p[0]])[:-1]
    return q if len(q) >= 3 else p

def dentro(x, z, p):
    c = False
    for i in range(len(p)):
        (x0, z0), (x1, z1) = p[i], p[i - 1]
        if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0: c = not c
    return c

def en_bbox(ids):
    ll = [nodos[i] for i in ids if i in nodos]
    if not ll: return False
    la, lo = sum(a for a, _ in ll) / len(ll), sum(b for _, b in ll) / len(ll)
    return BBOX[0] <= la <= BBOX[2] and BBOX[1] <= lo <= BBOX[3]

# ---------- edificios y partes ----------
piezas = []  # (clave, es_parte, h, hmin, anillo)
def es_edificio(t): return ("building" in t and t["building"] not in ("no", "roof", "construction")) or "building:part" in t
for wid, (ids, t) in vias.items():
    if not es_edificio(t) or t.get("location") == "underground" or len(ids) < 4 or ids[0] != ids[-1] or not en_bbox(ids): continue
    h, hmin = alturas(t)
    piezas.append((wid, "building:part" in t and "building" not in t, h, hmin, anillo(ids)))
for rid, (miembros, t) in rels.items():
    if not es_edificio(t) or t.get("type") not in ("multipolygon", "building"): continue
    outer = [vias[ref][0] for (ty, ref, rol) in miembros if ty == "way" and rol in ("outer", "") and ref in vias]
    h, hmin = alturas(t)
    for a in unir(outer):
        if en_bbox(a): piezas.append(("r" + rid, "building:part" in t and "building" not in t, h, hmin, anillo(a)))
partes = [p for p in piezas if p[1]]
def caja(p): xs, zs = [q[0] for q in p], [q[1] for q in p]; return min(xs), min(zs), max(xs), max(zs)
centros = [(sum(q[0] for q in p[4]) / len(p[4]), sum(q[1] for q in p[4]) / len(p[4])) for p in partes]
edificios = []
for clave, es_parte, h, hmin, p in piezas:
    if len(p) < 3 or h - hmin < 2: continue
    if not es_parte:
        x0, z0, x1, z1 = caja(p)
        # si tiene partes (escalonados como el Empire State), se dibujan las partes y no el contorno
        if any(x0 < cx < x1 and z0 < cz < z1 and dentro(cx, cz, p) for cx, cz in centros): continue
    p = dp(p, 0.35)
    if area(p) < 0: p = p[::-1]
    if area(p) < 12: continue
    sem = int(hashlib.md5(clave.encode()).hexdigest()[:6], 16)
    # textura según la altura: ladrillo abajo, piedra y cristal arriba
    if h < 45: tex = [0, 2, 0, 2, 4][sem % 5]
    elif h < 120: tex = [2, 3, 4, 0, 5][sem % 5]
    else: tex = [3, 4, 5, 1, 3][sem % 5]
    plano = [round(v, 1) for q in p for v in q]
    edificios.append([round(h, 1), round(hmin, 1), tex, plano])

# ---------- calles ----------
ANCHO = {"primary": 19, "secondary": 19, "tertiary": 12, "residential": 10, "unclassified": 10, "living_street": 8}
calles, nombres, tramos = [], {}, []
for wid, (ids, t) in vias.items():
    hw = t.get("highway")
    if hw not in ANCHO or t.get("tunnel") == "yes" or t.get("layer", "0").startswith("-"): continue
    nombre = t.get("name", "")
    ancho = 19 if re.search(r"Avenue|Broadway|Americas", nombre) else ANCHO[hw]
    if re.search(r"34th Street|42nd Street|57th Street", nombre): ancho = 17
    unico = t.get("oneway") in ("yes", "1", "true")
    ids = [i for i in ids if i in nodos]
    if t.get("oneway") == "-1": ids, unico = ids[::-1], True
    if len(ids) >= 2: tramos.append([nombre, ancho, unico, ids])
    for i in ids: nombres.setdefault(i, set()).add(nombre)
# une los tramos seguidos de la misma calle: así los coches recorren la avenida entera sin saltar en cada cruce
cambio = True
while cambio:
    cambio = False
    for a in tramos:
        for b in tramos:
            if a is b or not a[3] or not b[3] or a[0] != b[0] or a[1] != b[1] or a[2] != b[2] or not a[0]: continue
            if a[3][-1] == b[3][0]: a[3] += b[3][1:]
            elif not a[2] and a[3][-1] == b[3][-1]: a[3] += b[3][::-1][1:]
            else: continue
            b[3] = []; cambio = True
for nombre, ancho, unico, ids in tramos:
    if ids: calles.append([ancho, [round(v, 1) for q in (local(*nodos[i]) for i in ids) for v in q], 1 if unico else 0])

def cruce(a, b):
    for i, ns in nombres.items():
        if a in ns and b in ns: return [round(v, 1) for v in local(*nodos[i])]
    raise SystemExit(f"no encuentro el cruce {a} / {b}")

def sobre(p, linea):
    """El punto de la polilínea más cercano a p."""
    mejor, dmin = None, 1e18
    for (ax, az), (bx, bz) in zip(linea, linea[1:]):
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz)))
        q = (ax + dx * t, az + dz * t)
        d = math.hypot(p[0] - q[0], p[1] - q[1])
        if d < dmin: mejor, dmin = q, d
    return [round(v, 1) for v in mejor]

# Herald Square: en OSM Broadway no llega a la 34 (es plaza peatonal), así que la parada va en la 6ª, la otra avenida de la plaza.
# la ruta que se sigue: de Times Square (40 m al norte de la 46) baja por la Séptima, gira por la 34 y acaba en el Empire State
ts, siete34, quinta34 = cruce("7th Avenue", "West 46th Street"), cruce("7th Avenue", "West 34th Street"), cruce("5th Avenue", "West 34th Street")
esb = [round(quinta34[0] - 70, 1), quinta34[1]]
ruta = [[ts[0], round(ts[1] - 40, 1)], siete34, esb]
paradas = [sobre(cruce("7th Avenue", "West 42nd Street"), ruta), sobre(cruce("7th Avenue", "West 37th Street"), ruta),
           sobre(cruce("6th Avenue", "West 34th Street"), ruta), esb]
json.dump({"edificios": edificios, "calles": calles, "ruta": ruta, "paradas": paradas}, open(salida, "w"), separators=(",", ":"))
alt = sorted(e[0] for e in edificios)
print("edificios", len(edificios), "calles", len(calles), "ruta", ruta, "paradas", paradas, "altura mediana", alt[len(alt) // 2], "máx", alt[-1])
