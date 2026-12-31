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
const turbo = (s, d = 0) => ({ tipo: 'turbo', s, d });

export const PISTAS = [
  {
    nombre: 'Pradera',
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
    nombre: 'Fábrica',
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
    nombre: 'Caos',
    colores: { cielo: 0x5b4bc4, piso: 0xc4b5ec, piso2: 0xb09ee0, borde: 0x22d3a5, isla: 0x8a6cf0, agua: 0x2c2170 },
    piezas: [
      recta(50, { control: true }),
      recta(58, { ancho: 16, baranda: false, obs: [aspa(24, 2, { brazos: 3 })] }),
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
];
