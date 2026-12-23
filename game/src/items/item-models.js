// How items look on the road: dew pods, honey puddles, rolling burrs, and the towing bumblebee.
import * as THREE from '../../vendor/three.min.js';
import { PartBuilder, shapes } from '../core/part-builder.js';
import { TAU } from '../core/math.js';

function podModel() {
  const group = new THREE.Group();
  const dew = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 22), new THREE.MeshPhysicalMaterial({ color: '#3cc4ff', transparent: true, opacity: 0.46, roughness: 0.03, clearcoat: 1, emissive: '#2fb4ff', emissiveIntensity: 0.5, depthWrite: false }));
  const seed = new PartBuilder();
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? 0.42 : 0.92;
    const a = (i / 10) * TAU;
    star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  seed.add(new THREE.ExtrudeGeometry(star, { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.1), '#ffc61a', { finish: 'glow' });
  const core = seed.toGroup({ shadows: false });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.41, 0.085, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
  const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  gleam.position.set(-0.5, 0.68, 0.72);
  group.add(core, dew, rim, gleam);
  return { group, core, rim, gleam };
}

function honeyModel() {
  const b = new PartBuilder();
  b.add(shapes.ball(28, 10), '#ff9d0a', { at: [0, 0.08, 0], scale: [1.75, 0.2, 1.6], finish: 'gloss' });
  for (let i = 0; i < 7; i += 1) b.add(shapes.ball(16, 8), '#ffb01f', { at: [Math.sin(i * 0.9) * 1.5, 0.06, Math.cos(i * 0.9) * 1.45], scale: [0.65, 0.16, 0.6], finish: 'gloss' });
  b.add(shapes.lathe([[0, 0], [0.55, 0.05], [0.7, 0.5], [0.5, 1.0], [0.6, 1.15], [0, 1.15]], 20), '#e8842a', { at: [0.2, 0.3, 0], turn: [0.3, 0, 0.9], finish: 'gloss' });
  return b.toGroup();
}

function burrModel() {
  const b = new PartBuilder();
  b.add(shapes.ball(20, 14), '#a23cff', { scale: 0.8, finish: 'gloss' });
  for (let i = 0; i < 44; i += 1) {
    const y = 1 - (i / 43) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    b.add(shapes.cone(6), i % 3 ? '#d79bff' : '#8dff6a', { at: d.clone().multiplyScalar(1.02).toArray(), turn: [e.x, e.y, e.z], scale: [0.13, 0.62, 0.13], finish: 'satin' });
  }
  return b.toGroup();
}

function beeModel() {
  const b = new PartBuilder();
  b.add(shapes.ball(28, 20), (v) => (Math.sin(v.z * 8.5) > 0.15 ? '#2b2530' : '#ffd21a'), { scale: [0.95, 0.9, 1.35], finish: 'satin' });
  b.add(shapes.ball(20, 14), '#2b2530', { at: [0, 0.15, 1.4], scale: 0.62, finish: 'satin' });
  for (const s of [-1, 1]) {
    b.add(shapes.ball(12, 10), '#ffffff', { at: [s * 0.28, 0.3, 1.88], scale: [0.2, 0.26, 0.12], finish: 'gloss' });
    b.add(shapes.tube(0.035, 0.035, 3.4, 6), '#fff2d0', { at: [s * 0.5, -0.75, -1.6], turn: [1.15, 0, 0] });
  }
  const group = b.toGroup();
  const wings = [-1, 1].map((s) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8).scale(1.1, 0.04, 0.55).translate(s * 1.1, 0, 0), new THREE.MeshPhysicalMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.6, roughness: 0.1 }));
    wing.position.set(s * 0.3, 0.75, 0.1);
    group.add(wing);
    return wing;
  });
  return { group, wings };
}

/** Mirrors an ItemSystem on screen. */
export class ItemModels {
  constructor(items, karts) {
    this.group = new THREE.Group();
    this.pods = items.pods.map((pod) => {
      const model = podModel();
      model.group.position.set(pod.x, pod.y + 1.65, pod.z);
      this.group.add(model.group);
      return model;
    });
    this.trapPool = [];
    this.burrPool = [];
    this.bees = karts.map(() => {
      const bee = beeModel();
      bee.group.visible = false;
      this.group.add(bee.group);
      return bee;
    });
  }

  borrow(pool, index, make) {
    if (!pool[index]) {
      pool[index] = make();
      this.group.add(pool[index]);
    }
    pool[index].visible = true;
    return pool[index];
  }

  sync(items, karts, time, camera) {
    items.pods.forEach((pod, i) => {
      const { group, core, rim, gleam } = this.pods[i];
      group.visible = pod.sleep < 0.4;
      group.scale.setScalar(pod.sleep > 0 ? 1 - pod.sleep / 0.4 : 1);
      group.position.y = pod.y + 1.65 + Math.sin(time * 2.4 + i) * 0.16;
      core.rotation.y = time * 2 + i;
      rim.quaternion.copy(camera.quaternion);
      gleam.position.set(-0.45, 0.62, 0.72).applyQuaternion(camera.quaternion);
    });
    this.trapPool.forEach((m) => { m.visible = false; });
    items.traps.forEach((trap, i) => {
      const m = this.borrow(this.trapPool, i, honeyModel);
      m.position.set(trap.x, trap.y + 0.05, trap.z);
      m.rotation.y = trap.turn;
      m.scale.setScalar(Math.min(1, trap.age * 5 + 0.2));
    });
    this.burrPool.forEach((m) => { m.visible = false; });
    items.burrs.forEach((burr, i) => {
      const m = this.borrow(this.burrPool, i, burrModel);
      m.position.set(burr.x, burr.y + 1, burr.z);
      m.rotation.set(time * 16, burr.heading, 0, 'YXZ');
    });
    karts.forEach((kart, i) => {
      const { group, wings } = this.bees[i];
      group.visible = kart.bee > 0;
      if (!group.visible) return;
      group.position.set(kart.x + Math.sin(kart.heading) * 4.2, kart.y + 2.6 + Math.sin(time * 9) * 0.16, kart.z + Math.cos(kart.heading) * 4.2);
      group.rotation.y = kart.heading;
      wings.forEach((wing, s) => { wing.rotation.z = (s ? 1 : -1) * Math.sin(time * 75) * 0.7; });
    });
  }
}
