// Convierte una pista y sus obstáculos en objetos 3D.
import * as THREE from 'three';
import { azar, aspaAngulo, mazoAngulo, empujadorD, EMPUJADOR, MAZO_LARGO, MAZO_ALTO, MAZO_RADIO, LOSA, LOSA_AGUANTA, LOSA_VUELVE, vientoSopla, bolaS, barreraS } from './pista.js';

const AGUA_Y = -34;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...o });

function sombras(o) {
  o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

function malla(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
const cubo = (sx, sy, sz, material, x, y, z) => malla(new THREE.BoxGeometry(sx, sy, sz), material, x, y, z);

function geometriaPista(pista, col) {
  const pos = [], rgb = [];
  const c = (h) => new THREE.Color(h);
  const piso = c(col.piso), piso2 = c(col.piso2), borde = c(col.borde), blanco = c(0xffffff), hielo = c(0x7fe3ff), hielo2 = c(0x9becff);
  const costado = c(col.borde).multiplyScalar(0.55);
  const quad = (a, b, d, e, color) => {
    for (const v of [a, b, d, a, d, e]) { pos.push(v[0], v[1], v[2]); rgb.push(color.r, color.g, color.b); }
  };
  let banda = 0;
  for (const p of pista.piezas) {
    if (p.tipo === 'hueco' || p.tipo === 'losas' || p.tipo === 'disco') continue;
    const n = Math.max(1, Math.round(p.largo / (p.tipo === 'recta' && !p.sube ? 4 : 2)));
    const w = p.ancho / 2;
    const en = (s, d, dy) => { const q = pista.enPieza(p, s, d); return [q.x, q.y + dy, q.z]; };
    for (let i = 0; i < n; i++, banda++) {
      const a = (p.largo * i) / n, b = (p.largo * (i + 1)) / n;
      const franja = Math.floor((p.inicio + (a + b) / 2) / 4) % 2;
      const tira = (d0, y0, d1, y1, color) => quad(en(a, d0, y0), en(a, d1, y1), en(b, d1, y1), en(b, d0, y0), color);
      const cb = franja ? borde : blanco;
      tira(-w + 0.7, 0, w - 0.7, 0, p.tipo === 'salto' ? (i % 2 ? borde : blanco) : p.hielo ? (franja ? hielo : hielo2) : franja ? piso : piso2);
      tira(-w, 0, -w + 0.7, 0, cb);
      tira(w - 0.7, 0, w, 0, cb);
      tira(-w, 0, -w, -1.2, costado);
      tira(w, 0, w, -1.2, costado);
      tira(-w, -1.2, w, -1.2, costado);
      if (p.baranda) for (const l of [-1, 1]) {
        tira(l * w, 0, l * w, 0.9, cb);
        tira(l * w, 0.9, l * (w + 0.45), 0.9, blanco);
        tira(l * (w + 0.45), 0.9, l * (w + 0.45), -1.2, cb);
      }
    }
    for (const s of [0, p.largo]) quad(en(s, -w, 0), en(s, w, 0), en(s, w, -1.2), en(s, -w, -1.2), costado);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  return g;
}

function cuadros() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 32;
  const x = cv.getContext('2d');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crearMundo(carrera, { simple = false } = {}) {
  const { pista, obstaculos } = carrera;
  const col = pista.def.colores;
  const g = new THREE.Group();
  const rnd = azar(77);

  const camino = new THREE.Mesh(geometriaPista(pista, col),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.85 }));
  camino.receiveShadow = true;
  g.add(camino);

  // Columnas, arcos de control y meta.
  const mBorde = mat(col.borde), mBlanco = mat(0xffffff), mColumna = mat(col.isla).clone();
  mColumna.color.multiplyScalar(0.7);
  for (const p of pista.piezas) {
    if (p.tipo === 'hueco' || p.tipo === 'salto' || p.tipo === 'losas' || p.capa !== undefined) continue;
    const c = pista.enPieza(p, p.largo / 2, 0);
    const alto = c.y - 1.2 - AGUA_Y;
    g.add(malla(new THREE.CylinderGeometry(1.3, 2.2, alto, 6), mColumna, c.x, AGUA_Y + alto / 2, c.z));
    if (p.control && p.i > 0) g.add(arco(pista.enPieza(p, 1, 0), p.ancho, mBlanco, mBorde, 5));
  }
  for (const p of pista.piezas) if (p.tipo === 'disco') g.add(crearDisco(pista, p, col));
  const fin = pista.punto(pista.meta), anchoFin = pista.piezas.at(-1).ancho;
  const mCuadros = new THREE.MeshStandardMaterial({ map: cuadros(), roughness: 0.8 });
  if (!carrera.arena) g.add(arco(fin, anchoFin, mBlanco, mCuadros, 6.5, 1.8));
  const linea = malla(new THREE.PlaneGeometry(anchoFin, 3), mCuadros, fin.x, fin.y + 0.03, fin.z);
  linea.rotation.set(-Math.PI / 2, fin.yaw, 0, 'YXZ');
  linea.receiveShadow = true;
  if (!carrera.arena) g.add(linea);

  // Escenario: agua, islas y nubes, lejos del camino.
  const muestras = [];
  for (let s = 0; s < pista.largo; s += 12) muestras.push(pista.punto(s));
  const xs = muestras.map((m) => m.x), zs = muestras.map((m) => m.z);
  const x0 = Math.min(...xs) - 130, x1 = Math.max(...xs) + 130, z0 = Math.min(...zs) - 130, z1 = Math.max(...zs) + 130;
  const lejos = (x, z) => Math.min(...muestras.map((m) => Math.hypot(m.x - x, m.z - z)));
  const agua = malla(new THREE.PlaneGeometry(3000, 3000), mat(col.agua, { roughness: 0.4 }), (x0 + x1) / 2, AGUA_Y, (z0 + z1) / 2);
  agua.rotation.x = -Math.PI / 2;
  g.add(agua);
  const mIsla = mat(col.isla), mRoca = mat(col.isla), mTronco = mat(0x6b4a35), mCopa = mat(col.isla), mNube = mat(0xffffff, { roughness: 1 });
  mRoca.color.multiplyScalar(0.55);
  mCopa.color.multiplyScalar(0.75);
  for (let i = 0; i < (simple ? 0 : 46); i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), dist = lejos(x, z);
    const r = 7 + rnd() * 13;
    if (dist < r + 9) continue;
    const alto = 8 + rnd() * 26;
    g.add(malla(new THREE.CylinderGeometry(r * 0.85, r * 1.15, alto, 7), mRoca, x, AGUA_Y + alto / 2, z));
    g.add(malla(new THREE.CylinderGeometry(r, r * 0.88, 2, 7), mIsla, x, AGUA_Y + alto + 1, z));
    for (let k = 0; k < 4; k++) {
      const an = rnd() * 6.28, q = rnd() * r * 0.7, h = 3 + rnd() * 4;
      const tx = x + Math.cos(an) * q, tz = z + Math.sin(an) * q, ty = AGUA_Y + alto + 2;
      g.add(malla(new THREE.CylinderGeometry(0.4, 0.5, 2, 5), mTronco, tx, ty + 1, tz));
      g.add(malla(new THREE.ConeGeometry(h * 0.45, h, 6), mCopa, tx, ty + 2 + h / 2, tz));
    }
  }
  const nubes = new THREE.Group();
  for (let i = 0; i < (simple ? 0 : 26); i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    if (lejos(x, z) < 34) continue;
    const y = 8 + rnd() * 34;
    for (let k = 0; k < 3; k++) {
      const b = malla(new THREE.IcosahedronGeometry(3 + rnd() * 3, 0), mNube, x + (k - 1) * 4.5, y + rnd(), z + rnd() * 3);
      b.scale.y = 0.6;
      nubes.add(b);
    }
  }
  g.add(nubes);

  const animados = obstaculos.map((o) => crearObstaculo(o, g, mBlanco, mBorde));
  for (const [i, estado] of carrera.losas) animados.push(crearLosas(pista, pista.piezas[i], estado, g, col, carrera.vuelve));
  return { grupo: g, animar: (t, dt) => { for (const f of animados) f(t, dt); } };
}

