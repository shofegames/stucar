// Física de los autos, rivales y reglas de una carrera. Sin gráficos.
import { Pista, RADIO_AUTO, azar, chocarObstaculo, difAngulo, mazoAngulo, indiceLosa, losaCaida, LOSA_VUELVE } from './pista.js';

export const PASO = 1 / 120;
const GRAVEDAD = 30, VEL_MAX = 33, VEL_TURBO = 45;
// Derrape: segundos de carga para cada turbo y cuánto dura.
export const CARGA_1 = 0.5, CARGA_2 = 1.1;
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

function crearAuto(pos, datos) {
  return {
    x: pos.x, y: pos.y, z: pos.z, yaw: pos.yaw, vx: 0, vy: 0, vz: 0,
    enPiso: true, pend: 0, pieza: 0, avance: 0, control: 0, dLat: 0,
    aturdido: 0, turbo: 0, golpe: 0, fantasmal: 0, volante: 0, derrape: false, drift: 0, carga: 0, salida: 0,
    llegada: null, caidas: 0, habilidad: 1, ...datos,
  };
}

export class Carrera {
  constructor(def, { rivales = 0, semilla = 1 } = {}) {
    this.pista = new Pista(def);
    this.obstaculos = this.pista.crearObstaculos(semilla);
    this.rnd = azar(semilla * 7919 + 13);
    this.t = -3;
    this.autos = [];
    this.llegados = [];
    this.losas = new Map(this.pista.piezas.filter((p) => p.tipo === 'losas').map((p) => [p.i, []]));
    const total = rivales + 1;
    const lugarJugador = Math.min(total - 1, 7);
    for (let i = 0, r = 0; i < total; i++) {
      const pos = this.pista.largada(i);
      if (i === lugarJugador) this.autos.push(crearAuto(pos, { jugador: true, id: 0 }));
      else {
        r++;
        this.autos.push(crearAuto(pos, {
          id: r, habilidad: 0.84 + this.rnd() * 0.13, carril: (this.rnd() - 0.5) * 7,
          lado: this.rnd() < 0.5 ? -1 : 1, quieto: 0, marchaAtras: 0, sabePuertas: this.rnd() < 0.45, mejor: 0, sinAvanzar: 0,
        }));
      }
    }
    this.jugador = this.autos.find((a) => a.jugador);
    for (const a of this.autos) this.ubicar(a);
  }

  ubicar(a) {
    const l = this.pista.buscar(a.x, a.z, a.pieza);
    if (l) { a.pieza = l.p.i; a.avance = l.p.inicio + l.s; a.dLat = l.d; }
  }

  paso(entrada) {
    this.t += PASO;
    const corre = this.t >= 0;
    for (const a of this.autos) {
      let e;
      if (!corre) e = { acel: 0, freno: 0, giro: 0, derrape: false };
      else if (a.llegada !== null) e = { acel: 0, freno: Math.hypot(a.vx, a.vz) > 1 ? 1 : 0, giro: 0, derrape: false };
      else e = a.jugador && entrada ? entrada : this.pensar(a);
      this.mover(a, e);
    }
    this.chocarAutos();
  }

