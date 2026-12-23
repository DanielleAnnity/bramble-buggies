// The spread on the tablecloth for Picnic Panic: food and crockery the size of houses.
import { PartBuilder, shapes, leafShape } from '../core/part-builder.js';
import { TAU } from '../core/math.js';

export function cupcake(icing = '#ff8fc4', wrapper = '#5fc8e8') {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0, 0], [2.1, 0], [2.9, 2.9]], 40), (v) => (Math.floor(Math.atan2(v.z, v.x) * 6.4) % 2 ? wrapper : '#ffffff'), { finish: 'satin' });
  for (const [y, r, s] of [[3.1, 2.1, 0.95], [4.2, 1.5, 0.85], [5.1, 0.85, 0.7]]) b.add(shapes.ring(0.46, 32), icing, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], scale: [r, r, r * s * 1.3], finish: 'gloss' });
  b.add(shapes.ball(20, 14), icing, { at: [0, 5.6, 0], scale: [0.8, 0.8, 0.8], finish: 'gloss' });
  b.add(shapes.ball(20, 14), '#e3142c', { at: [0, 6.6, 0], scale: 0.75, finish: 'gloss' });
  b.add(shapes.bend([[0, 7.2, 0], [0.2, 8, 0], [0.8, 8.5, 0]], 0.06, 8), '#5a8a2a');
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.4;
    const y = 3.2 + (i / 26) * 2.2;
    const r = 2.85 - (y - 3.2) * 0.82;
    b.add(shapes.tube(0.07, 0.07, 0.5, 5), ['#ffe14a', '#4ad0ff', '#ffffff', '#7ee04a'][i % 4], { at: [Math.sin(a) * r, y + 0.35, Math.cos(a) * r], turn: [1.3, a * 3, 0.5], finish: 'satin' });
  }
  return b;
}

export function doughnut(icing = '#ff6fae') {
  const b = new PartBuilder();
  b.add(shapes.ring(0.42, 40), '#d99a4e', { at: [0, 1.25, 0], turn: [Math.PI / 2, 0, 0], scale: [3, 3, 3], finish: 'satin' });
  b.add(shapes.ring(0.4, 40), icing, { at: [0, 1.6, 0], turn: [Math.PI / 2, 0, 0], scale: [3, 3, 2.7], finish: 'gloss' });
  for (let i = 0; i < 34; i += 1) {
    const a = i * 2.4;
    const r = 2.3 + (i % 5) * 0.34;
    b.add(shapes.tube(0.08, 0.08, 0.55, 5), ['#ffe14a', '#4ad0ff', '#ffffff', '#7ee04a'][i % 4], { at: [Math.sin(a) * r, 2.72 - Math.abs(r - 3) * 0.35, Math.cos(a) * r], turn: [1.57, a * 5, 0] });
  }
  return b;
}

export function strawberry() {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0, 0], [0.9, 0.3], [2, 2], [2.4, 3.4], [2, 4.5], [0.9, 5], [0, 5.05]], 32), '#f02b3c', { finish: 'gloss' });
  for (let i = 0; i < 60; i += 1) {
    const y = 0.8 + (i / 60) * 3.7;
    const r = y < 2 ? 0.9 + (y - 0.3) * 0.65 : y < 3.4 ? 2 + (y - 2) * 0.285 : 2.4 - (y - 3.4) * 0.36;
    b.add(shapes.ball(5, 4), '#ffe08a', { at: [Math.sin(i * 2.4) * r, y, Math.cos(i * 2.4) * r], scale: [0.09, 0.16, 0.09] });
  }
  for (let i = 0; i < 7; i += 1) b.add(leafShape(2.1, 0.5, -0.12), '#46b03c', { at: [0, 5, 0], turn: [0.25, (i / 7) * TAU, 0], finish: 'satin' });
  return b;
}

