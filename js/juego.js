import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Carrera, PASO, CARGA_1, CARGA_2 } from './carrera.js';
import { PISTAS, FIESTA, ARENAS, BLOQUES, MAX_BLOQUES, pistaDeBloques, aCodigo, deCodigo } from './pistas.js';
import { Pista } from './pista.js';
import { crearMundo, liberar } from './mundo.js';
import { iniciarSonido, alternarSonido, sonarMotor, sonarGolpe, sonarControl, sonarFinal, sonarDerrape, nota, mudo } from './sonido.js';

const $ = (id) => document.getElementById(id);
const NOMBRES = ['Tuerca', 'Chispa', 'Nafta', 'Bujía', 'Pistón', 'Turbina', 'Rulemán', 'Embrague', 'Volantazo', 'Caño', 'Patín', 'Bocina', 'Tornillo', 'Radiador', 'Guiño'];
const GORROS = ['', 'Corona', 'Cono', 'Fiesta', 'Cuernos', 'Helice', 'Pato'];
const COLORES = [0xff4438, 0x2f7bff, 0xffc21a, 0x25c26e, 0xb04dff, 0xff7ac0];
const COLORES_RIVAL = [0x2f7bff, 0xffc21a, 0x25c26e, 0xb04dff, 0xff7ac0, 0xff8a1f, 0x19c8d8, 0xf2f2f2, 0x7a5af5, 0xa3d92b, 0x4d5a75, 0xff4438, 0x00a88f, 0xffa3c4, 0x9c6b4a];
const CUPOS = [10, 5, 1]; // cuántos pasan en cada ronda del torneo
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
let modelo, gorros;
function crearCoche({ color, gorro }, fantasma = false) {
  const g = modelo.clone(true);
  if (gorro) g.add(gorros.getObjectByName(gorro).clone(true));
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
  g.userData = { ruedas, giro: 0, cabeceo: 0, rolido: 0, alto: 1, vAlto: 0, vuelta: 0 };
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
  // Resorte: se estira al saltar y se aplasta al caer. Los golpes fuertes lo hacen dar una vuelta.
  if (a.brinco) { u.vAlto = 5; a.brinco = false; }
  if (a.cayo) { u.vAlto = -7 * a.cayo; a.cayo = 0; }
  const h = Math.min(dt, 0.03);
  u.vAlto += ((1 - u.alto) * 260 - u.vAlto * 13) * h;
  u.alto = THREE.MathUtils.clamp(u.alto + u.vAlto * h, 0.55, 1.5);
  g.scale.set(1 / Math.sqrt(u.alto), u.alto, 1 / Math.sqrt(u.alto));
  u.vuelta = Math.max(0, u.vuelta - dt * 9);
  g.position.y += Math.sin((u.vuelta / (Math.PI * 2)) * Math.PI) * 1.1;
  if (a.eliminado !== null) u.cabeceo += dt * 5;
  g.rotation.set(u.cabeceo, yaw, u.rolido + u.vuelta);
  u.giro += (vel / 0.37) * dt;
  u.ruedas.forEach((r, i) => r.rotation.set(u.giro, i < 2 ? (a.derrape ? -a.drift * 0.5 : a.volante * 0.45) : 0, 0));
  g.visible = a.fantasmal <= 0 || Math.floor(a.fantasmal * 10) % 2 === 0;
}

// ---------- Humo y chispas ----------
const N_PART = 420;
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
    return [a.x - sn * 0.84 + cs * d, y - a.pend * 0.84, a.z - cs * 0.84 - sn * d];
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
  // Espacio salta si vas derecho; doblando, derrapa. E salta siempre.
  if (e.code === 'KeyE' || (e.code === 'Space' && !leerEntrada().giro)) pedirSalto();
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
function pedirSalto() { if (enCarrera()) juego.salto = juego.carrera.t + 0.13; }
document.querySelector('[data-toque=derrape]').addEventListener('pointerdown', () => { if (!leerEntrada().giro) pedirSalto(); });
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
const miAuto = { nombre: 'Vos', color: leer('color', COLORES[0]), gorro: leer('gorro', '') };
if (!GORROS.includes(miAuto.gorro)) miAuto.gorro = '';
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
  juego = { def, carrera, mundo, coches, acum: 0, terminado: false, camYaw: null, cuenta: 4, temblor: 0, salto: 0, ...opciones };
  for (const a of carrera.autos) {
    a.previo = { x: a.x, y: a.y, z: a.z, yaw: a.yaw };
    a.corredor = a.jugador ? { ...miAuto } : opciones.corredores[a.id - 1];
    a.coche = crearCoche(a.corredor);
    coches.add(a.coche);
  }
  mostrar(null);
  $('hud').hidden = !!(opciones.demo || opciones.editor);
  $('tactil').hidden = !!(opciones.demo || opciones.editor) || !tactil;
  $('aviso').textContent = '';
  $('intro').hidden = opciones.modo !== 'torneo';
  return juego;
}

