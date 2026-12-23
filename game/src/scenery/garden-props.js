// The giant garden, one prop at a time. Each function returns a PartBuilder standing on y = 0.
import { PartBuilder, shapes, leafShape } from '../core/part-builder.js';
import { TAU } from '../core/math.js';

const STEM = '#4f9e35';

export function daisy(petal = '#ffffff', heart = '#ffc21a') {
  const b = new PartBuilder();
  b.add(shapes.bend([[0, 0, 0], [0.25, 3, 0.1], [0, 6.2, 0]], 0.16, 14), STEM);
  b.add(leafShape(2.6, 0.7, 0.35), '#5fb53f', { at: [0, 1.4, 0], turn: [-0.5, 0.6, 0], finish: 'satin' });
  b.add(leafShape(2.2, 0.6, 0.35), '#6cc247', { at: [0, 2.4, 0], turn: [-0.5, 3.6, 0], finish: 'satin' });
  for (let i = 0; i < 13; i += 1) {
    const a = (i / 13) * TAU;
    b.add(shapes.ball(8, 6), petal, { at: [Math.sin(a) * 1.25, 6.3 + Math.cos(a) * 1.25 * 0.86, 0.1 + Math.cos(a) * -0.5], turn: [-0.52, 0, -a], scale: [0.34, 0.92, 0.09], finish: 'satin' });
  }
  b.add(shapes.ball(20, 14), heart, { at: [0, 6.32, 0.22], scale: [0.62, 0.62, 0.36], finish: 'satin' });
  return b;
}

export function tulip(color = '#ff4f7b', lip = '#ffc4d4') {
  const b = new PartBuilder();
  b.add(shapes.bend([[0, 0, 0], [-0.15, 2.6, 0.1], [0, 5, 0]], 0.17, 12), STEM);
  for (const [turn, size] of [[0.3, 3.4], [2.6, 3], [4.6, 3.6]]) b.add(leafShape(size, 0.55, 0.5), '#4fae46', { turn: [-0.95, turn, 0], finish: 'satin' });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const inner = i % 2;
    b.add(shapes.ball(16, 12), (v) => (v.y > 0.72 ? lip : color), { at: [Math.sin(a) * 0.46, 6.1 + inner * 0.12, Math.cos(a) * 0.46], turn: [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], scale: [0.56, 1.25, 0.56], finish: 'satin' });
  }
  return b;
}

export function bluebell(color = '#5b7bff') {
  const b = new PartBuilder();
  b.add(shapes.bend([[0, 0, 0], [0, 3.4, 0], [0.7, 5.6, 0], [2, 6, 0]], 0.12, 20), STEM);
  for (const [x, y, s] of [[0.42, 4.7, 0.62], [1.05, 5.25, 0.7], [1.95, 5.3, 0.78]]) {
    b.add(shapes.lathe([[0.02, 0.7], [0.34, 0.6], [0.5, 0.2], [0.56, -0.2], [0.82, -0.5]], 18), color, { at: [x, y, 0], scale: s, finish: 'satin' });
    b.add(shapes.lathe([[0.76, -0.5], [0.5, -0.2], [0.42, 0.2], [0.02, 0.5]], 18), '#2c3f9e', { at: [x, y, 0], scale: s });
    b.add(shapes.ball(8, 6), '#ffe27a', { at: [x, y - 0.42, 0], scale: 0.13 * s * 1.4 });
  }
  b.add(leafShape(3.4, 0.4, 0.5), '#57ab44', { turn: [-1, 2.2, 0], finish: 'satin' });
  return b;
}

export function toadstool(cap = '#f0352f', spots = '#fff6e6', glow = false) {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0.95, 0], [0.7, 0.5], [0.52, 1.7], [0.62, 3], [0.7, 3.3]], 22), '#fff1dc', { finish: 'satin' });
  b.add(shapes.lathe([[0.55, 3.1], [2.3, 2.95], [2.55, 3.05]], 32), glow ? cap : '#ffe3c4', { finish: glow ? 'glow' : 'matte' });
  b.add(shapes.lathe([[2.55, 3.02], [2.6, 3.25], [2.3, 4.1], [1.5, 4.85], [0.6, 5.15], [0, 5.2]], 36), cap, { finish: 'gloss' });
  const spot = (a, r, y, s) => b.add(shapes.ball(12, 8), spots, { at: [Math.sin(a) * r, y, Math.cos(a) * r], scale: [s, s * 0.45, s], turn: [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7], finish: glow ? 'glow' : 'satin' });
  spot(0, 0.05, 5.18, 0.5);
  for (let i = 0; i < 6; i += 1) spot((i / 6) * TAU + 0.3, 1.45, 4.86, 0.4);
  for (let i = 0; i < 9; i += 1) spot((i / 9) * TAU, 2.32, 4.02, 0.3);
  return b;
}

