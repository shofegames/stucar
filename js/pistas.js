// Las pistas se arman como piezas en fila: cada una empieza donde termina la anterior.
// recta {largo, sube} · curva {angulo (+ izquierda, - derecha), radio, sube}
// salto {largo, sube} · hueco {largo, sube} · control: true = punto de reaparición

const recta = (largo, o = {}) => ({ tipo: 'recta', largo, ...o });
const curva = (angulo, radio, o = {}) => ({ tipo: 'curva', angulo, radio, ...o });
const salto = (sube = 2) => ({ tipo: 'salto', largo: 12, sube, baranda: false });
const hueco = (largo, sube = -2) => ({ tipo: 'hueco', largo, sube, baranda: false });

const aspa = (s, vel, o = {}) => ({ tipo: 'aspa', s, vel, brazos: 2, largo: 5.2, ...o });
const mazo = (s, vel, fase = 0) => ({ tipo: 'mazo', s, vel, fase });
const empujador = (s, lado, vel, fase = 0) => ({ tipo: 'empujador', s, lado, vel, fase });
const bocha = (s, d, radio = 1.1) => ({ tipo: 'bocha', s, d, radio });
const puertas = (s) => ({ tipo: 'puertas', s });
const viento = (s, lado, fase = 0, fuerza = 75) => ({ tipo: 'viento', s, lado, vel: 1.7, fase, fuerza });
const trampolin = (s) => ({ tipo: 'trampolin', s });
const losas = (largo, o = {}) => ({ tipo: 'losas', largo, baranda: false, ...o });
const turbo = (s, d = 0) => ({ tipo: 'turbo', s, d });

