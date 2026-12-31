# Crea el auto y los gorros de Stucar. Guarda el .blend y exporta los dos .glb.
# Uso: blender --background --python blender/crear_fiesta.py -- <vista.png>
# En Blender el frente mira a -Y; al exportar queda hacia +Z.
import math
import os
import sys

import bpy

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TECHO = 1.36  # altura donde apoyan los gorros
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(nombre, color, rugosidad=0.5):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rugosidad
    m.diffuse_color = (*color, 1)
    return m


PINTURA = material("Pintura", (0.9, 0.08, 0.06), 0.35)
VIDRIO = material("Vidrio", (0.05, 0.12, 0.25), 0.2)
NEGRO = material("Negro", (0.015, 0.016, 0.022), 0.6)
BLANCO = material("Blanco", (0.95, 0.95, 0.95), 0.4)
ORO = material("Oro", (1.0, 0.6, 0.04), 0.3)
NARANJA = material("Naranja", (1.0, 0.22, 0.02), 0.5)
ROSA = material("Rosa", (1.0, 0.16, 0.42), 0.5)
CELESTE = material("Celeste", (0.05, 0.5, 0.95), 0.5)
HUESO = material("Hueso", (0.9, 0.82, 0.62), 0.6)
GRIS = material("Gris", (0.42, 0.45, 0.5), 0.35)
FARO = material("Faro", (1.0, 0.95, 0.75), 0.2)
FRENO = material("Freno", (0.75, 0.01, 0.02), 0.3)
AMARILLO = material("Amarillo", (1.0, 0.75, 0.05), 0.45)


def terminar(ob, mat, suave=True):
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = suave
    return ob


