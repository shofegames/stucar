import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Carrera, PASO } from './carrera.js';
import { PISTAS } from './pistas.js';
import { crearMundo, liberar } from './mundo.js';
import { iniciarSonido, alternarSonido, sonarMotor, sonarGolpe, sonarControl, sonarFinal, nota, mudo } from './sonido.js';

const $ = (id) => document.getElementById(id);
const NOMBRES = ['Tuerca', 'Chispa', 'Nafta', 'Bujía', 'Pistón', 'Turbina', 'Rulemán', 'Embrague', 'Volantazo', 'Caño', 'Patín'];
const COLORES = [0xff4438, 0x2f7bff, 0xffc21a, 0x25c26e, 0xb04dff, 0xff7ac0];
const COLORES_RIVAL = [0x2f7bff, 0xffc21a, 0x25c26e, 0xb04dff, 0xff7ac0, 0xff8a1f, 0x19c8d8, 0xf2f2f2, 0x7a5af5, 0xa3d92b, 0x3b4252];
const CUPOS = [8, 4, 1]; // cuántos pasan en cada ronda del torneo
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem('stucar.' + k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem('stucar.' + k, JSON.stringify(v)); } catch { /* sin espacio */ } };
const formato = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const tactil = matchMedia('(pointer: coarse)').matches;

const render = new THREE.WebGLRenderer({ antialias: true, canvas: $('lienzo') });
render.setPixelRatio(Math.min(devicePixelRatio, tactil ? 1.5 : 2));
render.shadowMap.enabled = true;
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(65, 1, 0.3, 1200);
const luzCielo = new THREE.HemisphereLight(0xffffff, 0x8090b0, 1.7);
const sol = new THREE.DirectionalLight(0xfff2dc, 2.4);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 180 });
sol.shadow.normalBias = 0.05;
escena.add(luzCielo, sol, sol.target);
function ajustar() {
  render.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight;
  camara.updateProjectionMatrix();
}
addEventListener('resize', ajustar);
ajustar();

// ---------- Autos ----------
let modelo;
function crearCoche(color, fantasma = false) {
  const g = modelo.clone(true);
  g.traverse((m) => {
    if (!m.isMesh) return;
    m.userData.compartida = true;
    m.castShadow = !fantasma;
    if (m.material.name === 'Pintura' || fantasma) {
      m.material = m.material.clone();
      if (m.material.name === 'Pintura') m.material.color.set(color);
      if (fantasma) Object.assign(m.material, { transparent: true, opacity: 0.3, depthWrite: false });
    }
  });
  const ruedas = ['Rueda_DI', 'Rueda_DD', 'Rueda_AI', 'Rueda_AD'].map((n) => g.getObjectByName(n));
  for (const r of ruedas) r.rotation.order = 'YXZ';
  g.rotation.order = 'YXZ';
  g.userData = { ruedas, giro: 0, cabeceo: 0, rolido: 0 };
  return g;
}

function moverCoche(g, a, alfa, dt) {
  const p = a.previo;
  // Interpola entre pasos de física para que se vea fluido a cualquier frecuencia.
  g.position.set(p.x + (a.x - p.x) * alfa, p.y + (a.y - p.y) * alfa, p.z + (a.z - p.z) * alfa);
  const yaw = p.yaw + (a.yaw - p.yaw) * alfa;
  const u = g.userData, vel = a.vx * Math.sin(yaw) + a.vz * Math.cos(yaw);
  const sigue = Math.min(1, dt * 12);
  const cab = a.enPiso ? -Math.atan(a.pend) : THREE.MathUtils.clamp(-a.vy * 0.025, -0.35, 0.35);
  u.cabeceo += (cab - u.cabeceo) * sigue;
  const rol = a.enPiso ? a.volante * vel * -0.0035 : a.volante * -0.12;
  u.rolido += (rol + (a.aturdido > 0 ? Math.sin(a.aturdido * 40) * 0.12 : 0) - u.rolido) * sigue;
  g.rotation.set(u.cabeceo, yaw, u.rolido);
  u.giro += (vel / 0.34) * dt;
  u.ruedas.forEach((r, i) => r.rotation.set(u.giro, i < 2 ? a.volante * 0.45 : 0, 0));
  g.visible = a.fantasmal <= 0 || Math.floor(a.fantasmal * 10) % 2 === 0;
}