function crearDisco(pista, p, col) {
  const g = new THREE.Group(), c = pista.enPieza(p, p.largo / 2, 0), r = p.largo / 2;
  const colores = [col.borde, col.piso, col.piso2, col.piso, col.piso2, col.piso];
  colores.forEach((color, i) => {
    const radio = r * (1 - i * 0.165) - (i ? 0.3 : 0), alto = 1.4 + i * 0.004;
    const m = malla(new THREE.CylinderGeometry(radio, i ? radio : radio * 0.93, alto, 48), mat(color), c.x, c.y - 0.7 + i * 0.002, c.z);
    m.receiveShadow = true;
    g.add(m);
  });
  g.add(malla(new THREE.CylinderGeometry(3, 5, 32, 8), mat(col.isla), c.x, c.y - 17.4, c.z));
  return g;
}

// Una sola malla con muchas copias: una arena tiene cientos de losas.
function crearLosas(pista, p, estado, grupo, col, vuelve) {
  const cols = Math.round(p.ancho / LOSA), filas = Math.round(p.largo / LOSA), n = cols * filas;
  const geo = new THREE.BoxGeometry(LOSA - 0.14, 0.8, LOSA - 0.14);
  const m = new THREE.InstancedMesh(geo, mat(0xffffff), n), lugares = [], obj = new THREE.Object3D(), c = new THREE.Color();
  const pares = [[col.borde, 0xffffff], [0xffd23f, 0xffffff], [0x2fc4ff, 0xffffff]][(p.capa ?? 0) % 3];
  for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) {
    lugares.push(pista.enPieza(p, (f + 0.5) * LOSA, -p.ancho / 2 + (k + 0.5) * LOSA));
    m.setColorAt(f * cols + k, c.set(pares[(f + k) % 2]));
  }
  const poner = (i, dy, esc) => {
    const q = lugares[i];
    obj.position.set(q.x, q.y - 0.4 + dy, q.z);
    obj.rotation.y = q.yaw;
    obj.scale.setScalar(esc);
    obj.updateMatrix();
    m.setMatrixAt(i, obj.matrix);
  };
  for (let i = 0; i < n; i++) poner(i, 0, 1);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  grupo.add(m);
  return (t) => {
    let cambio = false;
    estado.forEach((t0, i) => {
      const u = t - t0;
      if (u > vuelve + 1 || (vuelve === Infinity && u > LOSA_AGUANTA + 2)) return;
      const cae = u - LOSA_AGUANTA;
      if (u >= vuelve) poner(i, 0, Math.min(1, 0.2 + (u - vuelve) * 4));
      else if (cae > 1.5) poner(i, 0, 0);
      else if (cae > 0) poner(i, -15 * cae * cae, 1);
      else poner(i, -0.12 + Math.sin(u * 60) * 0.06, 1);
      cambio = true;
    });
    if (cambio) m.instanceMatrix.needsUpdate = true;
  };
}

