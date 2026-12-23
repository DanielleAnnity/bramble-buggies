// Sculpts each kart: a hollowed fruit shell on daisy-hub wheels with a bug at the wheel.
import * as THREE from '../../vendor/three.min.js';
import { PartBuilder, shapes, leafShape } from '../core/part-builder.js';
import { smoothstep, lerp, damp, TAU } from '../core/math.js';
import { NITRO } from './kart-physics.js';

const RIND = '#2a2430';

/** The fruit body: a low ellipsoid with a cockpit scooped out of the top. */
function hollowFruit() {
  const g = new THREE.SphereGeometry(1, 56, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    let y = p.getY(i);
    const z = p.getZ(i);
    const inside = 1 - smoothstep(0.42, 0.56, Math.hypot(x / 1.05, (z + 0.12) / 0.92));
    if (y > 0) y = lerp(y, 0.42, inside);
    if (y < -0.35) y = lerp(y, -0.35, 0.75);
    p.setY(i, y);
  }
  g.computeVertexNormals();
  return g;
}

const inCockpit = (v) => v.y > 0 && Math.hypot(v.x / 1.05, (v.z + 0.12) / 0.92) < 0.5;

const FRUIT_SKIN = {
  strawberry: (v, r) => (v.y > 0.75 ? '#ff4a50' : r.color),
  lemon: (v, r) => (Math.abs(v.x) < 0.09 ? '#fff3a8' : r.color),
  blueberry: (v, r) => (v.z > 0.72 ? '#5f97ff' : r.color),
  watermelon: (v) => (Math.sin(Math.atan2(v.x, v.y + 0.25) * 9 + Math.sin(v.z * 9) * 0.45) > 0.1 ? '#2fae44' : '#0f6b2c'),
  orange: (v, r) => (Math.abs(v.x) < 0.09 ? '#ffb35c' : r.color),
  plum: (v, r) => (Math.abs(v.x) < 0.07 ? '#5a12a8' : r.color),
  dragonfruit: (v, r) => (v.y > 0.6 ? '#ff74bd' : r.color),
  coconut: (v, r) => (v.y < -0.02 ? '#7a4a2a' : r.color),
};

function dressFruit(b, r) {
  const skin = FRUIT_SKIN[r.fruit];
  b.add(hollowFruit(), (v) => (inCockpit(v) ? RIND : skin(v, r)), { at: [0, 0.72, 0], scale: [0.98, 0.6, 1.5], finish: 'gloss' });
  const onSkin = (angle, along, lift = 1) => {
    const ring = Math.sqrt(Math.max(0, 1 - along * along)) * lift;
    return [Math.sin(angle) * ring * 0.98, 0.72 + Math.cos(angle) * ring * 0.6, along * 1.5 * lift];
  };
  if (r.fruit === 'strawberry') {
    for (let i = 0; i < 46; i += 1) {
      const along = -0.85 + (i % 8) * 0.24;
      const angle = -1.45 + Math.floor(i / 8) * 0.56 + (i % 2) * 0.28;
      if (along > -0.7 && along < 0.42 && Math.abs(angle) < 0.75) continue;
      b.add(shapes.ball(8, 6), '#ffe27a', { at: onSkin(angle, along, 1.005), scale: [0.045, 0.045, 0.075], finish: 'satin' });
    }
  }
  if (r.fruit === 'lemon') b.add(shapes.ball(20, 14), '#ffe14a', { at: [0, 0.76, 1.5], scale: [0.26, 0.22, 0.26], finish: 'gloss' });
  if (r.fruit === 'blueberry') {
    for (let i = 0; i < 6; i += 1) b.add(shapes.cone(8), '#a9c9ff', { at: [Math.sin((i / 6) * TAU) * 0.3, 0.8 + Math.cos((i / 6) * TAU) * 0.24, 1.42], turn: [1.2, 0, 0], scale: [0.13, 0.3, 0.13], finish: 'satin' });
  }
  if (r.fruit === 'dragonfruit') {
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 ? 1 : -1;
      const along = -0.8 + Math.floor(i / 2) * 0.26;
      b.add(leafShape(0.55, 0.16, 0.5), '#b8f04a', { at: onSkin(side * 1.05, along, 0.97), turn: [-0.2, Math.PI - side * 0.75, 0], finish: 'satin' });
    }
  }
  if (r.fruit === 'orange' || r.fruit === 'plum') {
    b.add(shapes.tube(0.05, 0.07, 0.3, 8), '#6b4226', { at: [0, 1.12, 1.02], turn: [0.5, 0, 0] });
    b.add(leafShape(0.6, 0.2, 0.3), '#4cb43a', { at: [0.02, 1.14, 1.0], turn: [0, 0.9, 0.1], finish: 'satin' });
  }
  if (r.fruit === 'coconut') {
    for (const x of [-0.2, 0.2]) b.add(shapes.ball(12, 8), '#4a2a18', { at: [x, 0.72, 1.42], scale: [0.09, 0.09, 0.06] });
    b.add(shapes.ball(12, 8), '#4a2a18', { at: [0, 0.52, 1.42], scale: [0.09, 0.09, 0.06] });
  }
  if (r.fruit === 'watermelon') b.add(shapes.ring(0.12, 32), '#ff5f7a', { at: [0, 1.0, -0.17], turn: [Math.PI / 2, 0, 0], scale: [0.56, 0.74, 0.5], finish: 'gloss' });
}