export function teacup(china = '#ffffff', band = '#3f7be0') {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0, 0.2], [5.6, 0.7], [6.6, 1.3], [6.4, 1.5], [3, 0.9]], 44), china, { finish: 'gloss' });
  b.add(shapes.lathe([[0, 0.9], [2, 0.9], [2.4, 1.6], [4, 3.6], [4.5, 7], [4.25, 7], [3.7, 3.8], [0, 3]], 44), (v) => (v.y > 5.4 && v.y < 7 && Math.hypot(v.x, v.z) > 4.1 ? band : china), { finish: 'gloss' });
  b.add(shapes.tube(4.1, 4.1, 0.1, 40), '#a85a24', { at: [0, 6.1, 0], finish: 'gloss' });
  b.add(shapes.bend([[4.1, 6, 0], [6.9, 6.1, 0], [6.6, 3.2, 0], [3.7, 3, 0]], 0.42, 24), china, { finish: 'gloss' });
  return b;
}

export function melonSlice() {
  const b = new PartBuilder();
  const wedge = (r, depth, color, z) => {
    const g = shapes.tube(r, r, depth, 48);
    b.add(g, color, { at: [0, 0, z], turn: [Math.PI / 2, 0, 0], finish: 'satin' });
  };
  wedge(8, 2, '#1f8a36', 0);
  wedge(7.5, 2.06, '#eaf7c8', 0);
  wedge(7, 2.12, '#ff4d61', 0);
  for (let i = 0; i < 15; i += 1) for (const z of [-1.08, 1.08]) b.add(shapes.ball(8, 6), '#2a1820', { at: [Math.sin(i * 0.42 - 2.9) * -(3 + (i % 3) * 1.4), 1.4 + Math.abs(Math.cos(i * 0.42 - 2.9)) * (2 + (i % 3) * 1.4), z], scale: [0.2, 0.32, 0.06] });
  return b;
}

export function cheeseWedge() {
  const b = new PartBuilder();
  b.add(shapes.tube(5, 5, 4, 3), '#ffcf3f', { at: [0, 2, 0], finish: 'satin' });
  for (const [x, y, z, s] of [[0.5, 4, 0.4, 0.9], [-1.4, 4, 1.2, 0.6], [1.6, 4, -1.4, 0.55], [0.4, 4, 2.7, 0.5]]) b.add(shapes.ball(14, 10), '#e8a81e', { at: [x, y, z], scale: [s, 0.12, s] });
  return b;
}

export function juiceBottle() {
  const b = new PartBuilder();
  b.add(shapes.lathe([[0, 0], [4, 0], [4.3, 0.8], [4.3, 11], [3.4, 13.6], [1.6, 15.6], [1.5, 19], [0, 19]], 36), (v) => (v.y > 4 && v.y < 9.4 ? '#fff6e0' : '#ff9a2e'), { finish: 'gloss' });
  b.add(shapes.tube(1.9, 1.9, 1.8, 24), '#e8453c', { at: [0, 19.6, 0], finish: 'gloss' });
  b.add(shapes.ball(24, 16), '#ff8a1a', { at: [0, 6.7, 4.1], scale: [1.8, 1.8, 0.4], finish: 'satin' });
  return b;
}

export function basket() {
  const b = new PartBuilder();
  for (let row = 0; row < 9; row += 1) {
    for (let i = 0; i < 26; i += 1) {
      const side = i < 13 ? 1 : -1;
      const x = ((i % 13) - 6) * 2.3;
      b.add(shapes.box(2.2, 1.25, 1, 0.35, 1), (row + i) % 2 ? '#c98a45' : '#a86a2e', { at: [x, 0.7 + row * 1.3, side * (8 + row * 0.16) + ((row + i) % 2 ? 0.25 : -0.1)] });
    }
    for (let i = 0; i < 14; i += 1) {
      const side = i < 7 ? 1 : -1;
      b.add(shapes.box(1, 1.25, 2.2, 0.35, 1), (row + i) % 2 ? '#c98a45' : '#a86a2e', { at: [side * (14.8 + row * 0.16), 0.7 + row * 1.3, ((i % 7) - 3) * 2.3] });
    }
  }
  b.add(shapes.box(33, 1.6, 20, 0.6), '#8a5424', { at: [0, 12.6, 0] });
  b.add(shapes.box(27, 1.8, 15, 0.8), '#e8574f', { at: [0, 13.3, 0] });
  b.add(shapes.bend([[-15, 12, 0], [-10, 25, 0], [10, 25, 0], [15, 12, 0]], 0.9, 40), '#a86a2e');
  return b;
}
