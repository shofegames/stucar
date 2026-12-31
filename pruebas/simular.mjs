// Corre carreras completas sin gráficos y revisa que las pistas se puedan terminar.
// Uso: node pruebas/simular.mjs
import { Carrera } from '../js/carrera.js';
import { Pista } from '../js/pista.js';
import { PISTAS, FIESTA, ARENAS, BLOQUES, pistaDeBloques, aCodigo, deCodigo } from '../js/pistas.js';

let errores = 0;
const fallar = (m) => { errores++; console.log('  ERROR: ' + m); };

function geometria(pista) {
  // local() tiene que ser la inversa de enPieza().
  for (const p of pista.piezas) for (const f of [0.05, 0.5, 0.95]) for (const d of [-4, 0, 4]) {
    const q = pista.enPieza(p, p.largo * f, d);
    const l = pista.local(p, q.x, q.z);
    if (!l || Math.abs(l.s - p.largo * f) > 0.01 || Math.abs(l.d - d) > 0.01) fallar(`geometría de la pieza ${p.i}`);
  }
  if (pista.cruce() !== null) fallar(`${pista.nombre} se cruza en ${pista.cruce()} m`);
}

function correr(def, rivales, semilla, limite = 180) {
  const c = new Carrera(def, { rivales, semilla });
  const otros = c.autos.filter((a) => !a.jugador);
  while (c.t < limite && otros.some((a) => a.llegada === null)) c.paso(null);
  if (c.autos.some((a) => !Number.isFinite(a.x + a.y + a.z + a.yaw))) fallar('posición inválida');
  const caidas = otros.reduce((n, a) => n + a.caidas, 0);
  if (c.llegados.length < rivales) {
    fallar(`${def.nombre}: llegaron ${c.llegados.length} de ${rivales}`);
    for (const a of otros) if (a.llegada === null) console.log(`    auto ${a.id}: ${Math.round(a.avance)} m, pieza ${a.pieza}, caídas ${a.caidas}`);
  }
  return `tiempos ${c.llegados.map((a) => a.llegada.toFixed(0)).join(' ')}, caídas ${caidas}`;
}

// Con un argumento corre solo esa parte: pistas, fiesta o piezas.
const parte = process.argv[2], toca = (p) => !parte || parte === p;

if (toca('pistas')) for (const def of PISTAS) {
  const pista = new Pista(def);
  console.log(`${def.nombre}: ${Math.round(pista.largo)} m`);
  geometria(pista);
  for (const semilla of [1, 2, 3]) console.log('  ' + correr(def, 11, semilla));
}

if (toca('fiesta')) for (const def of FIESTA) {
  const pista = new Pista(def);
  console.log(`${def.nombre}: ${Math.round(pista.largo)} m`);
  geometria(pista);
  for (const semilla of [1, 2, 3]) console.log('  ' + correr(def, 15, semilla));
}
if (toca('fiesta')) for (const def of ARENAS) {
  console.log(def.nombre);
  for (const semilla of [1, 2, 3, 4]) {
    const c = new Carrera(def, { rivales: 9, semilla });
    while (c.t < 120 && c.vivos().length > 1) c.paso(null);
    const caidas = c.autos.filter((a) => a.eliminado !== null).map((a) => a.eliminado).sort((a, b) => a - b);
    console.log('  caen a los ' + caidas.map((t) => t.toFixed(0)).join(' '));
    if (caidas.length < 9) fallar('la ronda no termina');
    if (caidas[4] < 8) fallar('la ronda termina demasiado rápido');
  }
}
// Salto: tiene que pasar por encima de brazos y barreras.
{
  const c = new Carrera({ nombre: 'Plano', piezas: [{ tipo: 'recta', largo: 400, ancho: 24, control: true }] }), a = c.jugador;
  let alto = 0, aire = 0;
  while (c.t < 4) { c.paso({ acel: 1, freno: 0, giro: 0, derrape: false, salto: c.t > 2 && c.t < 2.01 }); alto = Math.max(alto, a.y); if (!a.enPiso) aire += 1 / 120; }
  console.log(`Salto: ${alto.toFixed(1)} m de alto, ${aire.toFixed(2)} s en el aire`);
  if (alto < 1.5) fallar('salta poco');
}

console.log('Bloques del editor, uno por uno');
if (toca('piezas')) for (const [c, b] of Object.entries(BLOQUES)) {
  const def = pistaDeBloques({ nombre: b.nombre, tema: 0, bloques: c });
  geometria(new Pista(def));
  console.log(`  ${b.nombre}: ${correr(def, 5, 4, 60)}`);
}

// Derrape: tiene que cruzarse, conservar velocidad, cerrar más que el giro normal y dar turbo.
{
  const plano = { nombre: 'Plano', piezas: [{ tipo: 'recta', largo: 900, ancho: 800, baranda: false, control: true }] };
  const probar = (derrape, giro) => {
    const c = new Carrera(plano), a = c.jugador, dar = (seg, e) => { for (let t = 0; t < seg; t += 1 / 120) c.paso({ acel: 1, freno: 0, giro: 0, derrape: false, ...e }); };
    dar(3 + 4, {});
    const v0 = Math.hypot(a.vx, a.vz);
    dar(0.4, { giro: 1, derrape });
    const r0 = Math.atan2(a.vx, a.vz);
    dar(0.8, { giro, derrape });
    const r1 = Math.atan2(a.vx, a.vz), v1 = Math.hypot(a.vx, a.vz), desliz = Math.abs(a.yaw - r1);
    dar(0.5, { giro, derrape });
    dar(0.4, {});
    return { v0, v1, radio: v1 / (Math.abs(r1 - r0) / 0.8), desliz, vSalida: Math.hypot(a.vx, a.vz), premio: a.premio || 0 };
  };
  const ver = (n, o) => console.log(`  ${n}: radio ${o.radio.toFixed(0)} m, cruce ${(o.desliz * 57.3).toFixed(0)}°, velocidad ${o.v0.toFixed(0)} → ${o.v1.toFixed(0)} → ${o.vSalida.toFixed(0)}, premio ${o.premio}`);
  console.log('Derrape');
  const normal = probar(false, 1), cerrado = probar(true, 1), medio = probar(true, 0), abierto = probar(true, -1);
  ver('giro normal', normal); ver('cerrando', cerrado); ver('neutro', medio); ver('contravolante', abierto);
  if (cerrado.desliz < 0.5) fallar('el derrape casi no se cruza');
  if (!(cerrado.radio < normal.radio && medio.radio > cerrado.radio && abierto.radio > medio.radio)) fallar('el volante no controla el derrape');
  if (cerrado.v1 < cerrado.v0 * 0.88) fallar('el derrape frena demasiado');
  if (!cerrado.premio || cerrado.vSalida <= cerrado.v0) fallar('el derrape no da turbo');
}

const ida = { tema: 2, bloques: 'rizmxd', nombre: 'Ñandú 100%' };
if (JSON.stringify(deCodigo(aCodigo(ida))) !== JSON.stringify(ida)) fallar('código de pista');
for (const malo of ['', '9.r.x', '0.r1.x', '0.y.x', '0.r.%', '0.' + 'r'.repeat(41) + '.x', '0.constructor.x']) if (deCodigo(malo)) fallar('aceptó el código ' + malo);

console.log(errores ? `${errores} errores` : 'Todo bien');
process.exit(errores ? 1 : 0);