  mover(a, e) {
    const dt = PASO;
    a.aturdido = Math.max(0, a.aturdido - dt);
    a.turbo = Math.max(0, a.turbo - dt);
    a.fantasmal = Math.max(0, a.fantasmal - dt);
    a.volante += (e.giro - a.volante) * Math.min(1, dt * 12);
    a.salida = Math.max(0, a.salida - dt);
    this.derrapar(a, e);

    if (a.enPiso && a.drift) this.moverDerrapando(a, e);
    else if (a.enPiso) {
      let sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
      let vf = a.vx * sn + a.vz * cs;
      const max = (a.turbo > 0 ? VEL_TURBO : VEL_MAX) * a.habilidad;
      const giro = (2.7 - 0.9 * Math.min(1, Math.abs(vf) / VEL_MAX));
      a.yaw += a.volante * giro * limitar(vf / 7, -1, 1) * dt;
      sn = Math.sin(a.yaw); cs = Math.cos(a.yaw);
      vf = a.vx * sn + a.vz * cs;
      let vl = a.vx * cs - a.vz * sn;
      const motor = (a.turbo > 0 ? 70 : 25) * (a.aturdido > 0 ? 0.25 : 1);
      if (e.acel > 0 && vf < max) vf += e.acel * motor * (1 - Math.max(0, vf / max) ** 2) * dt + 0.02;
      if (vf > max) vf -= 14 * dt;
      if (e.freno > 0) {
        if (vf > 0.5) vf -= 45 * dt;
        else if (a.llegada === null) vf = Math.max(-11, vf - 20 * dt);
      }
      if (!e.acel && !e.freno) vf -= vf * 0.7 * dt;
      const agarre = a.aturdido > 0 ? 1 : a.hielo ? 1.9 : 8;
      const vlAntes = vl;
      vl *= Math.exp(-agarre * dt);
      // Al salir de un derrape la velocidad lateral pasa a ser de avance: no se frena.
      if (a.salida > 0 && vf > 0) vf = Math.sqrt(vf * vf + vlAntes * vlAntes - vl * vl);
      a.vx = sn * vf + cs * vl;
      a.vz = cs * vf - sn * vl;
    } else {
      a.yaw += a.volante * 1.3 * dt;
    }

    a.vy -= GRAVEDAD * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;

    for (const o of this.obstaculos) if (Math.abs(o.pieza - a.pieza) <= 2) chocarObstaculo(a, o, this.t);

    const antes = a.enPiso;
    a.enPiso = false;
    const l = this.pista.buscar(a.x, a.z, a.pieza);
    if (l) {
      a.avance = l.p.inicio + l.s;
      a.dLat = l.d;
      if (this.haySuelo(l)) {
        const sn = Math.sin(l.yaw), cs = Math.cos(l.yaw);
        const lim = l.p.ancho / 2 - RADIO_AUTO;
        if (l.p.baranda && Math.abs(l.d) > lim && a.y > l.y - 1.2 && a.y < l.y + 1.6) {
          const lado = Math.sign(l.d), exceso = Math.abs(l.d) - lim;
          a.x -= cs * lado * exceso;
          a.z += sn * lado * exceso;
          const vl = (a.vx * cs - a.vz * sn) * lado;
          if (vl > 0) {
            a.vx -= cs * lado * vl * 1.25;
            a.vz += sn * lado * vl * 1.25;
            if (vl > 9) a.golpe = Math.max(a.golpe, vl * 0.6);
          }
        }
        const vPiso = (a.vx * sn + a.vz * cs) * l.pend;
        const h = a.y - l.y;
        const despega = a.vy - vPiso >= 1.5;
        if (despega && h < 0 && h > -1.2) a.y = l.y; // un golpe o trampolín lo levanta
        if (h > -1.2 && !despega && (h <= 0.01 || (antes && h < 0.15))) {
          if (!antes && vPiso - a.vy > 9) a.golpe = Math.max(a.golpe, 5);
          a.y = l.y;
          a.vy = vPiso;
          a.enPiso = true;
          a.pend = l.pend;
          a.pieza = l.p.i;
          a.hielo = !!l.p.hielo;
          this.pisar(l);
          if (l.p.control && l.p.i > a.control) { a.control = l.p.i; a.nuevoControl = true; }
          if (a.avance >= this.pista.meta && a.llegada === null) {
            a.llegada = this.t;
            this.llegados.push(a);
          }
        }
      }
    }
    if (a.y < this.pista.piezas[a.pieza].minY - 9) this.reaparecer(a);
  }

  // Empieza al doblar con el derrape apretado; al soltarlo da turbo según la carga.
  derrapar(a, e) {
    const vel = Math.hypot(a.vx, a.vz);
    if (!a.drift) {
      const adelante = a.vx * Math.sin(a.yaw) + a.vz * Math.cos(a.yaw);
      if (e.derrape && a.enPiso && a.aturdido <= 0 && adelante > 11 && Math.abs(e.giro) > 0.3) {
        a.drift = Math.sign(e.giro);
        a.carga = 0;
      }
    } else if (a.aturdido > 0 || vel < 8) {
      a.drift = 0; // un golpe corta el derrape sin premio
      a.carga = 0;
    } else if (!e.derrape) {
      if (a.carga >= CARGA_1) {
        a.turbo = Math.max(a.turbo, a.carga >= CARGA_2 ? 1 : 0.5);
        a.premio = a.carga >= CARGA_2 ? 2 : 1;
      }
      a.drift = 0;
      a.carga = 0;
      a.salida = 0.5;
    }
    a.derrape = a.drift !== 0 && a.enPiso;
  }

  // El auto apunta hacia adentro de la curva y la trayectoria gira más lento que la trompa.
  // Doblar hacia adentro cierra la curva; hacia afuera la abre.
  moverDerrapando(a, e) {
    const dt = PASO, adentro = a.volante * a.drift;
    let vel = Math.hypot(a.vx, a.vz), rumbo = Math.atan2(a.vx, a.vz);
    rumbo += a.drift * (1.15 + adentro * 0.95) * (a.hielo ? 0.75 : 1) * dt;
    const angulo = a.drift * (0.8 + adentro * 0.26);
    a.yaw += difAngulo(rumbo + angulo, a.yaw) * Math.min(1, dt * 7);
    const max = (a.turbo > 0 ? VEL_TURBO : VEL_MAX * 0.94) * a.habilidad;
    if (e.freno > 0) vel -= 30 * dt;
    else if (vel > max) vel -= 9 * dt;
    else if (e.acel > 0) vel = Math.min(max, vel + 14 * dt);
    else vel -= 5 * dt;
    a.vx = Math.sin(rumbo) * vel;
    a.vz = Math.cos(rumbo) * vel;
    a.carga += dt * (0.7 + 0.4 * adentro);
  }

