// Corre carreras completas sin gráficos y revisa que las pistas se puedan terminar.
// Uso: node pruebas/simular.mjs
import { Carrera, PASO } from '../js/carrera.js';
import { Pista } from '../js/pista.js';
import { PISTAS } from '../js/pistas.js';

let errores = 0;
const fallar = (m) => { errores++; console.log('  ERROR: ' + m); };

for (const def of PISTAS) {
  const pista = new Pista(def);
  console.log(`${def.nombre}: ${Math.round(pista.largo)} m`);

  // local() tiene que ser la inversa de enPieza().
  for (const p of pista.piezas) for (const f of [0.05, 0.5, 0.95]) for (const d of [-4, 0, 4]) {
    const q = pista.enPieza(p, p.largo * f, d);
    const l = pista.local(p, q.x, q.z);
    if (!l || Math.abs(l.s - p.largo * f) > 0.01 || Math.abs(l.d - d) > 0.01) fallar(`geometría de la pieza ${p.i}`);
  }
  // Tramos lejanos que se cruzan a una altura parecida.
  for (let s = 0; s < pista.largo; s += 4) for (let r = s + 60; r < pista.largo; r += 4) {
    const a = pista.punto(s), b = pista.punto(r);
    if (Math.hypot(a.x - b.x, a.z - b.z) < 16 && Math.abs(a.y - b.y) < 7) { fallar(`se cruzan ${s} m y ${r} m`); r += 60; }
  }

  for (const semilla of [1, 2, 3]) {
    const c = new Carrera(def, { rivales: 11, semilla });
    const rivales = c.autos.filter((a) => !a.jugador);
    while (c.t < 180 && rivales.some((a) => a.llegada === null)) {
      c.paso(null);
      if (c.autos.some((a) => !Number.isFinite(a.x + a.y + a.z + a.yaw))) { fallar('posición inválida'); break; }
    }
    const tiempos = c.llegados.map((a) => a.llegada.toFixed(1));
    const caidas = rivales.reduce((n, a) => n + a.caidas, 0);
    console.log(`  semilla ${semilla}: llegan ${tiempos.length}/11, tiempos ${tiempos.join(' ')}, caídas ${caidas}`);
    if (tiempos.length < 11) {
      fallar('no llegaron todos');
      for (const a of rivales) if (a.llegada === null) console.log(`    auto ${a.id}: ${Math.round(a.avance)} m, pieza ${a.pieza}, caídas ${a.caidas}`);
    }
  }
}
console.log(errores ? `${errores} errores` : 'Todo bien');
process.exit(errores ? 1 : 0);
