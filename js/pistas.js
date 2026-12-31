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

// ---------- Pistas anchas del torneo ----------
const bola = (s, d, vel, fase = 0, recorrido = 60) => ({ tipo: 'bola', s, d, vel, fase, recorrido, radio: 2.2 });
const barrera = (s, vel = 0, rango = 0, fase = 0) => ({ tipo: 'barrera', s, vel, rango, fase });
const mazos2 = (s, vel, fase = 0) => [{ ...mazo(s, vel, fase), d: -6, marco: true }, { ...mazo(s, vel, fase + 1.8), d: 6 }];
const C = { control: true }, SB = { control: true, baranda: false };

export const FIESTA = [
  {
    nombre: 'Calle Golosina', nivel: 0, ancho: 24, consejo: 'Saltá las barreras y elegí bien la puerta.',
    colores: { cielo: 0x7fdcff, piso: 0xffd9ec, piso2: 0xffc4e1, borde: 0xff4f9a, isla: 0x7be08a, agua: 0x4a7dff },
    piezas: [
      recta(50, C),
      recta(66, { obs: [bocha(12, -7, 1.6), bocha(12, 7, 1.6), bocha(26, 0, 1.6), bocha(40, -8, 1.6), bocha(40, 8, 1.6), bocha(52, -3, 1.6), bocha(52, 4, 1.6)] }),
      recta(62, { ...C, obs: [barrera(18), barrera(40, 1.5, 5)] }),
      curva(90, 38),
      recta(62, { ...C, obs: [puertas(24), puertas(46)] }),
      recta(64, { ...SB, obs: [aspa(18, 1.5, { d: -6.5 }), aspa(18, -1.5, { d: 6.5 }), aspa(44, 1.6, { largo: 7 })] }),
      recta(20, { ...C, obs: [turbo(8, -6), turbo(8, 0), turbo(8, 6)] }),
      salto(), hueco(10),
      recta(80, C),
    ],
  },
  {
    nombre: 'Montaña Rodante', nivel: 0, ancho: 24, consejo: 'Las bolas bajan rodando: movete o te llevan puesto.',
    colores: { cielo: 0xffd58a, piso: 0xd6f27c, piso2: 0xc3e463, borde: 0xff7a1f, isla: 0x3fbf7f, agua: 0x18a0a8 },
    piezas: [
      recta(50, C),
      recta(80, { ...C, sube: 11, obs: [bola(78, -8, 13), bola(78, 0, 13, 28), bola(78, 8, 13, 46)] }),
      recta(40, { ...C, obs: [barrera(18, 1.4, 5)] }),
      curva(-90, 38),
      recta(48, { ...SB, obs: [viento(14, 1, 0, 80), viento(34, -1, 1.5, 80)] }),
      recta(76, { ...C, sube: 10, obs: [bola(74, -8, 16, 10), bola(74, -2.5, 14, 40), bola(74, 3, 16, 24), bola(74, 8.5, 14, 52)] }),
      recta(28, { ...SB, obs: [trampolin(25)] }),
      hueco(10, -6),
      recta(44, C),
      losas(24, {}),
      recta(76, C),
    ],
  },
  {
    nombre: 'Parque de Mazos', nivel: 2, ancho: 24, consejo: 'Final. No te apures donde se mueve todo.',
    colores: { cielo: 0xc9a2ff, piso: 0xfff0b8, piso2: 0xffe494, borde: 0x7a3dff, isla: 0xff8fc0, agua: 0x3b2a9c },
    piezas: [
      recta(50, C),
      recta(60, { ...SB, obs: [...mazos2(18, 1.8), ...mazos2(42, 1.9, 1)] }),
      recta(56, { ...C, obs: [barrera(16, 1.8, 5), barrera(38, 1.9, 6, 1)] }),
      curva(90, 38),
      losas(30, {}),
      recta(20, C),
      recta(62, { ...SB, obs: [aspa(20, 1.6, { d: -6.5 }), aspa(20, -1.6, { d: 6.5 }), aspa(46, 1.7, { largo: 7.5 })] }),
      curva(-90, 38, C),
      recta(60, { ...C, obs: [empujador(18, 1, 1.3), empujador(36, -1, 1.3, 1.5)] }),
      recta(56, { ...C, obs: [puertas(22), puertas(42)] }),
      recta(20, { ...C, obs: [turbo(8, -6), turbo(8, 0), turbo(8, 6)] }),
      salto(2.2), hueco(14, -3),
      recta(80, C),
    ],
  },
  {
    nombre: 'La Corona', nivel: 2, ancho: 24, consejo: 'Final. Subí hasta arriba y quedate con la corona.',
    colores: { cielo: 0xff9fb8, piso: 0xe3f4ff, piso2: 0xc9e8ff, borde: 0xffb200, isla: 0x5ad1c8, agua: 0x2c6fdb },
    piezas: [
      recta(50, C),
      recta(60, { ...C, obs: [barrera(16, 2, 4), barrera(30, 2, 4, 1.5), barrera(46, 2, 4, 3)] }),
      recta(70, { ...C, sube: 10, obs: [bola(68, -8, 17), bola(68, -2.5, 15, 36), bola(68, 3, 17, 20), bola(68, 8.5, 15, 50)] }),
      curva(-90, 38, C),
      recta(50, { ...SB, obs: [...mazos2(14, 2), aspa(36, -1.8, { largo: 9 })] }),
      losas(30, {}),
      recta(30, { ...SB, obs: [trampolin(27)] }),
      hueco(10, 1),
      recta(50, C),
      curva(90, 38, C),
      recta(76, { ...C, sube: 11, obs: [bola(74, -8.5, 18), bola(74, -3, 18, 40), bola(74, 3, 18, 20), bola(74, 8.5, 18, 50)] }),
      recta(62, { ...C, obs: [puertas(14), barrera(28, 2, 3)] }),
    ],
  },
];

// ---------- Supervivencia: queda afuera el que se cae ----------
export const ARENAS = [
  {
    nombre: 'Piso Frágil', arena: true, velMax: 15, consejo: 'Las losas se caen al pisarlas. ¡No te quedes quieto!',
    colores: { cielo: 0x8be9d8, piso: 0xffffff, piso2: 0xffe0f0, borde: 0xff5fa2, isla: 0x7a5af5, agua: 0x7a3dff },
    piezas: [0, 1, 2].map((capa) => ({ tipo: 'losas', largo: 48, ancho: 48, capa })),
  },
  {
    nombre: 'La Licuadora', arena: true, velMax: 17, consejo: 'Saltá los brazos con Espacio. Cada vez giran más rápido.',
    colores: { cielo: 0xffc86b, piso: 0x8fe3ff, piso2: 0x74d6f7, borde: 0xff4438, isla: 0xffd23f, agua: 0xff5f7e },
    piezas: [{ tipo: 'disco', largo: 42, ancho: 42, capa: 0, obs: [aspa(21, 0.5, { largo: 20.5, brazos: 2, acel: 0.06 })] }],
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
  n: { nombre: 'Barreras', piezas: () => [recta(46, { control: true, obs: [barrera(16), barrera(34, 1.6, 4)] })] },
  q: { nombre: 'Bolas', piezas: () => [recta(60, { control: true, sube: 7, obs: [bola(58, -3, 14), bola(58, 3, 14, 30)] })] },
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
