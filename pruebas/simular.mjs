// Corre carreras completas sin gráficos y revisa que las pistas se puedan terminar.
// Uso: node pruebas/simular.mjs
import { Carrera } from '../js/carrera.js';
import { Pista } from '../js/pista.js';
import { PISTAS, BLOQUES, pistaDeBloques, aCodigo, deCodigo } from '../js/pistas.js';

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

for (const def of PISTAS) {
  const pista = new Pista(def);
  console.log(`${def.nombre}: ${Math.round(pista.largo)} m`);
  geometria(pista);
  for (const semilla of [1, 2, 3, 4, 5, 6]) console.log('  ' + correr(def, 11, semilla));
}

console.log('Bloques del editor, uno por uno');
for (const [c, b] of Object.entries(BLOQUES)) {
  const def = pistaDeBloques({ nombre: b.nombre, tema: 0, bloques: c });
  geometria(new Pista(def));
  console.log(`  ${b.nombre}: ${correr(def, 5, 4, 60)}`);
}

const ida = { tema: 2, bloques: 'rizmxd', nombre: 'Ñandú 100%' };
if (JSON.stringify(deCodigo(aCodigo(ida))) !== JSON.stringify(ida)) fallar('código de pista');
for (const malo of ['', '9.r.x', '0.r1.x', '0.q.x', '0.r.%', '0.' + 'r'.repeat(41) + '.x', '0.constructor.x']) if (deCodigo(malo)) fallar('aceptó el código ' + malo);

console.log(errores ? `${errores} errores` : 'Todo bien');
process.exit(errores ? 1 : 0);