function buildChassis(r) {
  const b = new PartBuilder();
  dressFruit(b, r);
  // Bumpers, side steps and a leaf wing on twig struts.
  b.add(shapes.bend([[-0.8, 0.36, 1.2], [-0.45, 0.34, 1.62], [0.45, 0.34, 1.62], [0.8, 0.36, 1.2]], 0.1, 20), r.trim, { finish: 'gloss' });
  b.add(shapes.bend([[-0.75, 0.4, -1.2], [-0.4, 0.4, -1.55], [0.4, 0.4, -1.55], [0.75, 0.4, -1.2]], 0.09, 20), r.trim, { finish: 'gloss' });
  for (const side of [-1, 1]) {
    b.add(shapes.box(0.2, 0.14, 1.25, 0.06), r.trim, { at: [side * 0.98, 0.34, 0], finish: 'gloss' });
    b.add(shapes.tube(0.05, 0.06, 0.75, 8), '#7a4e2c', { at: [side * 0.42, 1.28, -1.25], turn: [-0.3, 0, side * 0.12] });
    b.add(shapes.tube(0.11, 0.14, 0.5, 12), '#8c8f9c', { at: [side * 0.34, 0.62, -1.5], turn: [Math.PI / 2 + 0.25, 0, 0], finish: 'metal' });
    b.add(shapes.tube(0.1, 0.1, 0.04, 12), '#ff8a2a', { at: [side * 0.34, 0.555, -1.75], turn: [Math.PI / 2 + 0.25, 0, 0], finish: 'glow' });
    b.add(leafShape(1.15, 0.36, 0.22), r.fruit === 'coconut' ? '#4cb43a' : r.trim, { at: [side * 0.02, 1.6, -1.36], turn: [0, side * Math.PI / 2, 0], finish: 'gloss' });
    b.add(shapes.ball(16, 12), '#fff7cf', { at: [side * 0.46, 0.72, 1.26], scale: [0.15, 0.15, 0.1], finish: 'glow' });
  }
  b.add(shapes.ring(0.16, 24), '#1f1b28', { at: [0, 1.22, 0.34], turn: [-0.9, 0, 0], scale: 0.24, finish: 'satin' });
  return b.toGroup();
}

function buildWheel(radius, width, r) {
  const b = new PartBuilder();
  const flat = { turn: [0, Math.PI / 2, 0] };
  b.add(shapes.ring(0.36, 28), '#25212c', { ...flat, scale: [radius * 0.76, radius * 0.76, width * 1.35] });
  b.add(shapes.tube(1, 1, 1, 24), '#3b3446', { turn: [0, 0, Math.PI / 2], scale: [radius * 0.6, width * 0.7, radius * 0.6] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      b.add(shapes.ball(10, 8), r.fruit === 'coconut' ? '#7fd8b0' : '#fffdf5', { at: [side * width * 0.44, Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36], turn: [a, 0, 0], scale: [0.045, radius * 0.24, radius * 0.13], finish: 'satin' });
    }
    b.add(shapes.ball(12, 8), '#ffc21a', { at: [side * width * 0.48, 0, 0], scale: [0.07, radius * 0.18, radius * 0.18], finish: 'gloss' });
  }
  return b.toGroup();
}

