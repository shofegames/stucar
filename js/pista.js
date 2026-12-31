// Geometría de las pistas y obstáculos. Sin gráficos: se puede simular en Node.
// Ejes: Y arriba. Con yaw 0 se avanza hacia +Z y la izquierda es +X.
// "s" es la distancia a lo largo de la pista y "d" el desvío lateral (izquierda positivo).

export const RADIO_AUTO = 1.1;
export const ALTO_CAPA = 9;

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
export const difAngulo = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

// Altura y pendiente dentro de una pieza.
function perfil(p, s) {
  if (!p.sube) return [0, 0];
  const t = Math.min(1, Math.max(0, s / p.largo));
  if (p.tipo === 'salto') return [p.sube * t * t, (2 * p.sube * t) / p.largo];
  return [p.sube * t * t * (3 - 2 * t), (p.sube * 6 * t * (1 - t)) / p.largo];
}

export class Pista {
  constructor(def) {
    this.def = def;
    this.nombre = def.nombre;
    this.piezas = [];
    let x = 0, y = 0, z = 0, yaw = 0, inicio = 0;
    for (const o of def.piezas) {
      const p = { ancho: def.ancho ?? 12, baranda: true, sube: 0, obs: [], ...o, x, y, z, yaw, inicio, i: this.piezas.length };
      if (p.tipo === 'curva') {
        p.dir = Math.sign(p.angulo);
        p.arco = (Math.abs(p.angulo) * Math.PI) / 180;
        p.largo = p.arco * p.radio;
        p.cx = x + Math.cos(yaw) * p.radio * p.dir;
        p.cz = z - Math.sin(yaw) * p.radio * p.dir;
      }
      this.piezas.push(p);
      if (o.capa !== undefined) {
        // Arena: pisos apilados en el mismo lugar.
        Object.assign(p, { x: 0, y: -o.capa * ALTO_CAPA, z: 0, yaw: 0, inicio: 0, baranda: false });
        p.minY = p.y;
        inicio = p.largo;
        continue;
      }
      const fin = this.enPieza(p, p.largo, 0);
      x = fin.x; z = fin.z; yaw = fin.yaw;
      y += p.sube;
      p.minY = Math.min(p.y, y);
      inicio += p.largo;
    }
    this.largo = inicio;
    this.meta = inicio - 26;
  }

  enPieza(p, s, d) {
    const [h, m] = perfil(p, s);
    if (p.tipo === 'curva') {
      const yaw = p.yaw + (p.dir * s) / p.radio;
      const r = d - p.dir * p.radio;
      return { x: p.cx + Math.cos(yaw) * r, y: p.y + h, z: p.cz - Math.sin(yaw) * r, yaw, pend: m };
    }
    const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    return { x: p.x + sn * s + cs * d, y: p.y + h, z: p.z + cs * s - sn * d, yaw: p.yaw, pend: m };
  }

  punto(sGlobal, d = 0) {
    const s = Math.max(0, Math.min(this.largo - 0.01, sGlobal));
    let p = this.piezas[0];
    for (const q of this.piezas) if (q.inicio <= s) p = q;
    return this.enPieza(p, s - p.inicio, d);
  }

  // Coordenadas (s, d) de un punto del mundo dentro de una pieza, o null si queda fuera.
  local(p, x, z) {
    let s, d, yaw = p.yaw;
    if (p.tipo === 'curva') {
      const vx = x - p.cx, vz = z - p.cz;
      const r = Math.hypot(vx, vz);
      if (r < 0.01) return null;
      d = p.dir * (p.radio - r);
      yaw = Math.atan2((p.dir * vz) / r, (-p.dir * vx) / r);
      s = p.dir * difAngulo(yaw, p.yaw + (p.dir * p.arco) / 2) * p.radio + p.largo / 2;
    } else {
      const vx = x - p.x, vz = z - p.z;
      const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
      s = vx * sn + vz * cs;
      d = vx * cs - vz * sn;
    }
    if (s < -0.02 || s > p.largo + 0.02 || Math.abs(d) > p.ancho / 2) return null;
    if (p.tipo === 'disco' && Math.hypot(s - p.largo / 2, d) > p.largo / 2) return null;
    const [h, pend] = perfil(p, s);
    return { p, s, d, yaw, y: p.y + h, pend };
  }