export function clover(color = '#4db83c') {
  const b = new PartBuilder();
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.6;
    const x = Math.sin(a) * 0.9;
    const z = Math.cos(a) * 0.9;
    const top = 1.5 + (i % 3) * 0.6;
    b.add(shapes.bend([[0, 0, 0], [x * 0.4, top * 0.6, z * 0.4], [x, top, z]], 0.06, 8), STEM);
    for (let k = 0; k < 3; k += 1) b.add(shapes.ball(9, 5), color, { at: [x + Math.sin(a + k * 2.1) * 0.42, top, z + Math.cos(a + k * 2.1) * 0.42], turn: [0.12, 0, 0.1], scale: [0.44, 0.06, 0.44], finish: 'satin' });
  }
  return b;
}

export function fern(color = '#3f9a3a') {
  const b = new PartBuilder();
  for (let i = 0; i < 9; i += 1) b.add(leafShape(4 + (i % 3) * 0.9, 0.42, 0.7), color, { turn: [-0.62 - (i % 2) * 0.25, (i / 9) * TAU, 0], finish: 'satin' });
  return b;
}

export function pebble(color = '#b8b2aa') {
  return new PartBuilder().add(shapes.ball(14, 10), color, { at: [0, 0.35, 0], scale: [1, 0.62, 0.8], finish: 'satin' });
}

/** The hedge line: a rounded river stone or lit crystal repeated along the corridor's edge. */
export function edgeMarker(scenery) {
  const b = new PartBuilder();
  if (scenery === 'garden') {
    b.add(shapes.ball(12, 8), '#efe9df', { at: [0, 0.5, 0], scale: [0.75, 0.72, 1.05], finish: 'satin' });
  } else if (scenery === 'glowcap') {
    b.add(shapes.tube(0.14, 0.2, 1, 10), '#e4dcff', { at: [0, 0.5, 0] });
    b.add(shapes.dome(18, 8), '#46ffe0', { at: [0, 0.95, 0], scale: [0.62, 0.5, 0.62], finish: 'glow' });
  } else {
    b.add(shapes.box(0.9, 1.3, 1.5, 0.3), '#fff6ea', { at: [0, 0.6, 0], finish: 'satin' });
  }
  return b;
}

export function chevronBoard(scenery) {
  const b = new PartBuilder();
  for (const x of [-1.4, 1.4]) b.add(shapes.tube(0.12, 0.14, 2.6, 10), '#8a5a34', { at: [x, 1.3, 0] });
  b.add(shapes.box(4, 1.5, 0.2, 0.1), scenery === 'glowcap' ? '#3a1f7a' : '#fffaf0', { at: [0, 2.2, 0], finish: 'satin' });
  for (let i = 0; i < 3; i += 1) {
    for (const up of [-1, 1]) b.add(shapes.box(0.26, 0.86, 0.12, 0.05), scenery === 'glowcap' ? '#ff5fd0' : '#ff4b3e', { at: [-1.1 + i * 1.1, 2.2 + up * 0.26, 0.12], turn: [0, 0, up * 0.75], finish: scenery === 'glowcap' ? 'glow' : 'gloss' });
  }
  return b;
}

export function flowerPot() {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0, 0], [4.6, 0], [6.2, 8.4], [6.9, 8.4], [7.1, 10.6], [6.4, 10.6], [6.2, 9.8], [0, 9.8]], 40), (v) => (v.y > 9.7 && Math.hypot(v.x, v.z) < 6.3 ? '#5a3a24' : '#d9713f'));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    b.add(shapes.bend([[Math.sin(a) * 2, 9.6, Math.cos(a) * 2], [Math.sin(a) * 2.6, 14, Math.cos(a) * 2.6], [Math.sin(a) * 4.4, 17 + (i % 2) * 2, Math.cos(a) * 4.4]], 0.24, 14), STEM);
    b.add(shapes.ball(20, 14), ['#ff5f7e', '#ffb52e', '#ff7fd0', '#fff2a8', '#ff6a3c'][i], { at: [Math.sin(a) * 4.4, 17.4 + (i % 2) * 2, Math.cos(a) * 4.4], scale: [2.1, 1.5, 2.1], finish: 'satin' });
    b.add(leafShape(5, 1.2, 0.4), '#4aa33a', { at: [0, 10, 0], turn: [-0.6, a + 0.6, 0], finish: 'satin' });
  }
  return b;
}

