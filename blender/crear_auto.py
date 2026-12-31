# Crea el auto low poly de Stucar, guarda el .blend, exporta el .glb y hace una vista previa.
# Uso: blender --background --python blender/crear_auto.py -- <vista.png>
# En Blender el frente mira a -Y; al exportar queda hacia +Z.
import math
import os
import sys

import bpy

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(nombre, color, rugosidad=0.6, brillo=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rugosidad
    if brillo:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = brillo
    return m


PINTURA = material("Pintura", (0.9, 0.08, 0.06), 0.4)
VIDRIO = material("Vidrio", (0.03, 0.06, 0.12), 0.15)
OSCURO = material("Oscuro", (0.025, 0.028, 0.035), 0.8)
CLARO = material("Claro", (0.9, 0.9, 0.88), 0.5)
FARO = material("Faro", (1.0, 0.9, 0.55), 0.3, 1.0)
FRENO = material("Freno", (0.8, 0.02, 0.02), 0.3, 0.6)


def objeto(nombre, verts, caras, mats, indices=None):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], caras)
    for m in mats:
        me.materials.append(m)
    if indices:
        for p, i in zip(me.polygons, indices):
            p.material_index = i
    me.validate()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def tira(nombre, secciones, mats, elegir=None):
    """Une secciones (y, ancho abajo, ancho arriba, z abajo, z arriba) de adelante hacia atrás."""
    v, c, idx = [], [], []
    for y, wa, wb, za, zb in secciones:
        v += [(-wa, y, za), (wa, y, za), (wb, y, zb), (-wb, y, zb)]
    n = len(secciones)
    c.append((0, 1, 2, 3)); idx.append(("frente", 0))
    for i in range(n - 1):
        a, b = i * 4, i * 4 + 4
        for k, lado in enumerate(("abajo", "der", "arriba", "izq")):
            c.append((a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k)); idx.append((lado, i))
    f = (n - 1) * 4
    c.append((f + 3, f + 2, f + 1, f)); idx.append(("atras", 0))
    return objeto(nombre, v, c, mats, [elegir(*q) for q in idx] if elegir else None)


def bloque(nombre, x, y, z, sx, sy, sz, mat):
    return tira(nombre, [(y - sy / 2, sx / 2, sx / 2, z - sz / 2, z + sz / 2),
                         (y + sy / 2, sx / 2, sx / 2, z - sz / 2, z + sz / 2)], [mat]) if x == 0 else mover(
        bloque(nombre, 0, y, z, sx, sy, sz, mat), x)


def mover(ob, x):
    for v in ob.data.vertices:
        v.co.x += x
    return ob


partes = [
    tira("Carroceria", [
        (-1.45, 0.58, 0.52, 0.26, 0.48),
        (-1.22, 0.74, 0.66, 0.22, 0.62),
        (-0.45, 0.80, 0.70, 0.22, 0.74),
        (0.85, 0.82, 0.72, 0.22, 0.82),
        (1.35, 0.76, 0.66, 0.28, 0.80),
    ], [PINTURA]),
    tira("Cabina", [
        (-0.52, 0.66, 0.64, 0.70, 0.74),
        (-0.02, 0.67, 0.50, 0.72, 1.20),
        (0.62, 0.67, 0.50, 0.76, 1.20),
        (1.05, 0.65, 0.60, 0.78, 0.84),
    ], [PINTURA, VIDRIO], lambda lado, i: 0 if (lado == "arriba" and i == 1) or lado == "abajo" else 1),
    bloque("Franja", 0, -0.80, 0.70, 0.34, 0.62, 0.03, CLARO),
    bloque("FranjaTecho", 0, 0.30, 1.205, 0.34, 0.62, 0.03, CLARO),
    bloque("Paragolpes", 0, -1.44, 0.27, 1.34, 0.16, 0.14, OSCURO),
    bloque("ParagolpesAtras", 0, 1.36, 0.34, 1.46, 0.14, 0.16, OSCURO),
    bloque("Aleron", 0, 1.26, 1.16, 1.62, 0.36, 0.07, PINTURA),
]
for x in (-0.5, 0.5):
    partes += [
        bloque("Soporte", x, 1.24, 0.96, 0.08, 0.16, 0.36, OSCURO),
        bloque("Faro", x * 0.82, -1.42, 0.44, 0.24, 0.10, 0.12, FARO),
        bloque("LuzFreno", x, 1.345, 0.62, 0.34, 0.06, 0.12, FRENO),
    ]
# La franja del capó acompaña su inclinación.
for v in partes[2].data.vertices:
    v.co.z += (v.co.y + 0.80) * 0.155

bpy.ops.object.select_all(action="DESELECT")
for p in partes:
    p.select_set(True)
bpy.context.view_layer.objects.active = partes[0]
bpy.ops.object.join()
cuerpo = bpy.context.object
cuerpo.name = cuerpo.data.name = "Cuerpo"


def rueda(nombre, x, y):
    n, r, w = 12, 0.34, 0.15
    v, c, idx = [], [], []
    anillos = [(-w, r * 0.55), (-w, r), (w, r), (w, r * 0.55)]
    for ax, rad in anillos:
        for k in range(n):
            a = 2 * math.pi * k / n
            v.append((ax, math.cos(a) * rad, math.sin(a) * rad))
    for i in range(3):
        for k in range(n):
            q = (k + 1) % n
            c.append((i * n + k, i * n + q, (i + 1) * n + q, (i + 1) * n + k)); idx.append(0)
    c.append(tuple(range(n))); idx.append(1)
    c.append(tuple(range(3 * n, 4 * n))); idx.append(1)
    ob = objeto(nombre, v, c, [OSCURO, CLARO], idx)
    ob.location = (x, y, r)
    return ob


for nombre, x, y in (("Rueda_DI", 0.78, -0.88), ("Rueda_DD", -0.78, -0.88), ("Rueda_AI", 0.80, 0.88), ("Rueda_AD", -0.80, 0.88)):
    rueda(nombre, x, y)

os.makedirs(os.path.join(RAIZ, "modelos"), exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAIZ, "blender", "auto.blend"))
bpy.ops.export_scene.gltf(filepath=os.path.join(RAIZ, "modelos", "auto.glb"), export_format="GLB", export_yup=True)
print("TRIANGULOS", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons))

if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1:
    esc = bpy.context.scene
    mundo = bpy.data.worlds.new("M")
    esc.world = mundo
    esc.render.engine = "BLENDER_WORKBENCH"
    esc.display.shading.color_type = "MATERIAL"
    for m in (PINTURA, VIDRIO, OSCURO, CLARO, FARO, FRENO):
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        m.diffuse_color = b.inputs["Base Color"].default_value
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    esc.collection.objects.link(cam)
    cam.location = (3.2, -4.0, 2.4)
    cam.rotation_euler = (math.radians(66), 0, math.radians(38.5))
    esc.camera = cam
    esc.render.resolution_x, esc.render.resolution_y = 800, 560
    esc.render.filepath = sys.argv[sys.argv.index("--") + 1]
    bpy.ops.render.render(write_still=True)
