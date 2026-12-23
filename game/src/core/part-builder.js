// Builds toy-like props out of simple shapes: every part is vertex-coloured and merged by finish,
// so a whole kart body or flower draws in one or two calls and can be instanced.
import * as THREE from '../../vendor/three.min.js';

const FINISHES = {
  matte: { roughness: 0.85, metalness: 0 },
  satin: { roughness: 0.5, metalness: 0 },
  gloss: { roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 },
  metal: { roughness: 0.25, metalness: 0.9 },
  glow: { roughness: 0.6, metalness: 0, emissive: '#ffffff', emissiveIntensity: 1 },
};
const materials = new Map();

/** The shared vertex-coloured material for a finish. */
export function finishMaterial(finish) {
  if (materials.has(finish)) return materials.get(finish);
  const spec = { vertexColors: true, ...FINISHES[finish] };
  const material = finish === 'gloss' ? new THREE.MeshPhysicalMaterial(spec) : new THREE.MeshStandardMaterial(spec);
  if (finish === 'glow') {
    // Glowing parts shine in their own vertex colour.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 1.15;');
    };
  }
  materials.set(finish, material);
  return material;
}

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const position = new THREE.Vector3();
const scaling = new THREE.Vector3();
const vertex = new THREE.Vector3();

export class PartBuilder {
  constructor() {
    this.groups = new Map();
  }

  /** Add a shape. `color` is a CSS colour, or a function of the unscaled vertex returning one. */
  add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, finish = 'matte' } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const paint = new THREE.Color();
    if (typeof color !== 'function') paint.set(color);
    for (let i = 0; i < count; i += 1) {
      if (typeof color === 'function') paint.set(color(vertex.fromBufferAttribute(g.attributes.position, i)));
      paint.toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    matrix.compose(position.set(...at), quaternion.setFromEuler(euler.set(...turn)), scaling.set(...s));
    g.applyMatrix4(matrix);
    if (!this.groups.has(finish)) this.groups.set(finish, []);
    this.groups.get(finish).push(g);
    return this;
  }

  parts() {
    return [...this.groups].map(([finish, list]) => ({ geometry: THREE.mergeGeometries(list), material: finishMaterial(finish) }));
  }

  toGroup({ shadows = true } = {}) {
    const group = new THREE.Group();
    for (const { geometry, material } of this.parts()) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      group.add(mesh);
    }
    return group;
  }

  /**
   * Instanced meshes for a list of places {x, y, z, turn, scale, lean}. Places are grouped into
   * square plots, one mesh per plot and finish, so whatever is out of view is never drawn.
   */
  toInstances(places, { shadows = true, plot = 70 } = {}) {
    const group = new THREE.Group();
    const plots = new Map();
    for (const p of places) {
      const key = `${Math.floor(p.x / plot)},${Math.floor(p.z / plot)}`;
      if (!plots.has(key)) plots.set(key, []);
      plots.get(key).push(p);
    }
    for (const { geometry, material } of this.parts()) {
      for (const list of plots.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, list.length);
        list.forEach((p, i) => {
          quaternion.setFromEuler(euler.set(p.lean ?? 0, p.turn ?? 0, 0, 'YXZ'));
          const s = p.scale ?? 1;
          mesh.setMatrixAt(i, matrix.compose(position.set(p.x, p.y, p.z), quaternion, scaling.set(s, s, s)));
        });
        mesh.castShadow = shadows;
        mesh.receiveShadow = shadows;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    }
    return group;
  }
}

export const shapes = {
  ball: (w = 24, h = 16) => new THREE.SphereGeometry(1, w, h),
  dome: (w = 24, h = 10) => new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, Math.PI / 2),
  tube: (top = 1, bottom = 1, height = 1, sides = 16) => new THREE.CylinderGeometry(top, bottom, height, sides),
  cone: (sides = 16) => new THREE.ConeGeometry(1, 1, sides),
  ring: (thickness = 0.3, sides = 24) => new THREE.TorusGeometry(1, thickness, 12, sides),
  box: (w = 1, h = 1, d = 1, r = 0.08, bevels = 2) => new THREE.RoundedBoxGeometry(w, h, d, bevels, r),
  lathe: (profile, sides = 28) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides),
  bend: (points, radius, segments = 16) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, 8),
};

/** A flat leaf blade with a raised spine, lying along +z. */
export function leafShape(length = 1, width = 0.4, curl = 0.25) {
  const g = new THREE.PlaneGeometry(2, 1, 4, 10).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const side = p.getX(i);
    const t = p.getZ(i) + 0.5;
    const w = Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.04) ** 0.75) * width;
    p.setXYZ(i, side * w, Math.abs(side) * w * 0.35 + Math.sin(t * Math.PI * 0.6) * curl * length, t * length);
  }
  // Both faces, so the blade is lit from above and below.
  const back = g.clone();
  const index = back.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  g.computeVertexNormals();
  back.computeVertexNormals();
  return THREE.mergeGeometries([g, back]);
}
