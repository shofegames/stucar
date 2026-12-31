import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Carrera, PASO, CARGA_1, CARGA_2 } from './carrera.js';
import { PISTAS, BLOQUES, MAX_BLOQUES, pistaDeBloques, aCodigo, deCodigo } from './pistas.js';
import { Pista } from './pista.js';
import { crearMundo, liberar } from './mundo.js';
import { iniciarSonido, alternarSonido, sonarMotor, sonarGolpe, sonarControl, sonarFinal, sonarDerrape, nota, mudo } from './sonido.js';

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
  const rol = a.derrape ? a.drift * -0.13 : a.enPiso ? a.volante * vel * -0.0035 : a.volante * -0.12;
  u.rolido += (rol + (a.aturdido > 0 ? Math.sin(a.aturdido * 40) * 0.12 : 0) - u.rolido) * sigue;
  g.rotation.set(u.cabeceo, yaw, u.rolido);
  u.giro += (vel / 0.34) * dt;
  u.ruedas.forEach((r, i) => r.rotation.set(u.giro, i < 2 ? (a.derrape ? -a.drift * 0.5 : a.volante * 0.45) : 0, 0));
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

// ---------- Huellas de goma ----------
const N_HUELLAS = 700;
const huellas = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x14161c, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
const posHuellas = new THREE.BufferAttribute(new Float32Array(N_HUELLAS * 18), 3);
huellas.geometry.setAttribute('position', posHuellas);
huellas.frustumCulled = false;
escena.add(huellas);
let sigHuella = 0;
function limpiarHuellas() { posHuellas.array.fill(0); posHuellas.needsUpdate = true; }
function marcarHuella(a) {
  if (!a.derrape) { a.huella = null; return; }
  const sn = Math.sin(a.yaw), cs = Math.cos(a.yaw), y = a.y + 0.03;
  const p = [-1, 1].map((l) => [-0.13, 0.13].map((b) => {
    const d = l * 0.8 + b;
    return [a.x - sn * 0.88 + cs * d, y - a.pend * 0.88, a.z - cs * 0.88 - sn * d];
  }));
  if (a.huella) {
    if (Math.hypot(p[0][0][0] - a.huella[0][0][0], p[0][0][2] - a.huella[0][0][2]) < 0.7) return;
    p.forEach(([i2, d2], k) => {
      const [i1, d1] = a.huella[k];
      posHuellas.array.set([...i1, ...d1, ...d2, ...i1, ...d2, ...i2], (sigHuella++ % N_HUELLAS) * 18);
    });
    posHuellas.needsUpdate = true;
  }
  a.huella = p;
}

// ---------- Entrada ----------
const teclas = new Set();
const toque = { izq: false, der: false, freno: false, derrape: false };
const USADAS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (USADAS.includes(e.code) && !(e.target.closest && e.target.closest('button') && !enCarrera())) e.preventDefault();
  if (e.repeat) return;
  teclas.add(e.code);
  if (e.code === 'KeyM') { alternarSonido(); textoSonido(); }
  if (!juego) return;
  if (e.code === 'KeyR' && enCarrera()) reaparecer();
  if (e.code === 'KeyT' && juego.modo === 'reloj') juego.repetir();
  if (e.code === 'Escape') salir();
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
const enCarrera = () => juego && !juego.demo && !juego.editor && !juego.terminado;