function buildBug(r) {
  const b = new PartBuilder();
  const faces = { ladybird: '#2b2530', bee: '#ffc928', beetle: '#3350b8', caterpillar: '#9be84f', ant: '#a8452a', moth: '#efe0c8', butterfly: '#5a3a8c', cricket: '#6fcf8e' };
  const skin = faces[r.bug];
  b.add(shapes.ball(), skin, { at: [0, 0.42, 0], scale: [0.36, 0.42, 0.32], finish: 'satin' });
  b.add(shapes.ring(0.32, 20), r.color, { at: [0, 0.74, 0.02], turn: [Math.PI / 2, 0, 0], scale: [0.25, 0.25, 0.32], finish: 'satin' });
  b.add(shapes.ball(28, 20), skin, { at: [0, 1.12, 0.06], scale: [0.46, 0.43, 0.42], finish: 'satin' });
  // Racing cap in team colour, peak up, with a stripe.
  b.add(shapes.dome(28, 12), (v) => (Math.abs(v.x) < 0.16 ? '#fffdf5' : r.color), { at: [0, 1.2, 0.02], turn: [-0.18, 0, 0], scale: [0.49, 0.42, 0.46], finish: 'gloss' });
  for (const side of [-1, 1]) {
    b.add(shapes.ball(20, 14), '#ffffff', { at: [side * 0.19, 1.13, 0.4], scale: [0.165, 0.19, 0.12], finish: 'gloss' });
    b.add(shapes.ball(14, 10), '#17131f', { at: [side * 0.17, 1.12, 0.505], scale: [0.08, 0.105, 0.045], finish: 'gloss' });
    b.add(shapes.ball(8, 6), '#ffffff', { at: [side * 0.17 + 0.03, 1.165, 0.545], scale: 0.026, finish: 'glow' });
    b.add(shapes.bend([[side * 0.16, 1.55, 0.05], [side * 0.26, 1.86, 0.0], [side * 0.42, 2.02, 0.12]], 0.028, 12), '#2b2530');
    b.add(shapes.ball(12, 8), r.color, { at: [side * 0.42, 2.03, 0.12], scale: 0.085, finish: 'gloss' });
    b.add(shapes.bend([[side * 0.3, 0.6, 0.1], [side * 0.42, 0.48, 0.32], [side * 0.18, 0.5, 0.52]], 0.065, 10), skin, { finish: 'satin' });
  }
  b.add(shapes.bend([[-0.1, 0.94, 0.45], [0, 0.9, 0.475], [0.1, 0.94, 0.45]], 0.022, 8), '#17131f');
  if (r.bug === 'bee') for (const y of [0.3, 0.5]) b.add(shapes.ring(0.2, 20), '#2b2530', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], scale: [0.33, 0.29, 0.3] });
  if (r.bug === 'bee' || r.bug === 'moth' || r.bug === 'butterfly') {
    for (const side of [-1, 1]) {
      b.add(shapes.ball(18, 10), r.bug === 'bee' ? '#dff4ff' : r.shell, { at: [side * 0.55, 0.92, -0.32], turn: [0.1, side * 0.5, side * -0.7], scale: [0.46, 0.3, 0.035], finish: 'gloss' });
      b.add(shapes.ball(18, 10), r.bug === 'bee' ? '#c9ecff' : r.color, { at: [side * 0.44, 0.52, -0.34], turn: [0, side * 0.5, side * 0.35], scale: [0.32, 0.22, 0.035], finish: 'gloss' });
    }
  } else {
    b.add(shapes.ball(20, 14), (v) => (r.bug === 'ladybird' && Math.hypot(Math.abs(v.x) - 0.45, v.y - 0.25) < 0.26 ? '#221c28' : r.shell), { at: [0, 0.5, -0.2], scale: [0.42, 0.44, 0.26], finish: 'gloss' });
  }
  return b.toGroup();
}

function flameMesh() {
  const g = new THREE.ConeGeometry(0.2, 1.3, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.65);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
}