  haySuelo(l) {
    if (l.p.tipo === 'hueco') return false;
    if (l.p.tipo !== 'losas') return true;
    return !losaCaida(this.losas.get(l.p.i)[indiceLosa(l.p, l.s, l.d)], this.t);
  }

  pisar(l) {
    if (l.p.tipo !== 'losas') return;
    const losas = this.losas.get(l.p.i), k = indiceLosa(l.p, l.s, l.d);
    if (losas[k] === undefined || this.t - losas[k] >= LOSA_VUELVE) losas[k] = this.t;
  }

  reaparecer(a) {
    const p = this.pista.piezas[a.control];
    const q = this.pista.enPieza(p, a.control === 0 ? 24 : 3, a.jugador ? 0 : (this.rnd() - 0.5) * 6);
    Object.assign(a, {
      x: q.x, y: q.y, z: q.z, yaw: q.yaw, vx: 0, vy: 0, vz: 0, pieza: p.i, enPiso: true,
      aturdido: 0, turbo: 0, drift: 0, carga: 0, salida: 0, derrape: false, fantasmal: 1.5, volante: 0, reaparecio: true,
    });
    a.caidas++;
    this.ubicar(a);
  }

  chocarAutos() {
    for (let i = 0; i < this.autos.length; i++) {
      for (let j = i + 1; j < this.autos.length; j++) {
        const a = this.autos[i], b = this.autos[j];
        if (a.fantasmal > 0 || b.fantasmal > 0 || Math.abs(a.y - b.y) > 1.2) continue;
        const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz);
        if (dist >= RADIO_AUTO * 2 || dist < 1e-4) continue;
        const nx = dx / dist, nz = dz / dist, h = (RADIO_AUTO * 2 - dist) / 2;
        a.x -= nx * h; a.z -= nz * h; b.x += nx * h; b.z += nz * h;
        const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (v > 0) {
          const imp = v * 0.75;
          a.vx -= nx * imp; a.vz -= nz * imp; b.vx += nx * imp; b.vz += nz * imp;
          if (v > 6) { a.golpe = Math.max(a.golpe, v * 0.6); b.golpe = Math.max(b.golpe, v * 0.6); }
        }
      }
    }
  }

  // Rivales: siguen un carril, esquivan lo que pueden y a veces se equivocan.
  pensar(a) {
    const vel = Math.hypot(a.vx, a.vz);
    const e = { acel: 1, freno: 0, giro: 0, derrape: false };
    if (a.jugador) return { ...e, acel: 0 };
    let carril = a.carril;
    for (const o of this.obstaculos) {
      const falta = o.sg - a.avance;
      if (falta < -1 || falta > 32) continue;
      if (o.tipo === 'bocha') {
        if (Math.abs(carril - o.d) >= o.radio + 1.8) continue;
        const lado = o.d > 1 ? -1 : o.d < -1 ? 1 : a.lado;
        carril = o.d + lado * (o.radio + 2.4);
      } else if (o.tipo === 'mazo') {
        // Calcula dónde va a estar el mazo al llegar y pasa por el otro lado.
        const lat = Math.sin(mazoAngulo(o, this.t + falta / Math.max(vel, 12)));
        carril = -Math.sign(lat) * 3.8;
      } else if (o.tipo === 'empujador') carril = -o.lado * (o.ancho / 2 - 1.9);
      else if (o.tipo === 'viento') carril = o.lado * 3;
      else if (o.tipo === 'aspa') carril = a.lado * (o.ancho / 2 - 1.5);
      else if (o.tipo === 'puertas') {
        const abierta = o.puertas.filter((q) => q.rota || (a.sabePuertas && q.floja));
        const opciones = abierta.length ? abierta : o.puertas;
        carril = opciones.reduce((m, q) => (Math.abs(q.d - carril) < Math.abs(m.d - carril) ? q : m)).d;
      }
      break;
    }
    const meta = this.pista.punto(a.avance + 7 + vel * 0.38, carril);
    const dif = difAngulo(Math.atan2(meta.x - a.x, meta.z - a.z), a.yaw);
    e.giro = limitar(dif * 3, -1, 1);
    if (Math.abs(dif) > 0.7 && vel > 12) e.acel = 0;

    if (a.avance > a.mejor + 2) { a.mejor = a.avance; a.sinAvanzar = 0; } else a.sinAvanzar += PASO;
    a.quieto = vel < 2.5 ? a.quieto + PASO : 0;
    if (a.quieto > 0.8) { a.marchaAtras = 0.7; a.quieto = 0; a.sabePuertas = true; }
    if (a.marchaAtras > 0) { a.marchaAtras -= PASO; return { acel: 0, freno: 1, giro: -e.giro, derrape: false }; }
    if (a.sinAvanzar > 9) { a.sinAvanzar = 0; a.mejor = 0; a.lado *= -1; this.reaparecer(a); }
    return e;
  }

  posiciones() {
    return [...this.autos].sort((a, b) => {
      if (a.llegada !== null || b.llegada !== null) return (a.llegada ?? Infinity) - (b.llegada ?? Infinity);
      return b.avance - a.avance;
    });
  }
}