// ---------- Humo y chispas ----------
const N_PART = 220;
const particulas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial(), N_PART);
particulas.frustumCulled = false;
const datosPart = Array.from({ length: N_PART }, () => ({ vida: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
let sigPart = 0;
const _m = new THREE.Matrix4(), _c = new THREE.Color();
for (let i = 0; i < N_PART; i++) { particulas.setMatrixAt(i, _m.makeScale(0, 0, 0)); particulas.setColorAt(i, _c); }
escena.add(particulas);
function chispa(x, y, z, color, fuerza) {
  const i = sigPart++ % N_PART, r = () => (Math.random() - 0.5) * fuerza;
  Object.assign(datosPart[i], { vida: 1, x, y, z, vx: r(), vy: Math.random() * fuerza * 0.6, vz: r() });
  particulas.setColorAt(i, _c.set(color));
  particulas.instanceColor.needsUpdate = true;
}
function moverParticulas(dt) {
  datosPart.forEach((p, i) => {
    if (p.vida <= 0) return;
    p.vida = Math.max(0, p.vida - dt * 2.2);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    particulas.setMatrixAt(i, _m.makeScale(p.vida, p.vida, p.vida).setPosition(p.x, p.y, p.z));
  });
  particulas.instanceMatrix.needsUpdate = true;
}

// ---------- Entrada ----------
const teclas = new Set();
const toque = { izq: false, der: false, freno: false, derrape: false };
const USADAS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (USADAS.includes(e.code) && !(e.target.closest && e.target.closest('button') && !enCarrera())) e.preventDefault();
  if (e.repeat) return;
  teclas.add(e.code);
  if (e.code === 'KeyM') { alternarSonido(); textoSonido(); }
  if (!juego) return;
  if (e.code === 'KeyR' && enCarrera()) reaparecer();
  if (e.code === 'KeyT' && juego.modo === 'reloj') empezarReloj(juego.iPista);
  if (e.code === 'Escape') irAlMenu();
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());
for (const b of document.querySelectorAll('[data-toque]')) {
  const poner = (v) => (e) => { e.preventDefault(); toque[b.dataset.toque] = v; };
  b.addEventListener('pointerdown', poner(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, poner(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
function leerEntrada() {
  const t = (...k) => k.some((c) => teclas.has(c));
  const freno = t('ArrowDown', 'KeyS') || toque.freno;
  return {
    acel: (t('ArrowUp', 'KeyW') || tactil) && !freno ? 1 : 0,
    freno: freno ? 1 : 0,
    giro: (t('ArrowLeft', 'KeyA') || toque.izq ? 1 : 0) - (t('ArrowRight', 'KeyD') || toque.der ? 1 : 0),
    derrape: t('Space', 'ShiftLeft') || toque.derrape,
  };
}

// ---------- Partida ----------
let juego = null;
let colorJugador = leer('color', COLORES[0]);
const enCarrera = () => juego && !juego.demo && !juego.terminado;

function montar(iPista, opciones) {
  if (juego) {
    escena.remove(juego.mundo.grupo, juego.coches);
    liberar(juego.mundo.grupo);
  }
  const def = PISTAS[iPista];
  const carrera = new Carrera(def, opciones);
  const mundo = crearMundo(carrera);
  const coches = new THREE.Group();
  escena.add(mundo.grupo, coches);
  escena.background = new THREE.Color(def.colores.cielo);
  escena.fog = new THREE.Fog(def.colores.cielo, 130, 420);
  for (const p of datosPart) if (p.vida > 0) p.vida = 0.001;
  juego = { iPista, carrera, mundo, coches, acum: 0, terminado: false, camYaw: null, cuenta: 4, temblor: 0, ...opciones };
  for (const a of carrera.autos) {
    a.previo = { x: a.x, y: a.y, z: a.z, yaw: a.yaw };
    a.corredor = a.jugador ? { nombre: 'Vos', color: colorJugador } : (opciones.corredores?.[a.id - 1] ?? { nombre: NOMBRES[a.id - 1], color: COLORES_RIVAL[a.id - 1] });
    a.coche = crearCoche(a.corredor.color);
    coches.add(a.coche);
  }
  mostrar(null);
  $('hud').hidden = !!opciones.demo;
  $('tactil').hidden = !!opciones.demo || !tactil;
  $('aviso').textContent = '';
  return juego;
}

function reaparecer() {
  const a = juego.carrera.jugador;
  if (juego.carrera.t > 0 && a.llegada === null) juego.carrera.reaparecer(a);
}

let torneo = null;
function empezarTorneo() {
  iniciarSonido();
  torneo = { ronda: 0, corredores: NOMBRES.map((nombre, i) => ({ nombre, color: COLORES_RIVAL[i] })) };
  empezarRonda();
}
function empezarRonda() {
  montar(torneo.ronda, { modo: 'torneo', rivales: torneo.corredores.length, corredores: torneo.corredores, semilla: 1 + Math.floor(Math.random() * 1e6) });
  const n = CUPOS[torneo.ronda];
  $('objetivo').textContent = n === 1 ? 'Final: gana uno solo' : `Ronda ${torneo.ronda + 1}: pasan ${n}`;
}
function empezarReloj(i) {
  iniciarSonido();
  torneo = null;
  montar(i, { modo: 'reloj', rivales: 0, semilla: 1 });
  const marca = leer('marca' + i, null);
  $('objetivo').textContent = marca ? `Mejor: ${formato(marca.tiempo)}` : 'Marcá tu primer tiempo';
  juego.grabado = [];
  if (marca) {
    juego.fantasma = { datos: marca.recorrido, coche: crearCoche(colorJugador, true) };
    juego.coches.add(juego.fantasma.coche);
  }
}

function terminar(paso) {
  juego.terminado = true;
  const c = juego.carrera, a = c.jugador;
  $('hud').hidden = true;
  $('tactil').hidden = true;
  sonarFinal(paso);
  let titulo, texto, boton, accion, lista = [];
  if (juego.modo === 'reloj') {
    const k = 'marca' + juego.iPista, i = juego.iPista, antes = leer(k, null);
    const record = !antes || a.llegada < antes.tiempo;
    if (record) guardar(k, { tiempo: a.llegada, recorrido: juego.grabado });
    titulo = record ? '¡Récord!' : formato(a.llegada);
    texto = record ? `${formato(a.llegada)}${antes ? ` · ${(antes.tiempo - a.llegada).toFixed(2)} s menos que antes` : ''}` : `Te faltaron ${(a.llegada - antes.tiempo).toFixed(2)} s para tu récord`;
    boton = 'Otra vez';
    accion = () => empezarReloj(i);
  } else {
    const cupo = CUPOS[torneo.ronda], orden = c.posiciones();
    const puesto = orden.indexOf(a) + 1;
    lista = orden.map((q, i) => ({ ...q.corredor, puesto: i + 1, pasa: i < cupo, yo: q === a }));
    if (!paso) {
      titulo = '¡Eliminado!';
      texto = `Quedaste ${puesto}.º y ${cupo === 1 ? 'ganaba uno solo' : `pasaban ${cupo}`}`;
      boton = 'Jugar de nuevo';
      accion = empezarTorneo;
    } else if (cupo === 1) {
      titulo = '¡Ganaste el torneo!';
      texto = `Final en ${formato(a.llegada)}`;
      boton = 'Jugar de nuevo';
      accion = empezarTorneo;
    } else {
      titulo = '¡Clasificaste!';
      texto = `Llegaste ${puesto}.º en ${formato(a.llegada)}`;
      boton = 'Siguiente pista';
      accion = () => {
        torneo.corredores = orden.filter((q) => q !== a).slice(0, cupo - 1).map((q) => q.corredor);
        torneo.ronda++;
        empezarRonda();
      };
    }
  }
  $('resTitulo').textContent = titulo;
  $('resTexto').textContent = texto;
  $('resLista').replaceChildren(...lista.map((q) => {
    const li = document.createElement('li');
    li.className = (q.pasa ? 'pasa' : 'fuera') + (q.yo ? ' yo' : '');
    const n = document.createElement('b'), pinta = document.createElement('i');
    n.textContent = q.puesto;
    pinta.style.background = '#' + q.color.toString(16).padStart(6, '0');
    li.append(n, pinta, q.nombre);
    return li;
  }));
  $('resSeguir').textContent = boton;
  $('resSeguir').onclick = accion;
  const deEsta = juego;
  setTimeout(() => { if (juego === deEsta) { mostrar('resultado'); $('resSeguir').focus(); } }, 900);
}

// ---------- Pantallas ----------
function mostrar(id) {
  for (const p of ['menu', 'resultado']) $(p).hidden = p !== id;
}
const textoSonido = () => { $('sonido').textContent = mudo ? 'Sonido: no' : 'Sonido: sí'; };
function irAlMenu() {
  torneo = null;
  montar(0, { demo: true, rivales: 9, semilla: 1 + Math.floor(Math.random() * 1e6) });
  juego.carrera.jugador.coche.visible = false;
  $('listaPistas').replaceChildren(...PISTAS.map((p, i) => {
    const b = document.createElement('button'), marca = leer('marca' + i, null), t = document.createElement('span');
    b.className = 'pista';
    b.style.setProperty('--c', '#' + p.colores.borde.toString(16).padStart(6, '0'));
    t.textContent = marca ? formato(marca.tiempo) : 'sin tiempo';
    b.append(p.nombre, t);
    b.onclick = () => empezarReloj(i);
    return b;
  }));
  mostrar('menu');
}
COLORES.forEach((c, i) => {
  const b = document.createElement('button');
  b.style.background = '#' + c.toString(16).padStart(6, '0');
  b.setAttribute('aria-label', 'Color ' + ['rojo', 'azul', 'amarillo', 'verde', 'violeta', 'rosa'][i]);
  b.setAttribute('aria-pressed', c === colorJugador);
  b.onclick = () => {
    colorJugador = c;
    guardar('color', c);
    for (const o of $('colores').children) o.setAttribute('aria-pressed', o === b);
  };
  $('colores').append(b);
});
$('torneo').onclick = empezarTorneo;
$('resMenu').onclick = irAlMenu;
$('salir').onclick = irAlMenu;
$('volver').onclick = () => { if (enCarrera()) reaparecer(); $('volver').blur(); };
$('sonido').onclick = () => { iniciarSonido(); alternarSonido(); textoSonido(); };
textoSonido();

let relojAviso;
function avisar(txt, ms = 900) {
  const el = $('aviso');
  el.textContent = txt;
  el.classList.remove('salta');
  void el.offsetWidth;
  el.classList.add('salta');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { el.textContent = ''; }, ms);
}

// ---------- Bucle ----------
function simular(dt) {
  const c = juego.carrera, yo = c.jugador;
  juego.acum += dt;
  const entrada = juego.demo ? null : leerEntrada();
  while (juego.acum >= PASO) {
    juego.acum -= PASO;
    for (const a of c.autos) Object.assign(a.previo, { x: a.x, y: a.y, z: a.z, yaw: a.yaw });
    if (juego.demo) yo.fantasmal = 1;
    c.paso(entrada);
    for (const a of c.autos) {
      if (a.reaparecio) {
        a.reaparecio = false;
        Object.assign(a.previo, { x: a.x, y: a.y, z: a.z, yaw: a.yaw });
        if (a === yo) juego.camYaw = null;
      }
      if (a.golpe > 0) {
        if (a.golpe > 5) for (let i = 0; i < 7; i++) chispa(a.x, a.y + 0.7, a.z, i % 2 ? 0xffd23f : 0xffffff, 12);
        if (a === yo && !juego.demo) { sonarGolpe(a.golpe); juego.temblor = Math.min(0.6, a.golpe * 0.03); }
        a.golpe = 0;
      }
    }
    if (juego.modo === 'reloj' && c.t >= 0 && yo.llegada === null && juego.grabado.length < c.t * 20) {
      juego.grabado.push([yo.x, yo.y, yo.z, yo.yaw].map((v) => Math.round(v * 100) / 100));
    }
  }
  for (const a of c.autos) {
    if (a.enPiso && (a.derrape || a.turbo > 0) && Math.hypot(a.vx, a.vz) > 10 && Math.random() < dt * 40) {
      chispa(a.x - Math.sin(a.yaw) * 1.2, a.y + 0.25, a.z - Math.cos(a.yaw) * 1.2, a.turbo > 0 ? 0x19e6ff : 0xffffff, 3);
    }
  }
  if (juego.demo) {
    if (c.llegados.length >= 5 || c.t > 70) irAlMenu();
    return;
  }
  const falta = Math.ceil(-c.t);
  if (c.t < 0 && falta < juego.cuenta) { juego.cuenta = falta; avisar(String(falta)); nota(440, 0.14); }
  if (c.t >= 0 && juego.cuenta > 0) { juego.cuenta = 0; avisar('¡Dale!'); nota(880, 0.35); }
  if (yo.nuevoControl) { yo.nuevoControl = false; if (!juego.terminado) { avisar('Control', 600); sonarControl(); } }
  if (!juego.terminado) {
    if (juego.modo === 'reloj') { if (yo.llegada !== null) terminar(true); }
    else {
      const cupo = CUPOS[torneo.ronda], lugar = c.llegados.indexOf(yo);
      if (lugar >= 0 && lugar < cupo) terminar(true);
      else if (c.llegados.length >= cupo) terminar(false);
    }
  }
}

function hud() {
  const c = juego.carrera, yo = c.jugador;
  $('tiempo').textContent = formato(Math.max(0, yo.llegada ?? c.t));
  $('velocidad').textContent = Math.round(Math.hypot(yo.vx, yo.vz) * 5);
  $('barra').style.transform = `scaleX(${Math.min(1, yo.avance / c.pista.meta)})`;
  if (juego.modo === 'torneo') {
    const p = c.posiciones().indexOf(yo) + 1;
    $('puesto').textContent = `${p}.º`;
    $('puesto').classList.toggle('peligro', p > CUPOS[torneo.ronda]);
    $('de').textContent = `de ${c.autos.length}`;
  } else { $('puesto').textContent = ''; $('de').textContent = ''; }
}

const mira = new THREE.Vector3();
function moverCamara(dt) {
  const c = juego.carrera;
  let a = c.jugador;
  if (juego.demo) {
    if (!juego.seguido || juego.seguido.llegada !== null) juego.seguido = c.posiciones().find((q) => !q.jugador && q.llegada === null) ?? c.autos[0];
    a = juego.seguido;
  }
  const p = a.coche.position, vel = Math.hypot(a.vx, a.vz);
  // Mira hacia donde se mueve el auto, no solo hacia donde apunta: ayuda al derrapar.
  let yaw = a.coche.rotation.y;
  if (juego.camYaw === null) { juego.camYaw = yaw; juego.camY = p.y; }
  let d = (yaw - juego.camYaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  juego.camYaw += d * Math.min(1, dt * 5);
  juego.camY += (p.y - juego.camY) * Math.min(1, dt * 9);
  const sn = Math.sin(juego.camYaw), cs = Math.cos(juego.camYaw);
  const atras = juego.demo ? 11 : 7.6, alto = juego.demo ? 6 : 3.7;
  juego.temblor *= Math.exp(-dt * 7);
  const t = juego.temblor;
  camara.position.set(p.x - sn * atras + (Math.random() - 0.5) * t, juego.camY + alto + (Math.random() - 0.5) * t, p.z - cs * atras);
  mira.set(p.x + sn * 5, juego.camY + 1.1, p.z + cs * 5);
  camara.lookAt(mira);
  const vertical = camara.aspect < 1 ? 14 : 0;
  const fov = 62 + vertical + Math.min(16, vel * 0.36);
  camara.fov += (fov - camara.fov) * Math.min(1, dt * 5);
  // Con un panel abierto, corre la vista para que el auto quede en la parte libre.
  const panel = juego.demo || !$('resultado').hidden ? Math.min(430, innerWidth) : 0;
  if (panel && innerWidth > 700) camara.setViewOffset(innerWidth, innerHeight, -panel / 2, 0, innerWidth, innerHeight);
  else camara.clearViewOffset();
  camara.updateProjectionMatrix();
  sol.target.position.set(p.x + sn * 15, p.y, p.z + cs * 15);
  sol.position.copy(sol.target.position).add(mira.set(38, 75, -28));
}

function dibujar(dt) {
  const c = juego.carrera, alfa = juego.acum / PASO;
  for (const a of c.autos) moverCoche(a.coche, a, alfa, dt);
  if (juego.demo) c.jugador.coche.visible = false;
  if (juego.fantasma) {
    const f = juego.fantasma, u = Math.max(0, c.t * 20), i = Math.min(f.datos.length - 1, Math.floor(u)), j = Math.min(f.datos.length - 1, i + 1), k = Math.min(1, u - i);
    const A = f.datos[i], B = f.datos[j];
    if (A) {
      f.coche.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
      f.coche.rotation.y = A[3] + (B[3] - A[3]) * k;
    }
  }
  juego.mundo.animar(c.t, dt);
  moverParticulas(dt);
  moverCamara(dt);
  if (!juego.demo) hud();
  sonarMotor(Math.hypot(c.jugador.vx, c.jugador.vz), teclas.has('ArrowUp') || teclas.has('KeyW') || tactil, enCarrera());
  render.render(escena, camara);
}

let antes = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  simular(dt);
  dibujar(dt);
  requestAnimationFrame(cuadro);
}

// Para pruebas desde la consola: avanza la partida sin esperar.
window.stucar = {
  get juego() { return juego; },
  avanzar(seg, piloto = false) {
    for (let t = 0; t < seg; t += 1 / 60) {
      if (piloto && juego.carrera.t >= 0) {
        const j = juego.carrera.jugador;
        Object.assign(j, { carril: 0, lado: 1, quieto: j.quieto ?? 0, marchaAtras: j.marchaAtras ?? 0, sabePuertas: true, mejor: j.mejor ?? 0, sinAvanzar: j.sinAvanzar ?? 0, jugador: false });
        const e = juego.carrera.pensar(j);
        j.jugador = true;
        teclas.clear();
        if (e.acel) teclas.add('KeyW');
        if (e.freno) teclas.add('KeyS');
        if (e.giro > 0.15) teclas.add('KeyA');
        if (e.giro < -0.15) teclas.add('KeyD');
      }
      simular(1 / 60);
    }
    teclas.clear();
    dibujar(1 / 60);
  },
};

new GLTFLoader().load('modelos/auto.glb', (g) => {
  modelo = g.scene;
  irAlMenu();
  requestAnimationFrame(cuadro);
}, undefined, () => { $('aviso').textContent = 'No se pudo cargar el auto. Recargá la página.'; });