function montar(def, opciones) {
  if (juego) {
    escena.remove(juego.mundo.grupo, juego.coches);
    liberar(juego.mundo.grupo);
  }
  const carrera = new Carrera(def, opciones);
  const mundo = crearMundo(carrera, { simple: !!opciones.editor });
  const coches = new THREE.Group();
  escena.add(mundo.grupo, coches);
  escena.background = new THREE.Color(def.colores.cielo);
  escena.fog = new THREE.Fog(def.colores.cielo, 130, 420);
  for (const p of datosPart) if (p.vida > 0) p.vida = 0.001;
  limpiarHuellas();
  juego = { def, carrera, mundo, coches, acum: 0, terminado: false, camYaw: null, cuenta: 4, temblor: 0, ...opciones };
  for (const a of carrera.autos) {
    a.previo = { x: a.x, y: a.y, z: a.z, yaw: a.yaw };
    a.corredor = a.jugador ? { nombre: 'Vos', color: colorJugador } : (opciones.corredores?.[a.id - 1] ?? { nombre: NOMBRES[a.id - 1], color: COLORES_RIVAL[a.id - 1] });
    a.coche = crearCoche(a.corredor.color);
    coches.add(a.coche);
  }
  mostrar(null);
  $('hud').hidden = !!(opciones.demo || opciones.editor);
  $('tactil').hidden = !!(opciones.demo || opciones.editor) || !tactil;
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
  // Una pista al azar de cada dificultad, de la más fácil a la más difícil.
  const alAzar = (l) => l[Math.floor(Math.random() * l.length)];
  torneo = { ronda: 0, pistas: CUPOS.map((_, n) => alAzar(PISTAS.filter((p) => p.nivel === n))), corredores: NOMBRES.map((nombre, i) => ({ nombre, color: COLORES_RIVAL[i] })) };
  empezarRonda();
}
function empezarRonda() {
  montar(torneo.pistas[torneo.ronda], { modo: 'torneo', rivales: torneo.corredores.length, corredores: torneo.corredores, semilla: 1 + Math.floor(Math.random() * 1e6) });
  const n = CUPOS[torneo.ronda];
  $('objetivo').textContent = `${juego.def.nombre} · ${n === 1 ? 'Final: gana uno solo' : `Ronda ${torneo.ronda + 1}: pasan ${n}`}`;
}
function empezarReloj(def, clave, desdeEditor = false) {
  iniciarSonido();
  torneo = null;
  montar(def, { modo: 'reloj', rivales: 0, semilla: 1, clave, desdeEditor, repetir: () => empezarReloj(def, clave, desdeEditor) });
  const marca = leer(clave, null);
  $('objetivo').textContent = `${def.nombre} · ${marca ? `Mejor: ${formato(marca.tiempo)}` : 'Marcá tu primer tiempo'}`;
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
    const k = juego.clave, antes = leer(k, null);
    const record = !antes || a.llegada < antes.tiempo;
    if (record) guardar(k, { tiempo: a.llegada, recorrido: juego.grabado });
    titulo = record ? '¡Récord!' : formato(a.llegada);
    texto = record ? `${formato(a.llegada)}${antes ? ` · ${(antes.tiempo - a.llegada).toFixed(2)} s menos que antes` : ''}` : `Te faltaron ${(a.llegada - antes.tiempo).toFixed(2)} s para tu récord`;
    boton = 'Otra vez';
    accion = juego.repetir;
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
  $('resMenu').textContent = juego.desdeEditor ? 'Volver al editor' : 'Volver al menú';
  const deEsta = juego;
  setTimeout(() => { if (juego === deEsta) { mostrar('resultado'); $('resSeguir').focus(); } }, 900);
}

