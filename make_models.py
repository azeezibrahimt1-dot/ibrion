# makes the arena's .glb models: textures, joint animation, one mesh per colour (fast to draw)
import json, struct, io, math, random
from PIL import Image, ImageDraw
random.seed(3)
def noise(base, spread=18, size=64):
    im = Image.new("RGB", (size, size))
    base = [int(base[i:i+2], 16) for i in (0, 2, 4)]
    for x in range(size):
        for y in range(size):
            d = random.randint(-spread, spread)
            im.putpixel((x, y), tuple(max(0, min(255, c + d)) for c in base))
    return im
def brick():
    im = noise("A4452C"); g = ImageDraw.Draw(im)
    for row in range(5):
        g.line((0, row*16, 64, row*16), fill="#D8CBB0", width=2)
        for x in range((row % 2)*16, 65, 32): g.line((x, row*16, x, row*16+16), fill="#D8CBB0", width=2)
    return im
def bark():
    im = noise("6B4226"); g = ImageDraw.Draw(im)
    for x in range(4, 64, 11): g.line((x, 0, x+3, 64), fill="#3F2515", width=3)
    return im
TEXTURES = {"brick": brick(), "bark": bark(), "grass": noise("5C9A2C", 30), "leaf": noise("3F8A2A", 40)}

