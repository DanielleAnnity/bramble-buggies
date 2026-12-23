// Sky dome, sun or moon, drifting clouds or stars, and the lights that go with them.
import * as THREE from '../../vendor/three.min.js';
import { seededRandom } from '../core/math.js';

const SKY_VERTEX = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`;
const SKY_FRAGMENT = `
uniform vec3 top; uniform vec3 low; uniform vec3 sunColor; uniform vec3 sunDir; uniform float night; uniform float time;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 3.0) * 0.28 + noise(p * 4.3 + 7.0) * 0.17; }
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 color = mix(low, top, pow(h, 0.55));
  float s = max(dot(d, sunDir), 0.0);
  color += sunColor * (pow(s, 900.0) * 3.0 + pow(s, 28.0) * 0.28 + pow(s, 5.0) * 0.12);
  if (d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.22) * 2.1 + time * 0.008;
    float c = smoothstep(0.5, 0.74, cloud(p)) * smoothstep(0.02, 0.2, d.y);
    vec3 lit = mix(vec3(1.0), sunColor, 0.35) * mix(1.0, 0.28, night);
    color = mix(color, mix(lit * 0.86, lit, smoothstep(0.55, 0.85, cloud(p + sunDir.xz * 0.12))), c * mix(0.9, 0.35, night));
    vec2 cell = floor(d.xz / (d.y + 0.35) * 90.0);
    color += night * step(0.9955, hash(cell)) * smoothstep(0.05, 0.4, d.y) * (0.6 + 0.4 * sin(time * 2.0 + hash(cell + 4.0) * 40.0));
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(theme) {
    this.group = new THREE.Group();
    this.sunDir = new THREE.Vector3(...theme.sunFrom).normalize();
    this.uniforms = {
      top: { value: new THREE.Color(theme.skyTop) }, low: { value: new THREE.Color(theme.skyLow) }, sunColor: { value: new THREE.Color(theme.sun) },
      sunDir: { value: this.sunDir }, night: { value: theme.night ? 1 : 0 }, time: { value: 0 },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 24), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);

    this.sun = new THREE.DirectionalLight(theme.sun, theme.sunPower);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(3072, 3072);
    Object.assign(this.sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 320 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.radius = 3;
    this.group.add(this.sun, this.sun.target, new THREE.HemisphereLight(theme.fill, theme.bounce, theme.fillPower));
    this.motes = this.floatMotes(theme);
    this.group.add(this.motes);
  }

  /** Pollen by day, fireflies by night. */
  floatMotes(theme) {
    const random = seededRandom(5);
    const count = 260;
    const positions = new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? random() * 14 : (random() - 0.5) * 110));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size: theme.night ? 0.42 : 0.2, map: softDot(), color: theme.night ? '#d8ff7a' : '#fffbe0', transparent: true, opacity: theme.night ? 0.95 : 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  }

  /** Keep the shadow box and dome with the camera. */
  follow(x, y, z, camera, time) {
    this.dome.position.copy(camera.position);
    this.uniforms.time.value = time;
    const snap = 2;
    const cx = Math.round(x / snap) * snap;
    const cz = Math.round(z / snap) * snap;
    this.sun.target.position.set(cx, y, cz);
    this.sun.position.set(cx + this.sunDir.x * 150, y + this.sunDir.y * 150, cz + this.sunDir.z * 150);
    this.motes.position.set(cx, y + Math.sin(time * 0.5) * 0.8, cz);
    this.motes.rotation.y = time * 0.02;
  }
}

let dot;
/** A soft round sprite shared by every particle. */
export function softDot() {
  if (dot) return dot;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.4, 'rgba(255,255,255,0.75)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  dot = new THREE.CanvasTexture(canvas);
  return dot;
}