// ---------- Pantallas ----------
function mostrar(id) {
  for (const p of ['menu', 'resultado', 'editor']) $(p).hidden = p !== id;
}
const textoSonido = () => { $('sonido').textContent = mudo ? 'Sonido: no' : 'Sonido: sí'; };
function salir() {
  if (juego?.desdeEditor) abrirEditor(borrador);
  else if (juego?.editor) cerrarEditor();
  else irAlMenu();
}
const crear = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
const clavePropia = (p) => 'marca-' + p.bloques;
function filaPista(def, clave, alEditar) {
  const marca = leer(clave, null);
  const b = crear('button', { className: 'pista', onclick: () => empezarReloj(def, clave) }, crear('b', { textContent: def.nombre }), crear('span', { textContent: marca ? formato(marca.tiempo) : 'sin tiempo' }));
  b.style.setProperty('--c', '#' + def.colores.borde.toString(16).padStart(6, '0'));
  return alEditar ? crear('div', { className: 'fila' }, b, crear('button', { className: 'chico', textContent: 'Editar', onclick: alEditar })) : b;
}
function irAlMenu() {
  torneo = null;
  montar(PISTAS[Math.floor(Math.random() * PISTAS.length)], { demo: true, rivales: 9, semilla: 1 + Math.floor(Math.random() * 1e6) });
  $('listaPistas').replaceChildren(...PISTAS.map((p, i) => filaPista(p, 'marca' + i)));
  $('listaPropias').replaceChildren(...leer('propias', []).map((p) => filaPista(pistaDeBloques(p), clavePropia(p), () => abrirEditor(p))));
  const ajena = deCodigo(new URLSearchParams(location.hash.slice(1)).get('pista'));
  $('compartida').hidden = !ajena;
  if (ajena) {
    $('compartidaNombre').textContent = ajena.nombre;
    $('compartidaJugar').onclick = () => empezarReloj(pistaDeBloques(ajena), clavePropia(ajena));
    $('compartidaEditar').onclick = () => abrirEditor({ ...ajena });
  }
  mostrar('menu');
}
addEventListener('hashchange', irAlMenu);

// ---------- Editor ----------
let borrador = null, elegido = -1, pasado = [];
const vista = { giro: 0.7, dist: 75 };
function abrirEditor(p) {
  if (borrador !== p) pasado = [];
  borrador = p;
  elegido = p.bloques.length - 1;
  $('edNombre').value = p.nombre;
  $('edTema').value = p.tema;
  $('edLink').hidden = true;
  $('edEliminar').hidden = !p.id;
  $('edEliminar').textContent = 'Eliminar';
  $('edNota').textContent = p.bloques ? '' : 'Tocá una pieza para sumarla a la pista.';
  dibujarEditor();
}
function dibujarEditor() {
  montar(pistaDeBloques(borrador), { editor: true, rivales: 0, semilla: 1 });
  mostrar('editor');
  const chips = [...borrador.bloques].map((c, i) => {
    const b = crear('button', { textContent: BLOQUES[c].nombre, onclick: () => { elegido = i; dibujarEditor(); } });
    b.setAttribute('aria-pressed', i === elegido);
    return b;
  });
  const largada = crear('button', { textContent: 'Largada', onclick: () => { elegido = -1; dibujarEditor(); } });
  largada.setAttribute('aria-pressed', elegido === -1);
  $('edBloques').replaceChildren(largada, ...chips);
  $('edBloques').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
  $('edBorrar').disabled = elegido < 0;
  $('edDeshacer').disabled = !pasado.length;
  $('edProbar').disabled = !borrador.bloques;
  $('edCuenta').textContent = `${borrador.bloques.length} de ${MAX_BLOQUES} piezas · ${Math.round(juego.carrera.pista.largo)} m`;
}
function cambiarBloques(nuevo, sel) {
  if (nuevo.length > MAX_BLOQUES) { $('edNota').textContent = `Llegaste al máximo de ${MAX_BLOQUES} piezas.`; return; }
  const p = new Pista(pistaDeBloques({ ...borrador, bloques: nuevo }));
  let nota = '';
  if (p.cruce() !== null) nota = 'Ahí la pista choca con otra parte. Probá con una subida o girando para el otro lado.';
  else if (p.piezas.some((q) => q.minY < -22)) nota = 'Muy abajo: tocaría el agua. Sumá una subida antes.';
  $('edNota').textContent = nota;
  // Se puede sacar una pieza aunque quede un cruce, pero no agregar una que lo provoque.
  if (nota && nuevo.length > borrador.bloques.length) return;
  pasado.push([borrador.bloques, elegido]);
  borrador.bloques = nuevo;
  elegido = sel;
  $('edLink').hidden = true;
  dibujarEditor();
}
function guardarPropia() {
  if (!borrador.bloques) return;
  const lista = leer('propias', []);
  borrador.id ??= Date.now();
  const i = lista.findIndex((p) => p.id === borrador.id), copia = { ...borrador };
  if (i >= 0) lista[i] = copia; else lista.push(copia);
  guardar('propias', lista);
}
function cerrarEditor() { guardarPropia(); borrador = null; irAlMenu(); }

