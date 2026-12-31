// Sonidos generados en el momento, sin archivos.
let ctx, salida, motor, ganMotor, filtro, ganChirrido, filtroChirrido;
export let mudo = localStorage.getItem('stucar.mudo') === '1';

export function iniciarSonido() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  salida = ctx.createGain();
  salida.gain.value = mudo ? 0 : 0.5;
  salida.connect(ctx.destination);
  motor = ctx.createOscillator();
  motor.type = 'sawtooth';
  filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  ganMotor = ctx.createGain();
  ganMotor.gain.value = 0;
  motor.connect(filtro).connect(ganMotor).connect(salida);
  motor.start();
  // Chirrido de gomas: ruido filtrado en bucle.
  const ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const fuente = ctx.createBufferSource();
  fuente.buffer = ruido;
  fuente.loop = true;
  filtroChirrido = ctx.createBiquadFilter();
  filtroChirrido.type = 'bandpass';
  filtroChirrido.Q.value = 7;
  ganChirrido = ctx.createGain();
  ganChirrido.gain.value = 0;
  fuente.connect(filtroChirrido).connect(ganChirrido).connect(salida);
  fuente.start();
}

export function alternarSonido() {
  mudo = !mudo;
  localStorage.setItem('stucar.mudo', mudo ? '1' : '0');
  if (salida) salida.gain.value = mudo ? 0 : 0.5;
}

export function sonarMotor(vel, acelerando, activo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const marcha = vel % 12;
  motor.frequency.setTargetAtTime(48 + marcha * 5 + vel * 1.6, t, 0.05);
  filtro.frequency.setTargetAtTime(280 + vel * 22, t, 0.05);
  ganMotor.gain.setTargetAtTime(activo ? (acelerando ? 0.13 : 0.06) : 0, t, 0.08);
}

export function nota(frec, dur = 0.15, tipo = 'square', vol = 0.15, hasta = frec) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frec, t);
  o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(salida);
  o.start(t);
  o.stop(t + dur);
}

export const sonarGolpe = (f) => nota(170, 0.18, 'triangle', Math.min(0.6, 0.15 + f * 0.02), 45);
export const sonarControl = () => { nota(660, 0.1); setTimeout(() => nota(990, 0.16), 90); };
export const sonarFinal = (bien) => (bien ? [523, 659, 784, 1047] : [330, 262, 196]).forEach((f, i) => setTimeout(() => nota(f, 0.22), i * 130));

export function sonarDerrape(activo, carga) {
  if (!ctx) return;
  filtroChirrido.frequency.setTargetAtTime(850 + Math.min(carga, 1.6) * 350, ctx.currentTime, 0.05);
  ganChirrido.gain.setTargetAtTime(activo ? 0.35 : 0, ctx.currentTime, 0.04);
}
