// The solid things that stand in the road: upturned flower pots, crystal stumps, doughnut stacks.
// All three share a striped base, so "this will stop you" reads the same on every course.
import * as THREE from '../../vendor/three.min.js';
import { PartBuilder, shapes } from '../core/part-builder.js';
import { TAU } from '../core/math.js';

const stripes = (a, b, count = 8) => (v) => (Math.floor(((Math.atan2(v.x, v.z) + Math.PI) / TAU) * count * 2 + v.y * 1.2) % 2 ? a : b);

function stripedBase(warm, pale, finish = 'satin') {
  const b = new PartBuilder();
  b.add(shapes.tube(1.5, 1.62, 0.34, 48), stripes(warm, pale), { at: [0, 0.17, 0], finish });
  return b;
}

function flowerPot() {
  const b = stripedBase('#f5283c', '#fff8ec');
  b.add(shapes.lathe([[1.38, 0.3], [1.44, 0.4], [1.44, 0.86], [1.28, 0.92], [1.215, 1.19], [1.21, 1.21], [1.1, 1.71], [1.095, 1.73], [1.02, 2.06], [0.94, 2.14], [0, 2.14]], 36), (v) => (v.y > 1.2 && v.y < 1.72 ? '#fff3dc' : '#d9703a'), { finish: 'satin' });
  b.add(shapes.ring(0.07, 32), '#b8562a', { at: [0, 0.88, 0], turn: [Math.PI / 2, 0, 0], scale: 1.36 });
  return b;
}

function crystalStump() {
  const b = stripedBase('#ff4fd0', '#f4eaff', 'glow');
  b.add(shapes.lathe([[1.36, 0.3], [1.3, 0.7], [0.9, 1.0], [0, 1.1]], 9), '#4a3f8c', { finish: 'satin' });
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    const out = i ? 0.62 : 0;
    const h = i ? 1.5 + ((i * 5) % 3) * 0.3 : 2.5;
    b.add(shapes.tube(0.04, i ? 0.32 : 0.44, h, 6), i % 2 ? '#8dfcff' : '#59d2ff', { at: [Math.sin(a) * out, 0.7 + h / 2, Math.cos(a) * out], turn: [Math.cos(a) * 0.3 * Math.sign(i), 0, -Math.sin(a) * 0.3 * Math.sign(i)], finish: 'glow' });
  }
  return b;
}

function doughnutStack() {
  const b = stripedBase('#3f8bff', '#ffffff');
  [['#ff6fae', 0.72, 0.98], ['#6b3a24', 1.42, 0.86]].forEach(([icing, y, size], layer) => {
    b.add(shapes.ring(0.42, 36), '#d99a4e', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], scale: size, finish: 'satin' });
    b.add(shapes.ring(0.4, 36), icing, { at: [0, y + 0.13, 0], turn: [Math.PI / 2, 0, 0], scale: [size, size, size * 0.9], finish: 'gloss' });
    for (let i = 0; i < 18; i += 1) {
      const a = i * 2.4 + layer;
      b.add(shapes.tube(0.035, 0.035, 0.2, 5), ['#ffe14a', '#4ad0ff', '#ffffff', '#7ee04a'][i % 4], { at: [Math.sin(a) * size, y + 0.13 + size * 0.36, Math.cos(a) * size], turn: [1.57, a * 5, 0] });
    }
  });
  b.add(shapes.ball(20, 14), '#e8182c', { at: [0, 2.0, 0], scale: 0.4, finish: 'gloss' });
  return b;
}

const BUILD = { garden: flowerPot, glowcap: crystalStump, picnic: doughnutStack };

export class RoadObstacles {
  constructor(path) {
    this.group = new THREE.Group();
    const model = BUILD[path.course.scenery]().toGroup();
    this.stands = path.obstacles.map((o) => {
      const stand = model.clone();
      stand.position.set(o.x, o.y, o.z);
      stand.rotation.order = 'YXZ';
      this.group.add(stand);
      return stand;
    });
  }

  /** A struck obstacle rocks away from the blow and settles; it never leaves its spot. */
  sync(obstacles) {
    obstacles.forEach((o, i) => {
      const stand = this.stands[i];
      const rock = o.struck < 1.2 ? Math.sin(o.struck * 19) * Math.exp(-o.struck * 4.2) * 0.3 * o.force : 0;
      stand.rotation.set(o.pushZ * rock, 0, -o.pushX * rock);
      const shove = o.struck < 0.5 ? Math.sin(Math.min(1, o.struck / 0.5) * Math.PI) * 0.16 * o.force : 0;
      stand.position.set(o.x + o.pushX * shove, o.y, o.z + o.pushZ * shove);
    });
  }
}