for (const [c, b] of Object.entries(BLOQUES)) {
  $('edPiezas').append(crear('button', { textContent: b.nombre, onclick: () => {
    const v = borrador.bloques, i = elegido + 1;
    cambiarBloques(v.slice(0, i) + c + v.slice(i), i);
  } }));
}
PISTAS.forEach((p, i) => $('edTema').append(crear('option', { value: i, textContent: p.nombre })));
$('nueva').onclick = () => { iniciarSonido(); abrirEditor({ tema: 0, bloques: '', nombre: 'Mi pista' }); };
$('edNombre').oninput = () => { borrador.nombre = $('edNombre').value.trim() || 'Sin nombre'; $('edLink').hidden = true; };
$('edTema').onchange = () => { borrador.tema = +$('edTema').value; $('edLink').hidden = true; dibujarEditor(); };
$('edBorrar').onclick = () => cambiarBloques(borrador.bloques.slice(0, elegido) + borrador.bloques.slice(elegido + 1), Math.max(elegido - 1, borrador.bloques.length > 1 ? 0 : -1));
$('edDeshacer').onclick = () => { [borrador.bloques, elegido] = pasado.pop(); $('edNota').textContent = ''; dibujarEditor(); };
$('edProbar').onclick = () => { guardarPropia(); empezarReloj(pistaDeBloques(borrador), clavePropia(borrador), true); };
$('edSalir').onclick = cerrarEditor;
$('edEliminar').onclick = () => {
  if ($('edEliminar').textContent !== '¿Seguro?') { $('edEliminar').textContent = '¿Seguro?'; return; }
  guardar('propias', leer('propias', []).filter((p) => p.id !== borrador.id));
  borrador = null;
  irAlMenu();
};
$('edCompartir').onclick = async () => {
  guardarPropia();
  const url = `${location.origin}${location.pathname}#${new URLSearchParams({ pista: aCodigo(borrador) })}`;
  $('edLink').value = url;
  $('edLink').hidden = false;
  $('edLink').select();
  try { await navigator.clipboard.writeText(url); $('edNota').textContent = 'Link copiado. Quien lo abra puede jugar tu pista.'; }
  catch { $('edNota').textContent = 'Copiá este link para compartir tu pista.'; }
};
let arrastre = null;
$('lienzo').addEventListener('pointerdown', (e) => { if (juego?.editor) { arrastre = e.clientX; $('lienzo').setPointerCapture(e.pointerId); } });
$('lienzo').addEventListener('pointermove', (e) => { if (arrastre !== null) { vista.giro -= (e.clientX - arrastre) * 0.008; arrastre = e.clientX; } });
for (const ev of ['pointerup', 'pointercancel']) $('lienzo').addEventListener(ev, () => { arrastre = null; });
$('lienzo').addEventListener('wheel', (e) => { if (juego?.editor) vista.dist = Math.max(30, Math.min(260, vista.dist * (1 + e.deltaY * 0.001))); }, { passive: true });