  // Solo mira piezas cercanas a la última pisada: así no hay atajos.
  buscar(x, z, desde) {
    for (let i = Math.min(this.piezas.length - 1, desde + 3); i >= Math.max(0, desde - 1); i--) {
      const l = this.local(this.piezas[i], x, z);
      if (l) return l;
    }
    return null;
  }

  // Busca tramos que se crucen a una altura parecida. Devuelve la distancia, o null.
  cruce() {
    const min = Math.max(...this.piezas.map((p) => p.ancho)) + 5;
    const m = [];
    for (let s = 0; s < this.largo; s += 5) m.push(this.punto(s));
    for (let i = 0; i < m.length; i++) for (let j = i + Math.ceil(min / 1.8); j < m.length; j++) {
      if (Math.abs(m[i].y - m[j].y) < 9 && Math.hypot(m[i].x - m[j].x, m[i].z - m[j].z) < min) return j * 5;
    }
    return null;
  }

  largada(n, total = 12) {
    if (this.def.arena) {
      // En ronda, mirando de costado al centro.
      const p = this.piezas[0], an = ((n + 0.5) / total) * TAU, m = p.largo / 2;
      return { x: Math.sin(an) * m * 0.66, y: 0, z: m + Math.cos(an) * m * 0.66, yaw: an + Math.PI / 2 };
    }
    const cols = this.piezas[0].ancho >= 20 ? 5 : 3;
    const s = 24 - Math.floor(n / cols) * 5.5;
    return this.punto(s, ((n % cols) - (cols - 1) / 2) * 3.6);
  }

  crearObstaculos(semilla) {
    const rnd = azar(semilla);
    const lista = [];
    for (const p of this.piezas) {
      for (const o of p.obs) {
        const base = this.enPieza(p, o.s, o.d || 0);
        const ob = { fase: 0, d: 0, ...o, ...base, sg: p.inicio + o.s, ancho: p.ancho, pieza: p.i, p };
        if (o.tipo === 'puertas') {
          const n = Math.round(p.ancho / 3);
          const orden = Array.from({ length: n }, (_, k) => k).sort(() => rnd() - 0.5);
          ob.puertas = [];
          for (let k = 0; k < n; k++) {
            const d = -p.ancho / 2 + (p.ancho / n) * (k + 0.5);
            ob.puertas.push({ ...this.enPieza(p, o.s, d), d, medio: p.ancho / n / 2, floja: orden[k] < n * 0.45, rota: false });
          }
        }
        lista.push(ob);
      }
    }
    return lista;
  }
}

// ---------- Movimiento de los obstáculos en función del tiempo ----------

// Con "acel" el aspa va cada vez más rápido (rondas de supervivencia).
export const aspaVel = (o, t) => o.vel + Math.sign(o.vel) * (o.acel || 0) * Math.max(0, t);
export const aspaAngulo = (o, t) => o.yaw + o.fase + o.vel * (o.acel ? Math.max(0, t) : t) + Math.sign(o.vel) * 0.5 * (o.acel || 0) * Math.max(0, t) ** 2;
// Bolas: bajan rodando hacia los autos una y otra vez.
export const bolaS = (o, t) => -((((o.vel * t + o.fase) % o.recorrido) + o.recorrido) % o.recorrido);
// Barreras: cubren todo el ancho y van y vienen. Hay que saltarlas.
export const barreraS = (o, t) => o.rango * Math.sin(o.vel * t + o.fase);
export const ALTO_SALTABLE = 1.15;
export const mazoAngulo = (o, t) => 1.0 * Math.sin(o.vel * t + o.fase);
export const MAZO_LARGO = 8.2, MAZO_ALTO = 9.6, MAZO_RADIO = 1.7;
export const empujadorD = (o, t) => o.lado * (o.ancho / 2 + 2.2 - (o.ancho * 0.36) * (1 + Math.sin(o.vel * t + o.fase)));
export const EMPUJADOR = { medioS: 1.6, medioD: 3.2 };