def aplicar():
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def caja(x, y, z, sx, sy, sz, mat, bisel=0.1, seg=2, techo=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    ob = bpy.context.object
    ob.scale = (sx, sy, sz)
    aplicar()
    if techo != 1.0:
        for v in ob.data.vertices:
            if v.co.z > 0:
                v.co.x *= techo
                v.co.y *= techo
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments = bisel, seg
    bpy.ops.object.modifier_apply(modifier="b")
    return terminar(ob, mat)


def esfera(x, y, z, r, mat, sx=1, sy=1, sz=1, seg=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(6, seg // 2 + 1), radius=r, location=(x, y, z))
    ob = bpy.context.object
    ob.scale = (sx, sy, sz)
    aplicar()
    return terminar(ob, mat)


def cono(x, y, z, r1, r2, h, mat, rot=(0, 0, 0), n=14, suave=True):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=h, location=(x, y, z), rotation=rot)
    aplicar()
    return terminar(bpy.context.object, mat, suave)


def tubo(puntos, radio, mat):
    c = bpy.data.curves.new("t", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth, c.bevel_resolution, c.use_fill_caps = radio, 1, True
    s = c.splines.new("POLY")
    s.points.add(len(puntos) - 1)
    for p, q in zip(s.points, puntos):
        p.co = (*q, 1)
    ob = bpy.data.objects.new("t", c)
    bpy.context.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target="MESH")
    return terminar(bpy.context.object, mat)


def unir(nombre, partes, origen=(0, 0, 0)):
    bpy.ops.object.select_all(action="DESELECT")
    for p in partes:
        p.select_set(True)
    bpy.context.view_layer.objects.active = partes[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = ob.data.name = nombre
    bpy.context.scene.cursor.location = origen
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return ob


# ---------- Auto ----------
def perfil(secciones, mat, bisel=0.035):
    """Une secciones (y, medio ancho abajo, medio ancho arriba, z abajo, z arriba) de adelante hacia atrás."""
    v, c = [], []
    for y, wa, wb, za, zb in secciones:
        v += [(-wa, y, za), (wa, y, za), (wb, y, zb), (-wb, y, zb)]
    n = len(secciones)
    c.append((0, 1, 2, 3))
    for i in range(n - 1):
        a, b = i * 4, i * 4 + 4
        c += [(a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4) for k in range(4)]
    f = (n - 1) * 4
    c.append((f + 3, f + 2, f + 1, f))
    me = bpy.data.meshes.new("p")
    me.from_pydata(v, [], c)
    ob = bpy.data.objects.new("p", me)
    bpy.context.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = bisel, 1, "ANGLE", math.radians(25)
    bpy.ops.object.modifier_apply(modifier="b")
    return terminar(ob, mat, False)


EJE_X, EJE_Y, RADIO = 0.72, 0.84, 0.37
chasis = [
    perfil([(-1.38, 0.60, 0.54, 0.30, 0.54), (-1.26, 0.72, 0.64, 0.24, 0.66), (-0.52, 0.76, 0.70, 0.22, 0.80),
            (0.95, 0.77, 0.71, 0.22, 0.87), (1.30, 0.74, 0.67, 0.26, 0.85), (1.38, 0.68, 0.62, 0.36, 0.78)], PINTURA),
    # Vidrios en una pieza; el techo y los parantes pintados van encima.
    perfil([(-0.60, 0.65, 0.63, 0.76, 0.80), (-0.06, 0.66, 0.52, 0.78, 1.30), (0.56, 0.66, 0.52, 0.80, 1.30),
            (1.04, 0.63, 0.59, 0.80, 0.87)], VIDRIO, 0.012),
    perfil([(-0.13, 0.55, 0.50, 1.28, 1.33), (0.02, 0.56, 0.49, 1.28, 1.37), (0.48, 0.56, 0.49, 1.28, 1.37),
            (0.63, 0.55, 0.50, 1.28, 1.33)], PINTURA, 0.02),
    caja(0, -1.35, 0.47, 0.60, 0.10, 0.15, NEGRO, 0.02, 1),   # parrilla
    caja(0, -1.33, 0.29, 1.24, 0.16, 0.08, NEGRO, 0.02, 1),   # labio delantero
    caja(0, 1.34, 0.33, 1.24, 0.14, 0.14, NEGRO, 0.02, 1),    # difusor
    caja(0, 1.385, 0.60, 0.34, 0.04, 0.13, BLANCO, 0.01, 1),  # patente
    caja(0, 1.22, 1.06, 1.36, 0.28, 0.05, PINTURA, 0.02, 1),  # alerón
]
for l in (-1, 1):
    chasis += [
        tubo([(l * 0.645, -0.58, 0.80), (l * 0.52, -0.08, 1.31)], 0.035, PINTURA),
        tubo([(l * 0.665, 0.26, 0.82), (l * 0.53, 0.26, 1.31)], 0.035, PINTURA),
        tubo([(l * 0.615, 1.00, 0.87), (l * 0.52, 0.58, 1.31)], 0.045, PINTURA),
        caja(l * 0.46, -1.31, 0.56, 0.28, 0.12, 0.10, FARO, 0.02, 1),
        caja(l * 0.47, 1.36, 0.71, 0.30, 0.06, 0.10, FRENO, 0.02, 1),
        caja(l * 0.78, -0.42, 0.90, 0.16, 0.09, 0.11, PINTURA, 0.025, 1),
        caja(l * 0.76, 0.0, 0.25, 0.07, 1.0, 0.09, NEGRO, 0.02, 1),
        caja(l * 0.745, 0.12, 0.70, 0.03, 0.16, 0.035, NEGRO, 0.008, 1),
        caja(l * 0.52, 1.20, 0.95, 0.05, 0.12, 0.20, NEGRO, 0.01, 1),
        cono(l * 0.36, 1.42, 0.31, 0.055, 0.055, 0.12, GRIS, (math.pi / 2, 0, 0), 10),
    ]
    for y in (-EJE_Y, EJE_Y):  # pasarruedas
        chasis.append(cono(l * (EJE_X - 0.01), y, RADIO + 0.02, 0.45, 0.45, 0.10, NEGRO, (0, math.pi / 2, 0), 20, False))
cuerpo = unir("Cuerpo", chasis)


def rueda(nombre, x, y):
    lado = 1 if x > 0 else -1
    giro = (0, lado * math.pi / 2, 0)
    g = cono(x, y, RADIO, RADIO, RADIO, 0.25, NEGRO, giro, 20)
    m = g.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method = 0.035, 1, "ANGLE"
    bpy.ops.object.select_all(action="DESELECT")
    g.select_set(True)
    bpy.context.view_layer.objects.active = g
    bpy.ops.object.modifier_apply(modifier="b")
    terminar(g, NEGRO, False)
    partes = [g, cono(x + lado * 0.122, y, RADIO, 0.25, 0.25, 0.02, GRIS, giro, 20, False)]
    # Huecos oscuros entre los rayos de la llanta.
    for i in range(5):
        a = 2 * math.pi * i / 5
        partes.append(cono(x + lado * 0.13, y + math.cos(a) * 0.155, RADIO + math.sin(a) * 0.155, 0.062, 0.062, 0.02, NEGRO, giro, 8, False))
    return unir(nombre, partes, (x, y, RADIO))


auto = [cuerpo] + [rueda(*q) for q in (
    ("Rueda_DI", EJE_X, -EJE_Y), ("Rueda_DD", -EJE_X, -EJE_Y), ("Rueda_AI", EJE_X, EJE_Y), ("Rueda_AD", -EJE_X, EJE_Y))]


# ---------- Gorros ---------- (centrados en y = 0.25, sobre el techo)
Y, Z = 0.25, TECHO
gorros = []


def gorro(nombre, partes):
    gorros.append(unir(nombre, partes, (0, Y, Z)))


p = [cono(0, Y, Z + 0.1, 0.4, 0.42, 0.24, ORO, n=16)]
for i in range(5):
    a = 2 * math.pi * i / 5 + math.pi / 2
    x, y = math.cos(a) * 0.37, Y + math.sin(a) * 0.37
    p += [cono(x, y, Z + 0.36, 0.13, 0.02, 0.34, ORO, n=8), esfera(x, y, Z + 0.55, 0.07, ROSA, seg=8)]
gorro("Corona", p)
gorro("Cono", [caja(0, Y, Z + 0.03, 0.86, 0.86, 0.08, NARANJA, 0.03), cono(0, Y, Z + 0.24, 0.34, 0.25, 0.36, NARANJA),
               cono(0, Y, Z + 0.51, 0.25, 0.17, 0.2, BLANCO), cono(0, Y, Z + 0.76, 0.17, 0.05, 0.32, NARANJA)])
gorro("Fiesta", [cono(0, Y, Z + 0.17, 0.36, 0.25, 0.34, CELESTE), cono(0, Y, Z + 0.45, 0.25, 0.155, 0.24, AMARILLO),
                 cono(0, Y, Z + 0.72, 0.155, 0.02, 0.32, CELESTE), esfera(0, Y, Z + 0.92, 0.13, ROSA, seg=10)])
p = [esfera(0, Y, Z - 0.02, 0.44, CELESTE, 1, 1, 0.75)]
for l in (-1, 1):
    p.append(cono(l * 0.5, Y, Z + 0.14, 0.15, 0.11, 0.32, HUESO, (0, l * 1.15, 0), 10))
    p.append(cono(l * 0.69, Y, Z + 0.38, 0.12, 0.01, 0.44, HUESO, (0, l * 0.2, 0), 10))
gorro("Cuernos", p)
gorro("Helice", [esfera(0, Y, Z - 0.02, 0.42, ROSA, 1, 1, 0.8), cono(0, Y, Z + 0.4, 0.04, 0.04, 0.2, NEGRO, n=8),
                 caja(0, Y, Z + 0.5, 1.15, 0.17, 0.05, AMARILLO, 0.02), esfera(0, Y, Z + 0.54, 0.07, BLANCO, seg=8)])
gorro("Pato", [esfera(0, Y + 0.05, Z + 0.2, 0.36, AMARILLO, 1, 1.2, 0.8), esfera(0, Y - 0.22, Z + 0.56, 0.25, AMARILLO),
               caja(0, Y - 0.47, Z + 0.52, 0.24, 0.24, 0.09, NARANJA, 0.04), cono(0, Y + 0.47, Z + 0.33, 0.14, 0.02, 0.28, AMARILLO, (-0.9, 0, 0), 10),
               esfera(-0.11, Y - 0.43, Z + 0.64, 0.045, NEGRO, seg=8), esfera(0.11, Y - 0.43, Z + 0.64, 0.045, NEGRO, seg=8)])


def exportar(objetos, archivo):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objetos:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(RAIZ, "modelos", archivo), export_format="GLB", export_yup=True, use_selection=True)


exportar(auto, "auto.glb")
exportar(gorros, "gorros.glb")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAIZ, "blender", "auto.blend"))
tri = lambda obs: sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons)
print("TRIANGULOS auto", tri(auto), "gorros", [(g.name, tri([g])) for g in gorros])

if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1:
    esc = bpy.context.scene
    for i, g in enumerate(gorros):
        x = (i - 2.5) * 2.3
        for o in auto:
            c = o.copy()
            c.location.x += x
            esc.collection.objects.link(c)
        g.location.x += x
    for o in auto:
        o.hide_render = True
    esc.world = bpy.data.worlds.new("M")
    esc.render.engine = "BLENDER_WORKBENCH"
    esc.display.shading.color_type = "MATERIAL"
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    esc.collection.objects.link(cam)
    cam.location = (4.5, -13, 4.6)
    cam.rotation_euler = (math.radians(73), 0, math.radians(19))
    cam.data.lens = 42
    esc.camera = cam
    esc.render.resolution_x, esc.render.resolution_y = 1300, 520
    esc.render.filepath = sys.argv[sys.argv.index("--") + 1]
    bpy.ops.render.render(write_still=True)