export function wateringCan() {
  const b = new PartBuilder();
  const tin = '#38a7c9';
  b.add(shapes.lathe([[0, 0], [5, 0], [5.2, 0.6], [4.6, 8.6], [4.9, 9], [4.4, 9], [4.2, 8], [0, 8]], 40), tin, { finish: 'gloss' });
  for (const y of [1.2, 7.4]) b.add(shapes.ring(0.04, 40), '#eafcff', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], scale: [5.05 - y * 0.06, 5.05 - y * 0.06, 5], finish: 'gloss' });
  b.add(shapes.bend([[4.4, 2.4, 0], [8, 4.6, 0], [11, 9.6, 0]], 0.75, 18), tin, { finish: 'gloss' });
  b.add(shapes.tube(2, 0.9, 1.6, 24), '#ffd45a', { at: [11.5, 10.4, 0], turn: [0, 0, -0.55], finish: 'gloss' });
  b.add(shapes.bend([[-4.3, 1.8, 0], [-8.6, 4, 0], [-8, 9.4, 0], [-3.9, 8.4, 0]], 0.5, 24), '#ffd45a', { finish: 'gloss' });
  b.add(shapes.bend([[-3.6, 8.8, 0], [0, 13.4, 0], [3.6, 8.8, 0]], 0.5, 20), '#ffd45a', { finish: 'gloss' });
  return b;
}

export function picketFence() {
  const b = new PartBuilder();
  for (let i = -2; i <= 2; i += 1) {
    b.add(shapes.box(4.6, 30, 1.2, 0.3, 1), '#fdfaf3', { at: [i * 6.4, 15, 0] });
    b.add(shapes.cone(4), '#fdfaf3', { at: [i * 6.4, 32, 0], turn: [0, Math.PI / 4, 0], scale: [3.25, 4.2, 0.9] });
  }
  for (const y of [9, 23]) b.add(shapes.box(32, 3, 1, 0.2, 1), '#f1ebdf', { at: [0, y, -1] });
  return b;
}

export function giantGrass(color = '#4fa83a') {
  const b = new PartBuilder();
  for (let i = 0; i < 7; i += 1) b.add(leafShape(9 + (i % 4) * 2, 0.5, 0.35), color, { at: [Math.sin(i * 2.4) * 0.8, 0, Math.cos(i * 2.4) * 0.8], turn: [-1.25 - (i % 3) * 0.08, i * 2.4, 0], finish: 'satin' });
  return b;
}

export function crystalCluster(color = '#7ae8ff') {
  const b = new PartBuilder();
  for (let i = 0; i < 6; i += 1) {
    const a = i * 1.05;
    const h = 2.4 + ((i * 7) % 4);
    b.add(shapes.tube(0.05, 0.55, h, 6), i % 2 ? color : '#c79bff', { at: [Math.sin(a) * 0.9, h / 2 - 0.2, Math.cos(a) * 0.9], turn: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], finish: 'glow' });
  }
  return b;
}

/** A spectator bug on tiptoe, waving a petal flag. */
export function spectator(shell = '#ff5a4e', flag = '#ffe14a') {
  const b = new PartBuilder();
  b.add(shapes.ball(14, 10), shell, { at: [0, 0.75, -0.05], scale: [0.5, 0.7, 0.45], finish: 'gloss' });
  b.add(shapes.ball(14, 10), '#2b2530', { at: [0, 1.6, 0.08], scale: 0.4, finish: 'satin' });
  for (const s of [-1, 1]) {
    b.add(shapes.ball(10, 8), '#ffffff', { at: [s * 0.17, 1.66, 0.38], scale: [0.14, 0.17, 0.1], finish: 'gloss' });
    b.add(shapes.ball(8, 6), '#17131f', { at: [s * 0.16, 1.65, 0.47], scale: [0.07, 0.09, 0.05] });
    b.add(shapes.bend([[s * 0.12, 1.9, 0], [s * 0.3, 2.3, 0.05]], 0.03, 5), '#2b2530');
  }
  b.add(shapes.tube(0.04, 0.04, 1.6, 6), '#8a5a34', { at: [0.6, 1.7, 0.1], turn: [0, 0, -0.25] });
  b.add(leafShape(1, 0.4, 0.2), flag, { at: [0.8, 2.2, 0.1], turn: [0, Math.PI / 2, 0.2], finish: 'satin' });
  return b;
}