// Separa el auto y le da velocidad según el golpe. (nx, nz) apunta hacia el auto.
function golpear(a, nx, nz, hundido, velObs, rebote, aturde, salto) {
  a.x += nx * hundido;
  a.z += nz * hundido;
  const vn = a.vx * nx + a.vz * nz;
  const fuerza = Math.max(0, velObs) + rebote;
  if (vn < fuerza) {
    const impacto = fuerza - vn;
    a.vx += nx * impacto;
    a.vz += nz * impacto;
    if (impacto > 5) {
      a.vy = Math.max(a.vy, salto);
      a.aturdido = Math.max(a.aturdido, aturde);
      a.golpe = Math.max(a.golpe, impacto);
    }
  }
}

// Caja orientada contra el círculo del auto. Devuelve si se tocaron.
function caja(a, x, z, yaw, medioD, medioS, resolver) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const vx = a.x - x, vz = a.z - z;
  const s = vx * sn + vz * cs, d = vx * cs - vz * sn;
  const qs = Math.max(-medioS, Math.min(medioS, s)), qd = Math.max(-medioD, Math.min(medioD, d));
  let es = s - qs, ed = d - qd, dist = Math.hypot(es, ed), hundido;
  if (dist >= RADIO_AUTO) return false;
  if (dist < 1e-4) {
    if (medioS - Math.abs(s) < medioD - Math.abs(d)) { es = Math.sign(s) || 1; ed = 0; hundido = medioS - Math.abs(s) + RADIO_AUTO; }
    else { ed = Math.sign(d) || 1; es = 0; hundido = medioD - Math.abs(d) + RADIO_AUTO; }
  } else { es /= dist; ed /= dist; hundido = RADIO_AUTO - dist; }
  resolver(es * sn + ed * cs, es * cs - ed * sn, hundido, ed);
  return true;
}

// Losas: se caen un rato después de pisarlas y vuelven más tarde.
export const LOSA = 3, LOSA_AGUANTA = 0.5, LOSA_VUELVE = 4;
export const indiceLosa = (p, s, d) => {
  const cols = Math.round(p.ancho / LOSA), filas = Math.round(p.largo / LOSA);
  const c = Math.max(0, Math.min(cols - 1, Math.floor((d + p.ancho / 2) / LOSA)));
  return Math.max(0, Math.min(filas - 1, Math.floor(s / LOSA))) * cols + c;
};
export const losaCaida = (t0, t, vuelve = LOSA_VUELVE) => t0 !== undefined && t - t0 > LOSA_AGUANTA && t - t0 < vuelve;

export const vientoSopla = (o, t) => Math.max(0, Math.sin(o.vel * t + o.fase)) ** 0.5;