const CONFETI = [0xff4f9a, 0xffd23f, 0x2fc4ff, 0x7be08a, 0xffffff];
function confeti(a, n) {
  for (let i = 0; i < n; i++) chispa(a.x + (Math.random() - 0.5) * 7, a.y + 2 + Math.random() * 4, a.z + (Math.random() - 0.5) * 7, CONFETI[i % 5], 9);
}

function reaparecer() {
  const a = juego.carrera.jugador;
  if (!juego.def.arena && juego.carrera.t > 0 && a.llegada === null) juego.carrera.reaparecer(a);
}

let torneo = null;
function empezarTorneo() {
  iniciarSonido();
  // Carrera, supervivencia y una carrera final.
  const alAzar = (l) => l[Math.floor(Math.random() * l.length)];
  jugarRondas([alAzar(FIESTA.filter((p) => p.nivel === 0)), alAzar(ARENAS), alAzar(FIESTA.filter((p) => p.nivel === 2))], CUPOS);
}
function jugarRondas(pistas, cupos) {
  iniciarSonido();
  torneo = { ronda: 0, pistas, cupos, corredores: NOMBRES.map((nombre, i) => ({ nombre, color: COLORES_RIVAL[i], gorro: GORROS[Math.floor(Math.random() * GORROS.length)] })) };
  empezarRonda();
}
function empezarRonda() {
  montar(torneo.pistas[torneo.ronda], { modo: 'torneo', rivales: torneo.corredores.length, corredores: torneo.corredores, inicio: -6, semilla: 1 + Math.floor(Math.random() * 1e6) });
  const n = torneo.cupos[torneo.ronda], { def } = juego;
  $('introRonda').textContent = n === 1 ? 'Final' : `Ronda ${torneo.ronda + 1}`;
  $('introNombre').textContent = def.nombre;
  $('introMeta').textContent = def.arena ? (n === 1 ? 'Gana el último en pie' : `Aguantá hasta que queden ${n}`) : (n === 1 ? 'Solo gana el primero' : `Llegá entre los primeros ${n}`);
  $('introConsejo').textContent = def.consejo;
}
function empezarReloj(def, clave, desdeEditor = false) {
  iniciarSonido();
  torneo = null;
  montar(def, { modo: 'reloj', rivales: 0, semilla: 1, clave, desdeEditor, repetir: () => empezarReloj(def, clave, desdeEditor) });
  const marca = leer(clave, null);
  $('objetivo').textContent = `${def.nombre} · ${marca ? `Mejor: ${formato(marca.tiempo)}` : 'Marcá tu primer tiempo'}`;
  juego.grabado = [];
  if (marca) {
    juego.fantasma = { datos: marca.recorrido, coche: crearCoche(miAuto, true) };
    juego.coches.add(juego.fantasma.coche);
  }
}