export const PISTAS = [
  {
    nombre: 'Pradera', nivel: 0,
    colores: { cielo: 0x8fd3ff, piso: 0xc3cddd, piso2: 0xaebbd0, borde: 0xff5a4e, isla: 0x5cc46a, agua: 0x3aa0e0 },
    piezas: [
      recta(50, { control: true }),
      recta(45, { obs: [bocha(12, -3), bocha(20, 3), bocha(29, 0)] }),
      curva(90, 28),
      recta(56, { control: true, baranda: false, ancho: 16, obs: [aspa(26, 1.5)] }),
      recta(20, { obs: [turbo(10)] }),
      salto(),
      hueco(12),
      recta(45, { control: true }),
      curva(-90, 28),
      recta(56, { obs: [puertas(34)] }),
      curva(-90, 30, { sube: 4, control: true }),
      recta(64, { baranda: false, obs: [mazo(22, 1.7), mazo(42, 1.7, 1.6)] }),
      recta(24, { control: true, obs: [turbo(12)] }),
      salto(),
      hueco(14),
      recta(75),
    ],
  },
  {
    nombre: 'Fábrica', nivel: 1,
    colores: { cielo: 0xffc48a, piso: 0x4b5568, piso2: 0x414a5c, borde: 0xffc53d, isla: 0xc9774a, agua: 0x8c4a5e },
    piezas: [
      recta(50, { control: true }),
      recta(60, { obs: [empujador(16, 1, 1.6), empujador(32, -1, 1.6, 1.5), empujador(48, 1, 1.6, 3)] }),
      curva(-90, 26),
      recta(40, { sube: 5, control: true }),
      curva(90, 26),
      recta(60, { baranda: false, control: true, obs: [mazo(16, 2), mazo(30, 2, 1), mazo(44, 2, 2)] }),
      recta(50, { obs: [puertas(28)] }),
      curva(90, 28, { control: true }),
      recta(22, { obs: [turbo(8, -3), turbo(8, 3)] }),
      salto(2.2),
      hueco(16, -3),
      recta(46, { control: true }),
      curva(-120, 26),
      recta(36, { control: true, baranda: false, ancho: 16, obs: [aspa(20, -1.8)] }),
      recta(36, { control: true, baranda: false, ancho: 16, obs: [aspa(18, 1.8)] }),
      curva(30, 40),
      recta(75, { obs: [bocha(10, -3.2), bocha(10, 3.2), bocha(20, 0)] }),
    ],
  },
  {
    nombre: 'Caos', nivel: 2,
    colores: { cielo: 0x5b4bc4, piso: 0xc4b5ec, piso2: 0xb09ee0, borde: 0x22d3a5, isla: 0x8a6cf0, agua: 0x2c2170 },
    piezas: [
      recta(50, { control: true }),
      recta(58, { ancho: 16, baranda: false, obs: [aspa(26, 1.8)] }),
      recta(18, { control: true, obs: [turbo(8)] }),
      salto(2),
      hueco(14),
      recta(44, { control: true }),
      curva(120, 26),
      recta(52, { obs: [puertas(18), puertas(38)] }),
      curva(-120, 26, { sube: 5, control: true }),
      recta(62, { baranda: false, obs: [empujador(16, 1, 2), empujador(30, -1, 2, 1), empujador(44, 1, 2, 2)] }),
      curva(-90, 28, { control: true }),
      recta(32, { baranda: false, obs: [mazo(14, 2.2), bocha(25, 0)] }),
      recta(38, { control: true, baranda: false, obs: [mazo(10, 2.2, 1.5), mazo(26, 2.2, 3)] }),
      recta(22, { control: true, obs: [turbo(8, -3), turbo(8, 3)] }),
      salto(2.4),
      hueco(18, -4),
      recta(48, { control: true }),
      curva(90, 28),
      recta(34, { ancho: 16, baranda: false, control: true, obs: [aspa(18, 2.2)] }),
      recta(36, { ancho: 16, baranda: false, control: true, obs: [aspa(18, -1.8, { brazos: 3 })] }),
      recta(75, { obs: [puertas(22)] }),
    ],
  },
  {
    nombre: 'Glaciar', nivel: 0,
    colores: { cielo: 0xbfe6f5, piso: 0xb9cfe0, piso2: 0xa5bfd4, borde: 0x2f7bff, isla: 0xe6f2f8, agua: 0x2f6f9f },
    piezas: [
      recta(50, { control: true }),
      recta(40, { hielo: true, obs: [bocha(16, -2.5), bocha(28, 2.5)] }),
      curva(-90, 32, { hielo: true }),
      recta(48, { control: true, baranda: false, obs: [viento(16, 1), viento(34, -1, 1.5)] }),
      curva(90, 28),
      recta(24, { control: true, obs: [turbo(12)] }),
      salto(),
      hueco(12),
      recta(45, { control: true }),
      curva(90, 34, { hielo: true, sube: 3 }),
      recta(50, { control: true, hielo: true, obs: [empujador(18, 1, 1.4), empujador(36, -1, 1.4, 1.5)] }),
      recta(28, { obs: [trampolin(25)], control: true, baranda: false }),
      hueco(10, 1),
      recta(50, { control: true }),
      recta(70, { obs: [bocha(12, 0), bocha(22, -3.5), bocha(22, 3.5)] }),
    ],
  },
  {
    nombre: 'Volcán', nivel: 1,
    colores: { cielo: 0xd9694a, piso: 0x5a4a50, piso2: 0x4d3f45, borde: 0xffb02e, isla: 0x54393c, agua: 0xff5a1f },
    piezas: [
      recta(50, { control: true }),
      losas(30),
      recta(36, { control: true }),
      curva(90, 26),
      recta(50, { control: true, baranda: false, obs: [mazo(18, 1.9), mazo(34, 1.9, 1.5)] }),
      curva(-90, 28, { sube: 5 }),
      recta(20, { control: true }),
      losas(24),
      recta(20, { control: true }),
      recta(44, { baranda: false, ancho: 16, obs: [aspa(22, 1.7)] }),
      curva(-90, 28, { control: true }),
      recta(50, { obs: [puertas(30)] }),
      recta(22, { control: true, obs: [turbo(8, -3), turbo(8, 3)] }),
      salto(2.2),
      hueco(16, -3),
      recta(46, { control: true }),
      losas(30),
      recta(75, { control: true }),
    ],
  },
  {
    nombre: 'Feria', nivel: 2,
    colores: { cielo: 0xffb3d1, piso: 0xc9b2c6, piso2: 0xb79db4, borde: 0x8f3dff, isla: 0xffd23f, agua: 0x33b8c4 },
    piezas: [
      recta(50, { control: true }),
      recta(48, { obs: [bocha(10, 0), bocha(24, -3.9), bocha(24, 3.9), bocha(38, 0)] }),
      recta(28, { control: true, baranda: false, obs: [trampolin(25)] }),
      hueco(12, 1),
      recta(50, { control: true }),
      curva(-120, 28),
      recta(46, { control: true, baranda: false, ancho: 16, obs: [aspa(22, 2, { brazos: 3 })] }),
      losas(24, { control: false }),
      recta(30, { control: true }),
      curva(120, 28, { sube: 5 }),
      recta(52, { control: true, baranda: false, obs: [viento(12, 1, 0, 85), empujador(26, -1, 1.8), viento(40, -1, 1, 85)] }),
      curva(90, 30, { hielo: true, control: true }),
      recta(56, { obs: [puertas(20), puertas(42)] }),
      recta(28, { control: true, baranda: false, obs: [trampolin(25)] }),
      hueco(14, 0),
      recta(50, { control: true }),
      recta(40, { baranda: false, obs: [mazo(12, 2.1), mazo(28, 2.1, 2)] }),
      recta(70, { control: true }),
    ],
  },
];