export function chocarObstaculo(a, o, t) {
  const dx = a.x - o.x, dz = a.z - o.z;
  if (dx * dx + dz * dz > 900 && o.tipo !== 'bola') return;
  const alto = a.y - o.y;
  if (alto < -1.5) return;

  if (o.tipo === 'aspa') {
    if (alto > ALTO_SALTABLE) return;
    const ang0 = aspaAngulo(o, t);
    for (let k = 0; k < o.brazos; k++) {
      const an = ang0 + (k * TAU) / o.brazos;
      const ux = Math.sin(an), uz = Math.cos(an);
      const u = Math.max(0, Math.min(o.largo, dx * ux + dz * uz));
      const ex = dx - ux * u, ez = dz - uz * u;
      const dist = Math.hypot(ex, ez), min = RADIO_AUTO + (u < 0.5 ? 1 : 0.45);
      if (dist < min && dist > 1e-4) {
        const nx = ex / dist, nz = ez / dist;
        // Velocidad del brazo en ese punto: gira con yaw creciente.
        const v = (uz * nx - ux * nz) * aspaVel(o, t) * u;
        golpear(a, nx, nz, min - dist, v, 5, 0.45, 5);
      }
    }
  } else if (o.tipo === 'mazo') {
    const an = mazoAngulo(o, t);
    const lat = Math.sin(an) * MAZO_LARGO;
    const cs = Math.cos(o.yaw), sn = Math.sin(o.yaw);
    const ex = dx - cs * lat, ez = dz + sn * lat;
    const ey = alto + 0.6 - (MAZO_ALTO - Math.cos(an) * MAZO_LARGO);
    const dist = Math.hypot(ex, ey, ez), min = RADIO_AUTO + MAZO_RADIO;
    if (dist < min) {
      const h = Math.hypot(ex, ez) || 1;
      const nx = ex / h, nz = ez / h;
      const vLat = Math.cos(an) * MAZO_LARGO * 1.0 * o.vel * Math.cos(o.vel * t + o.fase);
      golpear(a, nx, nz, min - dist, vLat * (cs * nx - sn * nz), 9, 0.6, 7);
    }
  } else if (o.tipo === 'bola') {
    const u = bolaS(o, t), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    const ex = dx - sn * u, ez = dz - cs * u, dist = Math.hypot(ex, ez), min = RADIO_AUTO + o.radio * 0.85;
    const [h] = perfil(o.p, Math.max(0, o.s + u));
    if (dist < min && dist > 1e-4 && a.y - (o.p.y + h) < o.radio * 2) {
      const nx = ex / dist, nz = ez / dist;
      golpear(a, nx, nz, min - dist, -(sn * nx + cs * nz) * o.vel, 7, 0.5, 7);
    }
  } else if (o.tipo === 'barrera') {
    if (alto > ALTO_SALTABLE) return;
    const u = barreraS(o, t), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    const v = o.rango * o.vel * Math.cos(o.vel * t + o.fase);
    caja(a, o.x + sn * u, o.z + cs * u, o.yaw, o.ancho / 2, 0.3, (nx, nz, h) => golpear(a, nx, nz, h, v * (sn * nx + cs * nz), 5, 0.35, 4));
  } else if (o.tipo === 'empujador') {
    if (alto > 2) return;
    const d = empujadorD(o, t);
    const v = -o.lado * o.ancho * 0.36 * o.vel * Math.cos(o.vel * t + o.fase);
    const cs = Math.cos(o.yaw), sn = Math.sin(o.yaw);
    caja(a, o.x + cs * d, o.z - sn * d, o.yaw, EMPUJADOR.medioD, EMPUJADOR.medioS,
      (nx, nz, h, ed) => golpear(a, nx, nz, h, v * ed, 3, 0.35, 3));
  } else if (o.tipo === 'bocha') {
    if (alto > 2.2) return;
    const dist = Math.hypot(dx, dz), min = RADIO_AUTO + o.radio;
    if (dist < min && dist > 1e-4) {
      golpear(a, dx / dist, dz / dist, min - dist, 0, 13, 0.3, 4);
      o.toque = t;
    }
  } else if (o.tipo === 'puertas') {
    if (alto > 3.2) return;
    for (const q of o.puertas) {
      if (q.rota) continue;
      caja(a, q.x, q.z, q.yaw, q.medio, 0.35, (nx, nz, h) => {
        if (q.floja) {
          q.rota = true; q.cuando = t; q.vx = a.vx; q.vz = a.vz;
          a.vx *= 0.8; a.vz *= 0.8;
          a.golpe = Math.max(a.golpe, 8);
        } else golpear(a, nx, nz, h, 0, 4, 0.25, 0);
      });
    }
  } else if (o.tipo === 'viento') {
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    if (alto < 4 && Math.abs(dx * sn + dz * cs) < 5) {
      const f = -o.lado * o.fuerza * vientoSopla(o, t) / 120;
      a.vx += cs * f;
      a.vz -= sn * f;
    }
  } else if (o.tipo === 'trampolin') {
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    if (alto < 0.3 && Math.abs(dx * sn + dz * cs) < 1.8 && Math.abs(dx * cs - dz * sn) < o.ancho / 2) {
      a.vy = 15;
      a.salto = true;
      o.toque = t;
    }
  } else if (o.tipo === 'turbo') {
    if (alto > 0.6) return;
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    if (Math.abs(dx * sn + dz * cs) < 2.5 && Math.abs(dx * cs - dz * sn) < 2) a.turbo = 0.9;
  }
}