function terminar(paso) {
  juego.terminado = true;
  const c = juego.carrera, a = c.jugador;
  $('hud').hidden = true;
  $('tactil').hidden = true;
  sonarFinal(paso);
  if (paso) confeti(a, 70);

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
    const cupo = torneo.cupos[torneo.ronda], orden = c.posiciones();
    const puesto = orden.indexOf(a) + 1;
    const { cupos, pistas } = torneo, repetir = () => jugarRondas(pistas, cupos);
    const denuevo = pistas.length === 1 ? repetir : empezarTorneo;
    lista = orden.map((q, i) => ({ ...q.corredor, puesto: i + 1, pasa: i < cupo, yo: q === a }));
    if (!paso) {
      titulo = '¡Eliminado!';
      texto = `Quedaste ${puesto}.º y ${cupo === 1 ? 'ganaba uno solo' : `pasaban ${cupo}`}`;
      boton = 'Jugar de nuevo';
      accion = denuevo;
    } else if (cupo === 1) {
      const coronas = leer('coronas', 0) + 1;
      guardar('coronas', coronas);
      titulo = '¡La corona es tuya!';
      texto = `Ya ganaste ${coronas} ${coronas === 1 ? 'corona' : 'coronas'}`;
      juego.campeon = true;
      a.coche.children.filter((h) => GORROS.includes(h.name)).forEach((h) => a.coche.remove(h));
      a.coche.add(gorros.getObjectByName('Corona').clone(true));
      boton = 'Jugar de nuevo';
      accion = denuevo;
    } else {
      titulo = '¡Clasificaste!';
      texto = a.llegada === null ? `Aguantaste y quedan ${cupo} autos` : `Llegaste ${puesto}.º en ${formato(a.llegada)}`;
      boton = 'Siguiente ronda';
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
  montar(FIESTA[0], { demo: true, rivales: 0, semilla: 1 });
  const coronas = leer('coronas', 0);
  $('coronas').textContent = coronas ? `Coronas ganadas: ${coronas}` : 'Todavía no ganaste ninguna corona.';
  $('listaPistas').replaceChildren(...PISTAS.map((p, i) => filaPista(p, 'marca' + i)), ...FIESTA.map((p, i) => filaPista(p, 'marcaF' + i)));
  $('listaArenas').replaceChildren(...ARENAS.map((p) => {
    const b = crear('button', { className: 'pista', textContent: p.nombre, onclick: () => jugarRondas([p], [1]) });
    b.style.setProperty('--c', '#' + p.colores.borde.toString(16).padStart(6, '0'));
    return b;
  }));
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
  b.setAttribute('aria-pressed', c === miAuto.color);
  b.onclick = () => {
    miAuto.color = c;
    guardar('color', c);
    vestir();
    for (const o of $('colores').children) o.setAttribute('aria-pressed', o === b);
  };
  $('colores').append(b);
});
function vestir() {
  if (!juego?.demo) return;
  const a = juego.carrera.jugador;
  juego.coches.remove(a.coche);
  a.coche = crearCoche(miAuto);
  a.brinco = true;
  juego.coches.add(a.coche);
}
GORROS.forEach((g) => {
  const b = document.createElement('button');
  b.textContent = { '': 'Sin gorro', Helice: 'Hélice' }[g] ?? g;
  b.setAttribute('aria-pressed', g === miAuto.gorro);
  b.onclick = () => {
    miAuto.gorro = g;
    guardar('gorro', g);
    for (const o of $('gorros').children) o.setAttribute('aria-pressed', o === b);
    vestir();
  };
  $('gorros').append(b);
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
  if (juego.editor || juego.demo) {
    juego.carrera.t += dt;
    // En el lobby el auto da saltitos.
    const a = juego.carrera.jugador, u = ((juego.carrera.t + 60) * 0.9) % 2;
    if (juego.demo) {
      const y = u < 0.6 ? 1.1 * Math.sin((u / 0.6) * Math.PI) : 0;
      if (y > 0 && a.y === 0) a.brinco = true;
      if (y === 0 && a.y > 0) a.cayo = 0.8;
      a.y = a.previo.y = y;
    }
    return;
  }
  const c = juego.carrera, yo = c.jugador;
  juego.acum += dt;
  const entrada = juego.demo ? null : leerEntrada();
  while (juego.acum >= PASO) {
    juego.acum -= PASO;
    for (const a of c.autos) Object.assign(a.previo, { x: a.x, y: a.y, z: a.z, yaw: a.yaw });
    if (entrada) entrada.salto = c.t < juego.salto && c.t > 0;
    c.paso(entrada);
    if (yo.brinco && !yo.sono) { juego.salto = 0; yo.sono = true; nota(300, 0.16, 'sine', 0.3, 620); }
    if (yo.enPiso) yo.sono = false;
    for (const a of c.autos) {
      if (a.reaparecio) {
        a.reaparecio = false;
        Object.assign(a.previo, { x: a.x, y: a.y, z: a.z, yaw: a.yaw });
        if (a === yo) juego.camYaw = null;
      }
      if (a.golpe > 0) {
        if (a.golpe > 5) for (let i = 0; i < 7; i++) chispa(a.x, a.y + 0.7, a.z, i % 2 ? 0xffd23f : 0xffffff, 12);
        if (a.golpe > 13) a.coche.userData.vuelta = Math.PI * 2;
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
  if (juego.campeon && Math.random() < dt * 14) confeti(yo, 6);
  if (c.t > -3) $('intro').hidden = true;
  $('tactil').hidden = !tactil || juego.terminado || !$('intro').hidden;
  for (const a of c.autos) if (a.cayoFuera) { a.cayoFuera = false; if (a === yo) nota(420, 0.7, 'sine', 0.3, 70); }
  const falta = Math.ceil(-c.t);
  if (c.t < 0 && falta < juego.cuenta) { juego.cuenta = falta; avisar(String(falta)); nota(440, 0.14); }
  if (c.t >= 0 && juego.cuenta > 0) { juego.cuenta = 0; avisar('¡Dale!'); nota(880, 0.35); }
  if (yo.nuevoControl) { yo.nuevoControl = false; if (!juego.terminado) { avisar('Control', 600); sonarControl(); } }
  if (!juego.terminado) {
    if (juego.modo === 'reloj') { if (yo.llegada !== null) terminar(true); }
    else {
      const cupo = torneo.cupos[torneo.ronda];
      if (c.arena) {
        const lugar = c.posiciones().indexOf(yo);
        if (yo.eliminado !== null && lugar >= cupo) terminar(false);
        else if (c.vivos().length <= cupo) terminar(lugar < cupo);
      } else {
        const lugar = c.llegados.indexOf(yo);
        if (lugar >= 0 && lugar < cupo) terminar(true);
        else if (c.llegados.length >= cupo) terminar(false);
      }
    }
  }
}

function hud() {
  const c = juego.carrera, yo = c.jugador;
  $('tiempo').textContent = formato(Math.max(0, yo.llegada ?? c.t));
  $('velocidad').textContent = Math.round(Math.hypot(yo.vx, yo.vz) * 5);
  $('barra').style.transform = `scaleX(${Math.min(1, yo.avance / c.pista.meta)})`;
  $('hud').style.visibility = c.t < -3 ? 'hidden' : '';
  $('volver').hidden = $('barra').parentElement.hidden = c.arena;
  if (juego.modo === 'torneo') {
    const cupo = torneo.cupos[torneo.ronda];
    if (c.arena) {
      const n = c.vivos().length;
      $('puesto').textContent = n;
      $('puesto').classList.toggle('peligro', false);
      $('de').textContent = 'en pie';
      $('objetivo').textContent = cupo === 1 ? 'Gana el último' : `Pasan ${cupo}`;
    } else {
      const p = c.posiciones().indexOf(yo) + 1;
      $('puesto').textContent = `${p}.º`;
      $('puesto').classList.toggle('peligro', p > cupo);
      $('de').textContent = `de ${c.autos.length}`;
      $('objetivo').textContent = `Clasificados: ${Math.min(cupo, c.llegados.length)} de ${cupo}`;
    }
  } else { $('puesto').textContent = ''; $('de').textContent = ''; }
}

const mira = new THREE.Vector3();
const vertical = matchMedia('(max-width: 700px) and (orientation: portrait)');
function encuadrar() {
  // Con un panel abierto, corre la vista para que la acción quede en la parte libre.
  const panel = ['menu', 'editor', 'resultado'].map($).find((p) => !p.hidden);
  if (panel && !vertical.matches) camara.setViewOffset(innerWidth, innerHeight, -panel.offsetWidth / 2, 0, innerWidth, innerHeight);
  else if (panel) camara.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.3, innerWidth, innerHeight);
  else camara.clearViewOffset();
  camara.updateProjectionMatrix();
}
function moverCamara(dt) {
  marcador.visible = !!juego.editor;
  if (juego.editor) { camaraEditor(dt); encuadrar(); return; }
  const c = juego.carrera;
  const a = c.jugador;
  if (juego.demo) {
    // Lobby: el auto de frente, con la cámara meciéndose.
    const g = a.yaw + 0.55 + Math.sin(c.t * 0.5) * 0.35, cerca = vertical.matches ? 8 : 6.4;
    camara.position.set(a.x + Math.sin(g) * cerca, 2.3, a.z + Math.cos(g) * cerca);
    camara.lookAt(mira.set(a.x, 1.05, a.z));
    camara.fov = 45;
    encuadrar();
    sol.target.position.set(a.x, 0, a.z);
    sol.position.set(a.x + 30, 70, a.z + 45);
    return;
  }
  if (a.eliminado !== null) {
    // Quedaste afuera: la cámara mira la arena desde arriba.
    const m = c.pista.piezas[0].largo / 2, g = c.t * 0.15, k = 1 - Math.exp(-dt * 3);
    camara.position.lerp(foco.set(Math.sin(g) * 40, 24, m + Math.cos(g) * 40), k);
    camara.lookAt(mira.set(0, -6, m));
    encuadrar();
    sol.target.position.copy(mira);
    sol.position.copy(mira).add(foco.set(38, 75, -28));
    return;
  }
  if (c.t < -3 && juego.modo === 'torneo') {
    // Presentación: un vuelo por la pista antes de largar.
    const k = Math.min(1, Math.max(0, (c.t + 6) / 3)), s = k * k * (3 - 2 * k);
    if (c.arena) {
      const m = c.pista.piezas[0].largo / 2, g = 2.2 + s * 1.6;
      camara.position.set(Math.sin(g) * 46, 26, m + Math.cos(g) * 46);
      camara.lookAt(mira.set(0, -4, m));
    } else {
      const q = c.pista.punto(60 + (1 - s) * c.pista.largo * 0.4), z = c.pista.punto(95 + (1 - s) * c.pista.largo * 0.4);
      camara.position.set(q.x - Math.sin(q.yaw) * 14, q.y + 17, q.z - Math.cos(q.yaw) * 14);
      camara.lookAt(mira.set(z.x, z.y, z.z));
    }
    camara.fov = 65;
    camara.clearViewOffset();
    camara.updateProjectionMatrix();
    sol.target.position.copy(mira);
    sol.position.copy(mira).add(new THREE.Vector3(38, 75, -28));
    return;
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
  const [atras, alto] = c.arena ? [10, 6.4] : juego.def.ancho ? [9, 4.9] : [7.8, 4];
  juego.temblor *= Math.exp(-dt * 7);
  const t = juego.temblor;
  camara.position.set(p.x - sn * atras + (Math.random() - 0.5) * t, juego.camY + alto + (Math.random() - 0.5) * t, p.z - cs * atras);
  mira.set(p.x + sn * 5, juego.camY + 1.1, p.z + cs * 5);
  camara.lookAt(mira);
  const fov = 62 + (camara.aspect < 1 ? 14 : 0) + Math.min(16, vel * 0.36);
  camara.fov += (fov - camara.fov) * Math.min(1, dt * 5);
  encuadrar();
  sol.target.position.set(p.x + sn * 15, p.y, p.z + cs * 15);
  sol.position.copy(sol.target.position).add(mira.set(38, 75, -28));
}

// Los rivales pegados a la cámara se vuelven transparentes para no tapar la vista.
function transparentar(g, si) {
  if (!!g.userData.claro === si) return;
  g.userData.claro = si;
  g.traverse((m) => {
    if (!m.isMesh) return;
    const u = m.userData;
    u.normal ??= m.material;
    if (si && !u.vidrioso) u.vidrioso = Object.assign(u.normal.clone(), { transparent: true, opacity: 0.22, depthWrite: false });
    m.material = si ? u.vidrioso : u.normal;
  });
}

function dibujar(dt) {
  const c = juego.carrera, alfa = juego.acum / PASO;
  for (const a of c.autos) moverCoche(a.coche, a, alfa, dt);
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
  for (const a of c.autos) {
    if (a.jugador) continue;
    const g = a.coche.position, yo = c.jugador.coche.position, extra = a.coche.userData.claro ? 0.5 : 0;
    const vx = yo.x - camara.position.x, vz = yo.z - camara.position.z, l = Math.hypot(vx, vz) || 1;
    const costado = Math.abs((g.x - yo.x) * vz - (g.z - yo.z) * vx) / l, atras = ((yo.x - g.x) * vx + (yo.z - g.z) * vz) / l;
    const tapa = atras > 1.5 - extra && atras < l && costado < 1.6 + extra && Math.abs(g.y - yo.y) < 4;
    transparentar(a.coche, tapa || g.distanceTo(camara.position) < 7.8 + extra);
  }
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
        Object.assign(j, { carril: 0, reflejos: 1, duda: j.duda ?? 0, lado: 1, quieto: j.quieto ?? 0, marchaAtras: j.marchaAtras ?? 0, sabePuertas: true, mejor: j.mejor ?? 0, sinAvanzar: j.sinAvanzar ?? 0, jugador: false });
        const e = juego.carrera.pensar(j);
        j.jugador = true;
        teclas.clear();
        if (e.salto) pedirSalto();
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

const cargador = new GLTFLoader();
Promise.all(['modelos/auto.glb', 'modelos/gorros.glb'].map((u) => cargador.loadAsync(u))).then(([a, g]) => {
  modelo = a.scene;
  gorros = g.scene;
  irAlMenu();
  requestAnimationFrame(cuadro);
}).catch((e) => { console.error(e); $('aviso').textContent = 'No se pudo cargar el auto. Recargá la página.'; });