// ---------- Bloques del editor ----------
// Cada bloque es una letra, así una pista entera entra en un link corto.
export const BLOQUES = {
  r: { nombre: 'Recta', piezas: () => [recta(30)] },
  l: { nombre: 'Sin baranda', piezas: () => [recta(30, { baranda: false })] },
  j: { nombre: 'Curva suave izq.', piezas: () => [curva(45, 34)] },
  k: { nombre: 'Curva suave der.', piezas: () => [curva(-45, 34)] },
  i: { nombre: 'Curva izquierda', piezas: () => [curva(90, 27)] },
  d: { nombre: 'Curva derecha', piezas: () => [curva(-90, 27)] },
  s: { nombre: 'Subida', piezas: () => [recta(40, { sube: 6 })] },
  b: { nombre: 'Bajada', piezas: () => [recta(40, { sube: -6 })] },
  h: { nombre: 'Hielo', piezas: () => [recta(36, { hielo: true })] },
  g: { nombre: 'Curva de hielo', piezas: () => [curva(90, 32, { hielo: true })] },
  f: { nombre: 'Curva hielo der.', piezas: () => [curva(-90, 32, { hielo: true })] },
  u: { nombre: 'Turbo', piezas: () => [recta(20, { obs: [turbo(10)] })] },
  z: { nombre: 'Salto', piezas: () => [recta(20, { control: true, obs: [turbo(8, -3), turbo(8, 3)] }), salto(), hueco(13), recta(44, { control: true })] },
  t: { nombre: 'Trampolín', piezas: () => [recta(28, { control: true, baranda: false, obs: [trampolin(25)] }), hueco(10, 1), recta(50, { control: true })] },
  x: { nombre: 'Losas', piezas: () => [recta(14, { control: true }), losas(24), recta(14, { control: true })] },
  o: { nombre: 'Bochas', piezas: () => [recta(40, { obs: [bocha(10, -3), bocha(20, 3), bocha(30, 0)] })] },
  a: { nombre: 'Aspa', piezas: () => [recta(40, { control: true, baranda: false, ancho: 16, obs: [aspa(22, 1.7)] })] },
  m: { nombre: 'Mazos', piezas: () => [recta(46, { control: true, baranda: false, obs: [mazo(16, 1.9), mazo(32, 1.9, 1.5)] })] },
  e: { nombre: 'Empujadores', piezas: () => [recta(46, { control: true, obs: [empujador(16, 1, 1.7), empujador(32, -1, 1.7, 1.5)] })] },
  p: { nombre: 'Puertas', piezas: () => [recta(46, { control: true, obs: [puertas(30)] })] },
  v: { nombre: 'Viento', piezas: () => [recta(46, { control: true, baranda: false, obs: [viento(14, 1), viento(32, -1, 1.5)] })] },
};

export const MAX_BLOQUES = 40;

export function pistaDeBloques({ nombre, tema, bloques }) {
  const piezas = [recta(50, { control: true, bloque: -1 })];
  [...bloques].forEach((c, i) => piezas.push(...BLOQUES[c].piezas().map((p) => ({ ...p, bloque: i }))));
  piezas.push(recta(60, { bloque: bloques.length }));
  return { nombre, colores: PISTAS[tema].colores, piezas, propia: true };
}

export const aCodigo = (p) => `${p.tema}.${p.bloques}.${encodeURIComponent(p.nombre)}`;

// Devuelve null si el código no es válido: puede venir de un link ajeno.
export function deCodigo(texto) {
  const m = /^(\d)\.([a-z]*)\.(.*)$/.exec(texto || '');
  if (!m || !PISTAS[+m[1]] || m[2].length > MAX_BLOQUES || [...m[2]].some((c) => !Object.hasOwn(BLOQUES, c))) return null;
  let nombre;
  try { nombre = decodeURIComponent(m[3]).trim().slice(0, 24); } catch { return null; }
  return { tema: +m[1], bloques: m[2], nombre: nombre || 'Sin nombre' };
}