/** An acorn-cap bubble shown while a shield is up. */
function shieldMesh() {
  return new THREE.Mesh(new THREE.SphereGeometry(2.1, 32, 20), new THREE.MeshPhysicalMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.14, roughness: 0.05, emissive: '#ffb833', emissiveIntensity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
}

export class KartModel {
  constructor(racer) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.chassis = buildChassis(racer);
    this.body.add(this.chassis);
    this.driver = buildBug(racer);
    this.driver.position.set(0, 0.62, -0.2);
    this.body.add(this.driver);
    this.wheels = [];
    for (const [x, z, radius, width] of [[-1.0, 0.98, 0.42, 0.36], [1.0, 0.98, 0.42, 0.36], [-1.06, -1.0, 0.5, 0.46], [1.06, -1.0, 0.5, 0.46]]) {
      const pivot = new THREE.Group();
      const wheel = buildWheel(radius, width, racer);
      pivot.position.set(x, radius, z);
      pivot.add(wheel);
      this.root.add(pivot);
      this.wheels.push({ pivot, wheel, radius, z, front: z > 0 });
    }
    this.flames = [-0.34, 0.34].map((x) => {
      const flame = flameMesh();
      flame.position.set(x, 0.68, -1.75);
      flame.visible = false;
      this.body.add(flame);
      return flame;
    });
    this.shield = shieldMesh();
    this.shield.position.y = 1.0;
    this.shield.visible = false;
    this.root.add(this.shield);
    this.lean = 0;
    this.squash = 0;
  }

  /** Pose the model from the simulated kart. */
  pose(kart, time, dt) {
    const { root, body } = this;
    root.position.set(kart.x, kart.y, kart.z);
    this.pitch = damp(this.pitch ?? 0, kart.grounded ? -Math.atan(kart.slope) : clampPitch(-kart.vy * 0.018), 10, dt);
    this.roll = damp(this.roll ?? 0, kart.grounded ? kart.bank : 0, 10, dt);
    root.rotation.set(0, 0, 0);
    root.rotation.order = 'YXZ';
    root.rotation.y = kart.heading - kart.slide * 0.42 + kart.spinAngle;
    // A crash tips the tail up over the nose, folds the body and throws the driver forward.
    const fold = kart.crumple ** 1.5;
    root.rotation.x = this.pitch + fold * 0.3;
    root.rotation.z = this.roll;
    this.lean = damp(this.lean, -kart.steer * 0.07 - kart.slide * 0.1, 9, dt);
    if (kart.landed > 0) this.squash = Math.min(0.3, kart.landed * 0.02);
    this.squash = damp(this.squash, 0, 9, dt);
    const rumble = kart.grounded ? Math.sin(time * 46 + kart.id) * 0.012 * Math.min(1, Math.abs(kart.speed) / 10 + 0.4) : 0;
    body.position.y = rumble - this.squash * 0.4;
    body.rotation.z = this.lean;
    body.rotation.x = (kart.nitroOn ? -0.1 : kart.boost > 0 ? -0.06 : 0) + fold * 0.08;
    body.position.z = fold * 0.22;
    body.scale.set(1 + this.squash * 0.4 + fold * 0.16, 1 - this.squash + fold * 0.1, 1 + this.squash * 0.3 - fold * 0.26);
    this.driver.rotation.x = fold * 0.7;
    this.driver.rotation.z = kart.steer * 0.22;
    this.driver.rotation.y = -kart.steer * 0.3;
    for (const w of this.wheels) {
      w.wheel.rotation.x += (kart.speed * dt) / w.radius;
      w.pivot.position.z = w.z * (1 - fold * 0.22) + fold * 0.22;
      w.pivot.rotation.y = w.front ? -kart.steer * 0.42 + kart.slide * 0.5 : 0;
    }
    for (const flame of this.flames) {
      flame.visible = kart.boost > 0 || kart.nitroOn;
      const girth = kart.nitroOn ? 1.5 : 1;
      flame.scale.set(girth, girth, 0.8 + Math.sin(time * 60) * 0.2 + (kart.nitroOn ? 1.5 : Math.min(1, kart.boost)));
      flame.material.color.set(kart.nitroOn ? NITRO.color : kart.boostColor);
    }
    this.shield.visible = kart.shield > 0;
    this.shield.rotation.y = time * 2;
    const blink = kart.shrug > 0 && kart.spin <= 0 && Math.sin(time * 34) > 0.45;
    root.visible = !blink;
  }
}

const clampPitch = (v) => Math.max(-0.4, Math.min(0.4, v));
