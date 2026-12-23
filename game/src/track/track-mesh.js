// Turns a TrackPath into what you see underfoot: road, striped kerbs, verges, shortcuts,
// launch ramps, boost strips, the start line and the surrounding ground.
import * as THREE from '../../vendor/three.min.js';
import { VERGE, PAD_LENGTH, PAD_HALF_WIDTH } from './track-path.js';
import { roadTexture, groundTexture, dirtTexture, checkerTexture, chevronTexture } from './road-textures.js';
import { PartBuilder, shapes } from '../core/part-builder.js';
import { lerp, smoothstep, valueNoise } from '../core/math.js';

const GROUND_TILE = { garden: 14, glowcap: 14, picnic: 12 };

/** Sweep a cross-section (list of [lateral, lift]) along a ribbon. */
function sweepRibbon(ribbon, section, { uvAlong = 16, worldUv = 0, color = null, from = 0, to = 0 } = {}) {
  const rings = ribbon.closed ? ribbon.samples.length + 1 : ribbon.samples.length;
  const first = from;
  const last = to || rings;
  const columns = section.length;
  const positions = [];
  const uvs = [];
  const colors = [];
  const index = [];
  const paint = new THREE.Color();
  for (let i = first; i < last; i += 1) {
    const s = ribbon.samples[ribbon.index(i)];
    for (let c = 0; c < columns; c += 1) {
      const [lateral, lift] = section[c];
      const x = s.x + s.rx * lateral;
      const z = s.z + s.rz * lateral;
      positions.push(x, s.y + lateral * s.bank + lift, z);
      if (worldUv) uvs.push(x / worldUv, z / worldUv);
      else uvs.push(c / (columns - 1), (i * ribbon.step) / uvAlong);
      if (color) paint.set(color(i)).toArray(colors, colors.length);
    }
    if (i > first) {
      for (let c = 0; c < columns - 1; c += 1) {
        const a = (i - first) * columns + c;
        const b = a - columns;
        index.push(b, b + 1, a, a, b + 1, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function evenSection(half, columns, lift = 0) {
  return Array.from({ length: columns }, (_, i) => [lerp(-half, half, i / (columns - 1)), lift]);
}

/** Height of the open ground away from the road: rolling hills that settle flat beside the track. */
export function groundHeight(path, x, z) {
  const hills = (valueNoise(x / 70 + 9, z / 70 + 4) - 0.35) * 22 + valueNoise(x / 22, z / 22) * 3;
  let pull = 0;
  let sum = 0;
  let weight = 0;
  for (const ribbon of [path.main, ...path.shortcuts]) {
    const p = ribbon.project(x, z);
    const reach = ribbon === path.main ? path.halfWidth + VERGE : ribbon.halfWidth + 1.5;
    const off = Math.max(0, p.distance - reach);
    const near = 1 - smoothstep(0, 34, off);
    const inside = p.distance < reach - 0.6 ? 0.7 : 0.03;
    const w = near ** 6 + 1e-6;
    sum += (p.y - inside) * w;
    weight += w;
    pull = Math.max(pull, near);
  }
  return lerp(hills, sum / weight, pull);
}

function buildGround(path, material, tile) {
  const size = 620;
  const cells = 230;
  const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const box = new THREE.Box3().setFromPoints(path.main.samples.map((s) => new THREE.Vector3(s.x, 0, s.z)));
  const center = box.getCenter(new THREE.Vector3());
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i) + center.x;
    const z = p.getZ(i) + center.z;
    p.setXYZ(i, x, groundHeight(path, x, z), z);
    uv.setXY(i, x / tile, z / tile);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

function buildKerbs(path, [first, second], night) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  if (night) {
    material.emissive.set('#ffffff');
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 0.42;');
    };
  }
  const h = path.halfWidth;
  for (const side of [-1, 1]) {
    const section = [[h - 0.55, 0.05], [h - 0.35, 0.2], [h + 0.35, 0.24], [h + 0.6, 0]].map(([x, y]) => [x * side, y]);
    if (side < 0) section.reverse();
    // Unshared rings keep each stripe a crisp block of colour.
    const g = sweepRibbon(path.main, section, { color: (i) => (Math.floor(i / 2) % 2 ? first : second) }).toNonIndexed();
    const colors = g.attributes.color;
    const perRing = (section.length - 1) * 6;
    for (let i = 0; i < colors.count; i += 1) {
      const ring = Math.floor(i / perRing);
      new THREE.Color(Math.floor(ring / 2) % 2 ? first : second).toArray(colors.array, i * 3);
    }
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function buildRamp(path, ramp, theme) {
  const rows = 12;
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= rows; i += 1) {
    const d = (i / rows) * ramp.length;
    const lift = (d / ramp.length) ** 1.35 * ramp.height + 0.05;
    for (const side of [-1, 1]) {
      const p = path.main.pointAt(ramp.start + d, side * ramp.halfWidth);
      positions.push(p.x, p.y + lift, p.z, p.x, p.y, p.z);
      uvs.push(side < 0 ? 0 : 1, d / 4.5, side < 0 ? 0 : 1, d / 4.5);
    }
    if (i > 0) {
      const a = i * 4;
      const b = a - 4;
      index.push(b, b + 2, a, a, b + 2, a + 2, b + 1, a + 1, b, a + 1, a, b, b + 2, a + 2, b + 3, a + 2, a + 3, b + 3);
    }
  }
  const e = rows * 4;
  index.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const map = chevronTexture('#fff8e0', theme.night ? '#8a3cff' : '#2f9e6b');
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: theme.night ? 0.55 : 0.12 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A strip laid flat on the road, following its bend. */
function buildRoadStrip(path, start, length, lateral, halfWidth, material, lift = 0.07, tile = 0) {
  const rows = Math.max(2, Math.ceil(length));
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= rows; i += 1) {
    for (let c = 0; c <= 4; c += 1) {
      const p = path.main.pointAt((start + (i / rows) * length + path.length) % path.length, lateral + lerp(-halfWidth, halfWidth, c / 4));
      positions.push(p.x, p.y + lift, p.z);
      uvs.push(c / 4, tile ? ((i / rows) * length) / tile : i / rows);
      if (i > 0 && c > 0) {
        const a = i * 5 + c;
        index.push(a - 6, a - 5, a - 1, a - 1, a - 5, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** A glowing fin either side of each boost pad, so a short pad still shows from a long way back. */
function buildPadRails(path, pads, night) {
  const fin = new PartBuilder();
  const glow = night ? '#ff5fb8' : '#ffb21a';
  fin.add(shapes.box(0.26, 0.2, PAD_LENGTH + 0.5, 0.08), '#2a1a3a', { at: [0, 0.1, 0] });
  for (const [z, h] of [[-1.1, 0.42], [0, 0.62], [1.1, 0.86]]) fin.add(shapes.box(0.2, h, 0.62, 0.08), glow, { at: [0, 0.16 + h / 2, z], turn: [0.35, 0, 0], finish: 'glow' });
  const places = pads.flatMap((pad) => [-1, 1].map((side) => {
    const p = path.main.pointAt(pad.at * path.length + PAD_LENGTH / 2, pad.side + side * (PAD_HALF_WIDTH + 0.2));
    return { x: p.x, y: p.y, z: p.z, turn: Math.atan2(p.tx, p.tz) };
  }));
  return fin.toInstances(places, { shadows: false });
}

/** Everything the karts drive on. `animate` scrolls the boost strips. */
export function buildTrackMesh(path) {
  const { course } = path;
  const { theme, scenery } = course;
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const turf = new THREE.MeshStandardMaterial({ map: groundTexture(scenery, theme.ground), roughness: 0.95 });
  const tile = GROUND_TILE[scenery];
  group.add(buildGround(path, turf, tile));
  add(sweepRibbon(path.main, evenSection(path.halfWidth + VERGE, 14, -0.06), { worldUv: tile }), turf);

  const road = new THREE.MeshStandardMaterial({ map: roadTexture(theme.road), roughness: 0.78 });
  add(sweepRibbon(path.main, evenSection(path.halfWidth, 9, 0.02)), road);
  group.add(buildKerbs(path, theme.kerb, theme.night));

  const dirt = new THREE.MeshStandardMaterial({ map: dirtTexture(theme.night), roughness: 1 });
  for (const cut of path.shortcuts) {
    const clear = cut.samples.map((s) => s.clear > 0.7);
    const from = clear.indexOf(true);
    const to = clear.lastIndexOf(true) + 1;
    add(sweepRibbon(cut, evenSection(cut.halfWidth + 1.6, 6, -0.05), { worldUv: tile, from, to }), turf);
    add(sweepRibbon(cut, evenSection(cut.halfWidth, 5, 0.04), { uvAlong: 7, from, to }), dirt);
  }

  for (const ramp of path.ramps) group.add(buildRamp(path, ramp, theme));

  const chevrons = chevronTexture('#fff7b0', theme.night ? '#ff3d9a' : '#ff7a1a');
  const padMaterial = new THREE.MeshStandardMaterial({ map: chevrons, emissive: '#ffffff', emissiveMap: chevrons, emissiveIntensity: 0.75, roughness: 0.4 });
  for (const pad of course.boostPads) group.add(buildRoadStrip(path, pad.at * path.length, PAD_LENGTH, pad.side, PAD_HALF_WIDTH, padMaterial, 0.09, 1.6));
  group.add(buildPadRails(path, course.boostPads, theme.night));

  const checker = checkerTexture(16, 4);
  group.add(buildRoadStrip(path, -2, 4, 0, path.halfWidth - 0.6, new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 }), 0.07));

  const slotPaint = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.7 });
  for (let slot = 0; slot < 8; slot += 1) {
    const place = gridSlot(path, slot);
    group.add(buildRoadStrip(path, place.along + 1.9, 0.35, place.lateral, 1.5, slotPaint, 0.075));
  }
  return { group, animate: (time) => { chevrons.offset.y = -time * 1.6; } };
}

/** Where each kart waits: two columns, staggered back from the line. */
export function gridSlot(path, slot) {
  const back = 6.5 + slot * 3.4;
  return { along: path.length - back, lateral: slot % 2 ? 3.1 : -3.1, back };
}