const marcador = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 4), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
marcador.rotation.x = Math.PI;
marcador.visible = false;
escena.add(marcador);
const foco = new THREE.Vector3();
function camaraEditor(dt) {
  const { pista } = juego.carrera, propias = pista.piezas.filter((p) => p.bloque === elegido);
  const ini = propias[0].inicio, fin = propias.at(-1).inicio + propias.at(-1).largo;
  const q = pista.punto((ini + fin) / 2);
  mira.set(q.x, q.y, q.z);
  if (!vista.lista) { foco.copy(mira); vista.lista = true; }
  foco.lerp(mira, Math.min(1, dt * 6));
  marcador.position.set(q.x, q.y + 12 + Math.sin(juego.carrera.t * 4), q.z);
  camara.position.set(foco.x + Math.sin(vista.giro) * vista.dist * 0.7, foco.y + vista.dist * 0.7, foco.z + Math.cos(vista.giro) * vista.dist * 0.7);
  camara.lookAt(foco);
  camara.fov = 55;
  sol.target.position.copy(foco);
  sol.position.copy(foco).add(mira.set(38, 75, -28));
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
$('resMenu').onclick = salir;
$('salir').onclick = () => { salir(); };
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
  if (juego.editor) { juego.carrera.t += dt; return; }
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
      if (a.premio) {
        if (a === yo && !juego.demo) { avisar(a.premio === 2 ? '¡Súper drift!' : '¡Drift!', 600); nota(300, 0.35, 'sawtooth', 0.18, 900); }
        a.premio = 0;
      }
      if (a.salto) { a.salto = false; if (a === yo && !juego.demo) nota(260, 0.3, 'sine', 0.35, 780); }
    }
    if (juego.modo === 'reloj' && c.t >= 0 && yo.llegada === null && juego.grabado.length < c.t * 20) {
      juego.grabado.push([yo.x, yo.y, yo.z, yo.yaw].map((v) => Math.round(v * 100) / 100));
    }
  }
  for (const a of c.autos) {
    marcarHuella(a);
    if (a.enPiso && (a.derrape || a.turbo > 0) && Math.hypot(a.vx, a.vz) > 8) {
      // Humo blanco, y chispas que avisan cuánto turbo hay cargado.
      const nivel = a.derrape ? (a.carga >= CARGA_2 ? 0xff8a1f : a.carga >= CARGA_1 ? 0x19e6ff : 0) : 0x19e6ff;
      for (const l of [-0.8, 0.8]) {
        const x = a.x - Math.sin(a.yaw) * 1 + Math.cos(a.yaw) * l, z = a.z - Math.cos(a.yaw) * 1 - Math.sin(a.yaw) * l;
        if (a.derrape && Math.random() < dt * 35) chispa(x, a.y + 0.25, z, 0xe8edf5, 3);
        if (nivel && Math.random() < dt * 35) chispa(x, a.y + 0.2, z, nivel, 7);
      }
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
function encuadrar() {
  // Con un panel abierto, corre la vista para que la acción quede en la parte libre.
  const conPanel = juego.demo || juego.editor || !$('resultado').hidden;
  if (conPanel && innerWidth > 700) camara.setViewOffset(innerWidth, innerHeight, -Math.min(430, innerWidth) / 2, 0, innerWidth, innerHeight);
  else if (juego.editor) camara.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.3, innerWidth, innerHeight);
  else camara.clearViewOffset();
  camara.updateProjectionMatrix();
}
function moverCamara(dt) {
  marcador.visible = !!juego.editor;
  if (juego.editor) { camaraEditor(dt); encuadrar(); return; }
  const c = juego.carrera;
  let a = c.jugador;
  if (juego.demo) {
    if (!juego.seguido || juego.seguido.llegada !== null) juego.seguido = c.posiciones().find((q) => !q.jugador && q.llegada === null) ?? c.autos[0];
    a = juego.seguido;
  }
  const p = a.coche.position, vel = Math.hypot(a.vx, a.vz);
  // Mira hacia donde se mueve el auto, no solo hacia donde apunta: ayuda al derrapar.
  let yaw = a.coche.rotation.y;
  if (a.derrape) yaw -= a.drift * 0.42;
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
  encuadrar();
  sol.target.position.set(p.x + sn * 15, p.y, p.z + cs * 15);
  sol.position.copy(sol.target.position).add(mira.set(38, 75, -28));
}

function dibujar(dt) {
  const c = juego.carrera, alfa = juego.acum / PASO;
  for (const a of c.autos) moverCoche(a.coche, a, alfa, dt);
  if (juego.demo) c.jugador.coche.visible = false;
  if (juego.editor) c.jugador.coche.visible = true;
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
  if (!juego.demo && !juego.editor) hud();
  sonarMotor(Math.hypot(c.jugador.vx, c.jugador.vz), teclas.has('ArrowUp') || teclas.has('KeyW') || tactil, enCarrera());
  sonarDerrape(enCarrera() && c.jugador.derrape, c.jugador.carga);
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