function arco(q, ancho, mPoste, mViga, alto, grosor = 0.9) {
  const a = new THREE.Group();
  for (const l of [-1, 1]) a.add(cubo(0.6, alto + 1, 0.6, mPoste, l * (ancho / 2 + 0.8), alto / 2 - 0.5, 0));
  a.add(cubo(ancho + 2.4, grosor, 0.7, mViga, 0, alto, 0));
  a.position.set(q.x, q.y, q.z);
  a.rotation.y = q.yaw;
  return sombras(a);
}

const mPeligro = mat(0xff3b5c), mAmarillo = mat(0xffd23f), mMetal = mat(0x5a6478, { roughness: 0.5 });
const mPuerta = mat(0x3f8cff), mPomo = mat(0xffffff);
const mTurbo = new THREE.MeshStandardMaterial({ color: 0x19e6ff, emissive: 0x19e6ff, emissiveIntensity: 0.9 });

function crearObstaculo(o, grupo, mBlanco, mBorde) {
  const base = new THREE.Group();
  base.position.set(o.x, o.y, o.z);
  base.rotation.y = o.yaw;
  grupo.add(base);

  if (o.tipo === 'aspa') {
    const giro = new THREE.Group();
    for (let k = 0; k < o.brazos; k++) {
      const brazo = new THREE.Group();
      const tramos = Math.max(4, Math.round(o.largo / 1.6));
      for (let i = 0; i < tramos; i++) {
        const t = malla(new THREE.CylinderGeometry(0.45, 0.45, o.largo / tramos, 8), i % 2 ? mBlanco : mPeligro, 0, 0.75, (o.largo / tramos) * (i + 0.5));
        t.rotation.x = Math.PI / 2;
        brazo.add(t);
      }
      brazo.rotation.y = (k * Math.PI * 2) / o.brazos;
      giro.add(brazo);
    }
    base.add(giro, malla(new THREE.CylinderGeometry(0.9, 1.1, 1.8, 8), mAmarillo, 0, 0.9, 0));
    sombras(base);
    return (t) => { giro.rotation.y = aspaAngulo(o, t) - o.yaw; };
  }
  if (o.tipo === 'mazo') {
    const w = o.ancho / 2 + 1.4;
    if (o.marco || !o.d) {
      for (const l of [-1, 1]) base.add(cubo(0.8, MAZO_ALTO + 2, 0.8, mMetal, l * w - o.d, MAZO_ALTO / 2 - 1, 0));
      base.add(cubo(w * 2 + 0.8, 0.8, 0.8, mMetal, -o.d, MAZO_ALTO, 0));
    }
    const brazo = new THREE.Group();
    brazo.position.y = MAZO_ALTO;
    const cabeza = malla(new THREE.CylinderGeometry(MAZO_RADIO, MAZO_RADIO, 3.2, 10), mPeligro, 0, -MAZO_LARGO, 0);
    cabeza.rotation.z = Math.PI / 2;
    brazo.add(cubo(0.4, MAZO_LARGO, 0.4, mBlanco, 0, -MAZO_LARGO / 2, 0), cabeza);
    for (const l of [-1, 1]) {
      const aro = malla(new THREE.CylinderGeometry(MAZO_RADIO + 0.12, MAZO_RADIO + 0.12, 0.5, 10), mAmarillo, l * 1.1, -MAZO_LARGO, 0);
      aro.rotation.z = Math.PI / 2;
      brazo.add(aro);
    }
    base.add(brazo);
    sombras(base);
    return (t) => { brazo.rotation.z = mazoAngulo(o, t); };
  }
  if (o.tipo === 'bola') {
    const b = new THREE.Group();
    b.add(malla(new THREE.IcosahedronGeometry(o.radio, 2), mPeligro));
    for (const x of [-0.45, 0.45]) {
      const aro = malla(new THREE.TorusGeometry(o.radio * 0.9, 0.22, 6, 20), mBlanco, x * o.radio, 0, 0);
      aro.rotation.y = Math.PI / 2;
      b.add(aro);
    }
    base.add(b);
    sombras(base);
    const { p } = o, s0 = o.s, y0 = o.y;
    return (t) => {
      const u = bolaS(o, t), k = Math.min(1, Math.max(0, (s0 + u) / p.largo));
      const y = p.y + p.sube * k * k * (3 - 2 * k) - y0;
      // Aparece y desaparece achicándose en las puntas del recorrido.
      b.scale.setScalar(Math.min(1, -u / 3, (o.recorrido + u) / 3));
      b.position.set(0, y + o.radio * b.scale.x, u);
      b.rotation.x = u / o.radio;
    };
  }
  if (o.tipo === 'barrera') {
    const b = new THREE.Group(), n = Math.round(o.ancho / 1.5), w = o.ancho / n;
    for (let i = 0; i < n; i++) {
      const c = malla(new THREE.CylinderGeometry(0.4, 0.4, w, 10), i % 2 ? mBlanco : mAmarillo, -o.ancho / 2 + (i + 0.5) * w, 0.62, 0);
      c.rotation.z = Math.PI / 2;
      b.add(c);
    }
    for (const l of [-1, 1]) b.add(malla(new THREE.SphereGeometry(0.6, 10, 8), mPeligro, l * o.ancho / 2, 0.62, 0));
    base.add(b);
    sombras(base);
    return (t) => { b.position.z = barreraS(o, t); };
  }
  if (o.tipo === 'empujador') {
    const b = new THREE.Group();
    const { medioD, medioS } = EMPUJADOR;
    b.add(cubo(medioD * 2, 2, medioS * 2, mAmarillo, 0, 1.05, 0));
    b.add(cubo(0.4, 2.2, medioS * 2 + 0.2, mPeligro, -o.lado * (medioD - 0.1), 1.05, 0));
    base.add(b);
    sombras(base);
    return (t) => { b.position.x = empujadorD(o, t); };
  }
  if (o.tipo === 'bocha') {
    const b = new THREE.Group();
    b.add(malla(new THREE.CylinderGeometry(o.radio * 0.8, o.radio, 1.3, 10), mBlanco, 0, 0.65, 0));
    b.add(malla(new THREE.CylinderGeometry(o.radio * 0.7, o.radio * 1.1, 0.7, 10), mPeligro, 0, 1.6, 0));
    base.add(b);
    sombras(base);
    return (t) => {
      const f = o.toque === undefined ? 0 : Math.max(0, 1 - (t - o.toque) * 4);
      b.scale.set(1 + f * 0.35, 1 - f * 0.2, 1 + f * 0.35);
    };
  }
  if (o.tipo === 'puertas') {
    base.add(cubo(o.ancho, 0.7, 0.9, mBorde, 0, 3.55, 0));
    const hojas = o.puertas.map((q) => {
      const h = new THREE.Group();
      h.add(cubo(q.medio * 2 - 0.15, 3.1, 0.45, mPuerta, 0, 1.6, 0), cubo(0.25, 0.25, 0.8, mPomo, q.medio * 0.6, 1.5, 0));
      h.position.set(q.d, 0, 0);
      base.add(h);
      return h;
    });
    sombras(base);
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    return (t) => {
      o.puertas.forEach((q, i) => {
        if (!q.rota) return;
        const u = t - q.cuando, h = hojas[i];
        h.visible = u < 2.5;
        h.position.set(q.d + (q.vx * cs - q.vz * sn) * u, 4 * u - 14 * u * u, (q.vx * sn + q.vz * cs) * 0.8 * u);
        h.rotation.x = u * 6;
      });
    };
  }
  if (o.tipo === 'viento') {
    const x = o.lado * (o.ancho / 2 + 2.6);
    base.add(cubo(1.2, 0.5, 4, mMetal, x, -0.6, 0), cubo(0.6, 3, 0.6, mMetal, x, 0.8, 0));
    const aro = malla(new THREE.TorusGeometry(2, 0.25, 6, 14), mBorde, x, 2.4, 0);
    aro.rotation.y = Math.PI / 2;
    const helice = new THREE.Group();
    helice.position.set(x, 2.4, 0);
    for (let k = 0; k < 3; k++) {
      const pala = new THREE.Group();
      pala.add(cubo(0.15, 1.7, 0.6, mBlanco, 0, 0.9, 0));
      pala.rotation.x = (k * Math.PI * 2) / 3;
      helice.add(pala);
    }
    base.add(aro, helice);
    sombras(base);
    // Rayas de aire: muestran cuándo sopla y hacia dónde.
    const mAire = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    const rayas = Array.from({ length: 9 }, (_, k) => {
      const m = cubo(2.2, 0.08, 0.08, mAire, 0, 0.5 + (k % 3) * 0.8, (k - 4) * 1.05);
      base.add(m);
      return m;
    });
    return (t) => {
      const v = vientoSopla(o, t);
      helice.rotation.x = t * 5 + v * 3;
      mAire.opacity = v * 0.75;
      rayas.forEach((m, k) => { m.position.x = o.lado * (o.ancho / 2 - ((((t * 1.6 + k * 0.37) % 1) + 1) % 1) * o.ancho); });
    };
  }
  if (o.tipo === 'trampolin') {
    const lona = cubo(o.ancho - 0.6, 0.12, 3.6, mTurbo, 0, 0.06, 0);
    base.add(lona, cubo(o.ancho, 0.25, 0.4, mAmarillo, 0, 0.05, 2), cubo(o.ancho, 0.25, 0.4, mAmarillo, 0, 0.05, -2));
    return (t) => { lona.position.y = 0.06 + (o.toque === undefined ? 0 : Math.max(0, 0.5 - (t - o.toque) * 2)); };
  }
  // Turbo: tres flechas en el piso.
  const flechas = [];
  const f = new THREE.Shape([[-1.6, 0], [0, 1.3], [1.6, 0], [1.6, -0.7], [0, 0.6], [-1.6, -0.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let k = 0; k < 3; k++) {
    const m = malla(new THREE.ShapeGeometry(f), mTurbo.clone(), 0, 0.04, (k - 1) * 1.6);
    m.material.side = THREE.DoubleSide;
    m.rotation.x = Math.PI / 2;
    base.add(m);
    flechas.push(m);
  }
  return (t) => flechas.forEach((m, k) => { m.material.emissiveIntensity = 0.35 + 0.9 * Math.max(0, Math.sin(t * 8 - k * 1.2)); });
}

export function liberar(grupo) {
  grupo.traverse((m) => { if (m.isMesh && !m.userData.compartida) m.geometry.dispose(); });
}