class Glb:
    def __init__(s):
        s.bin = bytearray(); s.views = []; s.acc = []; s.mats = []; s.images = []; s.meshes = []; s.nodes = []; s.mi = {}
    def view(s, data, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = {"buffer": 0, "byteOffset": len(s.bin), "byteLength": len(data)}
        if target: v["target"] = target
        s.bin.extend(data); s.views.append(v); return len(s.views) - 1
    def attr(s, rows, typ, mm=False, target=34962):
        a = {"bufferView": s.view(b"".join(struct.pack("<%df" % len(r), *r) for r in rows), target), "componentType": 5126, "count": len(rows), "type": typ}
        if mm: a["min"] = [min(c) for c in zip(*rows)]; a["max"] = [max(c) for c in zip(*rows)]
        s.acc.append(a); return len(s.acc) - 1
    def material(s, paint):
        if paint not in s.mi:
            pbr = {"metallicFactor": 0, "roughnessFactor": 0.9}
            if paint in TEXTURES:
                f = io.BytesIO(); TEXTURES[paint].save(f, "PNG")
                s.images.append({"bufferView": s.view(f.getvalue()), "mimeType": "image/png"})
                pbr["baseColorTexture"] = {"index": len(s.images) - 1}
            else:
                pbr["baseColorFactor"] = [(int(paint[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)] + [1]
            s.mats.append({"pbrMetallicRoughness": pbr}); s.mi[paint] = len(s.mats) - 1
        return s.mi[paint]
    def mesh(s, boxes):   # boxes: (cx, cy, cz, w, h, d, paint); same paint is merged
        groups = {}
        for cx, cy, cz, w, h, d, paint in boxes:
            P, N, U, I = groups.setdefault(paint, ([], [], [], []))
            for ax in range(3):
                for sg in (-1, 1):
                    u, v = (ax+1) % 3, (ax+2) % 3; k = len(P)
                    size = (w, h, d)
                    for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        p = [0, 0, 0]; p[ax] = sg; p[u] = du; p[v] = dv
                        pt = [c + p[i]*e/2 for i, (c, e) in enumerate(zip((cx, cy, cz), size))]
                        P.append(pt); n = [0, 0, 0]; n[ax] = sg; N.append(n)
                        # pictures repeat every 2 metres, upright on walls
                        U.append([pt[2]/2, -pt[1]/2] if ax == 0 else [pt[0]/2, pt[2]/2] if ax == 1 else [pt[0]/2, -pt[1]/2])
                    I += [k+q for q in ([0, 1, 2, 0, 2, 3] if sg > 0 else [0, 2, 1, 0, 3, 2])]
        prims = []
        for paint, (P, N, U, I) in groups.items():
            s.acc.append({"bufferView": s.view(struct.pack("<%dH" % len(I), *I), 34963), "componentType": 5123, "count": len(I), "type": "SCALAR"})
            ia = len(s.acc) - 1
            prims.append({"attributes": {"POSITION": s.attr(P, "VEC3", True), "NORMAL": s.attr(N, "VEC3"), "TEXCOORD_0": s.attr(U, "VEC2")}, "indices": ia, "material": s.material(paint)})
        s.meshes.append({"primitives": prims}); return len(s.meshes) - 1
    def node(s, boxes=None, at=(0, 0, 0), children=()):
        n = {"translation": list(at)}
        if boxes: n["mesh"] = s.mesh(boxes)
        if children: n["children"] = list(children)
        s.nodes.append(n); return len(s.nodes) - 1
    def save(s, name, roots, swings=()):   # swings: (node, [angles in radians over one step])
        J = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": roots}], "nodes": s.nodes, "meshes": s.meshes, "materials": s.mats}
        if swings:
            times = s.attr([[i*0.2] for i in range(5)], "SCALAR", True, None)
            samplers = []; channels = []
            for node, angles in swings:
                out = s.attr([[math.sin(a/2), 0, 0, math.cos(a/2)] for a in angles], "VEC4", False, None)
                channels.append({"sampler": len(samplers), "target": {"node": node, "path": "rotation"}})
                samplers.append({"input": times, "output": out})
            J["animations"] = [{"name": "walk", "samplers": samplers, "channels": channels}]
        if s.images:
            J["images"] = s.images; J["textures"] = [{"source": i, "sampler": 0} for i in range(len(s.images))]; J["samplers"] = [{"wrapS": 10497, "wrapT": 10497}]
            for m in s.mats:
                p = m["pbrMetallicRoughness"]
                if "baseColorTexture" in p: pass
        if any("extensions" in x for x in s.mats): J["extensionsUsed"] = ["KHR_materials_unlit"]
        J.update({"accessors": s.acc, "bufferViews": s.views, "buffers": [{"byteLength": len(s.bin)}]})
        j = json.dumps(J, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); s.bin.extend(b"\0" * (-len(s.bin) % 4))
        open("examples/models/%s.glb" % name, "wb").write(struct.pack("<III", 0x46546C67, 2, 28+len(j)+len(s.bin)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(s.bin), 0x004E4942) + s.bin)

def person(name, shirt, dark, skin, legs="1E293B"):
    g = Glb(); swings = []; kids = [g.node([(0, 1.12, 0, .62, .65, .34, shirt), (0, 1.63, 0, .36, .35, .34, skin)])]
    for side, x in ((1, -.17), (-1, .17)):
        hip = [side*a for a in (.6, 0, -.6, 0, .6)]
        shin = g.node([(0, -.2, 0, .2, .4, .22, legs)], (0, -.4, 0))            # knee joint
        thigh = g.node([(0, -.2, 0, .22, .42, .24, legs)], (x, .8, 0), [shin])  # hip joint
        fore = g.node([(0, -.16, 0, .15, .32, .18, skin)], (0, -.32, 0))        # elbow joint
        arm = g.node([(0, -.16, 0, .17, .34, .2, dark)], (x*2.5, 1.42, 0), [fore])  # shoulder joint
        kids += [thigh, arm]
        swings += [(thigh, hip), (shin, [.1, .9 if side < 0 else .1, .1, .9 if side > 0 else .1, .1]), (arm, [-a for a in hip]), (fore, [-.4]*5)]
    return g, kids, swings
for name, colours, walking in (("player", ("DC2626", "991B1B", "C68642"), False), ("walk", ("DC2626", "991B1B", "C68642"), True), ("enemy", ("6D28D9", "4C1D95", "475569"), True), ("friend", ("2563EB", "1E40AF", "C68642"), False)):
    g, kids, swings = person(name, *colours)
    g.save(name, kids, swings if walking else ())

def model(name, boxes):
    g = Glb(); g.save(name, [g.node(boxes)])
model("floor", [(0, -.1, 0, 60, .2, 60, "grass")])
trees = [(-7, -4), (7, -6), (8, 3), (-14, 9), (15, 14), (-18, -15), (3, 18), (20, -8), (-10, 20), (12, -20), (-22, 2), (24, 22)]
forest = []
for x, z in trees:
    forest += [(x, .8, z, .5, 1.6, .5, "bark"), (x, 2, z, 2, .8, 2, "leaf"), (x, 2.65, z, 1.5, .6, 1.5, "leaf"), (x, 3.15, z, .9, .5, .9, "leaf")]
model("forest", forest)
model("house", [(0, 1.2, 0, 3, 2.4, 2.4, "brick"), (0, 2.55, 0, 3.5, .3, 2.9, "9A3412"), (0, 2.85, 0, 2.6, .3, 2.1, "B45309"), (0, 3.12, 0, 1.6, .25, 1.3, "C2610C"), (0, .75, 1.22, .7, 1.5, .06, "bark"), (-.95, 1.4, 1.22, .6, .6, .06, "60A5FA"), (.95, 1.4, 1.22, .6, .6, .06, "60A5FA")])
model("football", [(0, 0, 0, .6, .4, .4, "F8FAFC"), (0, 0, 0, .4, .6, .4, "F8FAFC"), (0, 0, 0, .4, .4, .6, "111827")])
# the sky: four walls far away and ground under the edge of the floor, drawn without shading
g = Glb()
sky = g.node([(0, 15, -70, 140, 50, .2, "7DD3FC"), (0, 15, 70, 140, 50, .2, "7DD3FC"), (-70, 15, 0, .2, 50, 140, "7DD3FC"), (70, 15, 0, .2, 50, 140, "7DD3FC"), (0, -6, 0, 140, .2, 140, "3F6B22")])
for mat in g.mats: mat["extensions"] = {"KHR_materials_unlit": {}}
g.save("sky", [sky])
model("hp", [(0, 0, 0, .24, .12, .08, "22C55E")])
print("trees", trees)

# ---- vehicles (front is +z) ----
def wheels(w, zs, r=.6):
    return [(sx*w, r/2, z, .3, r, r, "111827") for sx in (-1, 1) for z in zs]
model("car", wheels(.9, (-1.05, 1.05)) + [(0, .65, 0, 1.8, .6, 3.2, "F59E0B"), (0, 1.22, -.25, 1.6, .55, 1.6, "93C5FD"), (0, 1.55, -.25, 1.7, .12, 1.7, "F59E0B"),
    (-.6, .72, 1.62, .35, .18, .06, "FEF9C3"), (.6, .72, 1.62, .35, .18, .06, "FEF9C3"), (-.6, .72, -1.62, .35, .18, .06, "DC2626"), (.6, .72, -1.62, .35, .18, .06, "DC2626")])
bus = wheels(1.15, (-2.0, 2.0), .8) + [(0, .95, 0, 2.3, .9, 6, "2563EB"), (0, 1.75, 0, 2.2, .7, 5.9, "BFDBFE"), (0, 2.25, 0, 2.3, .3, 6, "F8FAFC"),
    (-.75, .9, 3.02, .4, .25, .06, "FEF9C3"), (.75, .9, 3.02, .4, .25, .06, "FEF9C3"), (1.17, 1.2, 1.9, .06, 1.4, .9, "1E3A8A")]
bus += [(sx*1.14, 1.75, z, .08, .72, .18, "2563EB") for sx in (-1, 1) for z in (-2.9, -1.5, 0, 1.4, 2.9)]
model("bus", bus)
# ---- a house you can walk into (door faces +z); the roof is separate so it can be hidden ----
walls = [(0, 1.2, -2.5, 6.3, 2.4, .3, "brick"), (-3, 1.2, 0, .3, 2.4, 5, "brick"), (3, 1.2, 0, .3, 2.4, 5, "brick"), (-1.9, 1.2, 2.5, 2.2, 2.4, .3, "brick"), (1.9, 1.2, 2.5, 2.2, 2.4, .3, "brick")]
glass = [(sx*1.9, 1.4, 2.68, .9, .8, .06, "60A5FA") for sx in (-1, 1)]
inside = [(0, .02, 0, 5.7, .04, 4.7, "A16207"), (0, .05, .4, 2.4, .03, 1.8, "7F1D1D"),
    (-1.9, .35, -1.4, 1.6, .5, 1.9, "1D4ED8"), (-1.9, .68, -2.05, 1.2, .2, .45, "F8FAFC"),
    (1.8, .8, -1.5, 1.4, .12, 1, "bark"), (1.2, .4, -1.9, .12, .8, .12, "bark"), (2.4, .4, -1.9, .12, .8, .12, "bark"), (1.2, .4, -1.1, .12, .8, .12, "bark"), (2.4, .4, -1.1, .12, .8, .12, "bark"),
    (1.8, 1.0, -1.5, .25, .3, .25, "FDE047")]
model("home", walls + glass + inside)
model("roof", [(0, 2.55, 0, 6.8, .3, 5.8, "9A3412"), (0, 2.85, 0, 5.2, .3, 4.3, "B45309"), (0, 3.15, 0, 3.4, .3, 2.8, "C2610C")])
