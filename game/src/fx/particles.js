// Pooled particles: drift sparks, dust, exhaust flame, honey splats, gale seeds and finish petals.
import * as THREE from '../../vendor/three.min.js';
import { softDot } from '../scenery/sky.js';

const VERTEX = `
attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale;
void main() { vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`;
const FRAGMENT = `
uniform sampler2D map; uniform float hard; varying vec4 vTint;
void main() { float a = texture2D(map, gl_PointCoord).a; a = mix(a, smoothstep(0.35, 0.5, a), hard); if (a * vTint.a < 0.01) discard; gl_FragColor = vec4(vTint.rgb, a * vTint.a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

class ParticlePool {
  constructor(capacity, { additive = false, hard = 0 } = {}) {
    this.capacity = capacity;
    this.cursor = 0;
    this.live = new Float32Array(capacity);
    this.span = new Float32Array(capacity);
    this.velocity = new Float32Array(capacity * 3);
    this.fall = new Float32Array(capacity);
    this.grow = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
    this.size = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.tint = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4);
    g.setAttribute('position', this.position);
    g.setAttribute('size', this.size);
    g.setAttribute('tint', this.tint);
    this.uniforms = { map: { value: softDot() }, scale: { value: 800 }, hard: { value: hard } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.points.frustumCulled = false;
    this.color = new THREE.Color();
  }

  emit(x, y, z, vx, vy, vz, { color, size, life, fall = 0, grow = 0, alpha = 1 }) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.capacity;
    this.live[i] = this.span[i] = life;
    this.position.setXYZ(i, x, y, z);
    this.velocity.set([vx, vy, vz], i * 3);
    this.fall[i] = fall;
    this.grow[i] = grow;
    this.alpha[i] = alpha;
    this.size.setX(i, size);
    this.color.set(color);
    this.tint.setXYZW(i, this.color.r, this.color.g, this.color.b, alpha);
  }

  step(dt) {
    const p = this.position.array;
    const v = this.velocity;
    for (let i = 0; i < this.capacity; i += 1) {
      if (this.live[i] <= 0) continue;
      this.live[i] -= dt;
      const k = i * 3;
      v[k + 1] -= this.fall[i] * dt;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
      this.size.array[i] += this.grow[i] * dt;
      this.tint.array[i * 4 + 3] = this.live[i] > 0 ? this.alpha[i] * Math.min(1, (this.live[i] / this.span[i]) * 1.6) : 0;
    }
    for (const attribute of [this.position, this.size, this.tint]) attribute.needsUpdate = true;
  }
}

const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;
const PETALS = ['#ff5f8f', '#ffd23e', '#ffffff', '#6fd6ff', '#9be84f', '#c07bff'];

export class Particles {
  constructor() {
    this.group = new THREE.Group();
    this.glow = new ParticlePool(1600, { additive: true });
    this.puff = new ParticlePool(1400);
    this.bits = new ParticlePool(1400, { hard: 1 });
    this.pools = [this.glow, this.puff, this.bits];
    this.group.add(...this.pools.map((pool) => pool.points));
  }

  setViewport(height, fov) {
    const scale = height / (2 * Math.tan((fov * Math.PI) / 360));
    for (const pool of this.pools) pool.uniforms.scale.value = scale;
  }

  step(dt) {
    for (const pool of this.pools) pool.step(dt);
  }

  /** The wheels' trail: tiered drift sparks on the road, turf and dust off it. */
  trail(kart, tierColor, dustColor) {
    const fx = Math.sin(kart.heading);
    const fz = Math.cos(kart.heading);
    for (const side of [-1, 1]) {
      const x = kart.x - fx * 1.1 + fz * side * 1.05;
      const z = kart.z - fz * 1.1 - fx * side * 1.05;
      if (kart.driftSide && kart.grounded) {
        this.puff.emit(x, kart.y + 0.25, z, jitter(1), 1 + Math.random(), jitter(1), { color: '#fff6e8', size: 0.5, life: 0.45, grow: 2, alpha: 0.24 });
        if (tierColor) {
          for (let i = 0; i < 4; i += 1) this.bits.emit(x, kart.y + 0.18, z, kart.vx * 0.35 + jitter(4), 2 + Math.random() * 5, kart.vz * 0.35 + jitter(4), { color: tierColor, size: 0.12 + Math.random() * 0.2, life: 0.35 + Math.random() * 0.25, fall: 15 });
          this.glow.emit(x, kart.y + 0.3, z, 0, 0.4, 0, { color: tierColor, size: 1.1, life: 0.12, alpha: 0.7 });
        }
      } else if (kart.surface !== 'road' && kart.grounded && Math.abs(kart.speed) > 9 && Math.random() < 0.6) {
        this.puff.emit(x, kart.y + 0.2, z, jitter(1.5), 1.5 + Math.random() * 2, jitter(1.5), { color: dustColor, size: 0.5, life: 0.6, grow: 2.2, fall: 2, alpha: 0.6 });
      }
      if (kart.boost > 0 || kart.bee > 0) {
        this.glow.emit(kart.x - fx * 2 + fz * side * 0.34, kart.y + 0.75, kart.z - fz * 2 - fx * side * 0.34, kart.vx * 0.3 + jitter(1.2), jitter(1) + 0.6, kart.vz * 0.3 + jitter(1.2), { color: kart.boostColor, size: 0.6, life: 0.24, grow: -1.6, alpha: 0.6 });
      }
    }
    if (kart.slowed > 0 && kart.grounded) this.bits.emit(kart.x + jitter(1.6), kart.y + 0.5 + Math.random() * 2.4, kart.z + jitter(1.6), jitter(3), 0.8, jitter(3), { color: '#f2fbff', size: 0.24, life: 0.7 });
  }

  /** Twin cyan jets while nitro burns. */
  nitroJet(kart, color) {
    const fx = Math.sin(kart.heading);
    const fz = Math.cos(kart.heading);
    for (const side of [-0.34, 0.34]) {
      const x = kart.x - fx * 2.1 + fz * side;
      const z = kart.z - fz * 2.1 - fx * side;
      this.glow.emit(x, kart.y + 0.75, z, kart.vx * 0.35 + jitter(0.8), jitter(0.6), kart.vz * 0.35 + jitter(0.8), { color, size: 0.85, life: 0.3, grow: -1.8, alpha: 0.75 });
      this.bits.emit(x, kart.y + 0.7, z, kart.vx * 0.2 + jitter(2.5), jitter(1.5) + 0.8, kart.vz * 0.2 + jitter(2.5), { color: Math.random() < 0.5 ? color : '#ffffff', size: 0.1 + Math.random() * 0.12, life: 0.35 });
    }
  }

  /** A crash: a flash, chips of whatever was hit thrown back over the kart, and a ring of dust. */
  impact({ x, y, z, nx, nz, debris, force }, paint) {
    this.glow.emit(x, y + 0.3, z, 0, 0, 0, { color: '#fff3c4', size: 5.5 * force, life: 0.16, grow: 10, alpha: 0.9 });
    const chips = [debris, debris, '#ffffff', '#ffe14a', paint];
    for (let i = 0; i < 44 * force; i += 1) {
      const out = 3 + Math.random() * 9 * force;
      this.bits.emit(x, y, z, nx * out + jitter(6), 3 + Math.random() * 8, nz * out + jitter(6), { color: chips[i % chips.length], size: 0.14 + Math.random() * 0.3, life: 0.6 + Math.random() * 0.6, fall: 20 });
    }
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2;
      this.puff.emit(x, y - 0.5, z, Math.sin(a) * 8, 0.8, Math.cos(a) * 8, { color: '#fff6e8', size: 0.9, life: 0.5, grow: 3.4, alpha: 0.5 });
    }
  }

  burst(x, y, z, colors, count, speed, size = 0.34) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * 7;
      const r = speed * (0.4 + Math.random() * 0.6);
      this.bits.emit(x, y, z, Math.sin(a) * r, 2 + Math.random() * speed, Math.cos(a) * r, { color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.8), life: 0.6 + Math.random() * 0.5, fall: 16 });
    }
  }

  /** Petals thrown over the finish line. */
  throwPetals(x, y, z, count = 26, spread = 9) {
    for (let i = 0; i < count; i += 1) this.bits.emit(x + jitter(spread), y + 5 + Math.random() * 5, z + jitter(spread), jitter(3), Math.random() * 3, jitter(3), { color: PETALS[i % PETALS.length], size: 0.26 + Math.random() * 0.26, life: 2.6 + Math.random() * 1.6, fall: 2.1 });
  }
}
