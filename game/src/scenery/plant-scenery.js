// Plants a course's surroundings: scatters props clear of the road, lines the corridor, builds the
// start arch, the crowd and the tunnel over the shortcut, and grows the wind-blown grass.
import * as THREE from '../../vendor/three.min.js';
import * as garden from './garden-props.js';
import * as picnic from './picnic-props.js';
import { groundHeight } from '../track/track-mesh.js';
import { VERGE } from '../track/track-path.js';
import { bannerTexture } from '../track/road-textures.js';
import { PartBuilder, shapes, leafShape } from '../core/part-builder.js';
import { seededRandom, lerp, TAU } from '../core/math.js';

/** What grows where: [prop, count, clearance, min scale, max scale, how far from the road it may stand]. */
function plantingPlan(scenery) {
  if (scenery === 'garden') {
    return [
      [garden.daisy(), 60, 1.5, 0.7, 1.7, 60], [garden.daisy('#ffd9ef', '#ff9a1f'), 34, 1.5, 0.7, 1.5, 60], [garden.tulip(), 42, 1.5, 0.8, 1.6, 55],
      [garden.tulip('#ffb21a', '#fff0b0'), 34, 1.5, 0.8, 1.6, 55], [garden.tulip('#a24dff', '#e6cbff'), 26, 1.5, 0.8, 1.5, 55], [garden.bluebell(), 40, 1.5, 0.8, 1.6, 55],
      [garden.toadstool(), 26, 3, 0.6, 1.9, 60], [garden.clover(), 110, 1, 0.8, 1.7, 40], [garden.fern(), 46, 2.5, 0.8, 1.7, 80], [garden.pebble(), 70, 1, 0.6, 2.4, 50],
      [garden.giantGrass(), 70, 1.5, 0.9, 2.2, 110], [garden.flowerPot(), 5, 12, 1, 1.6, 90], [garden.wateringCan(), 2, 14, 1.3, 1.7, 70],
    ];
  }
  if (scenery === 'glowcap') {
    return [
      [garden.toadstool('#6a3cff', '#7dffe6', true), 46, 3, 0.8, 3.2, 75], [garden.toadstool('#ff4fb8', '#ffe6fb', true), 34, 3, 0.7, 2.6, 65], [garden.toadstool('#19b8ff', '#e8ffff', true), 34, 3, 0.6, 2.6, 65],
      [garden.crystalCluster(), 34, 2, 0.8, 1.9, 50], [garden.crystalCluster('#ff8ae2'), 20, 2, 0.8, 1.7, 50], [garden.fern('#2a8f86'), 90, 2, 0.8, 1.8, 90],
      [garden.bluebell('#8f7bff'), 50, 1.5, 0.8, 1.7, 55], [garden.clover('#2fae95'), 100, 1, 0.8, 1.6, 40], [garden.giantGrass('#2b7f7a'), 80, 1.5, 1, 2.6, 120], [garden.pebble('#6b66a8'), 60, 1, 0.6, 2.6, 50],
    ];
  }
  return [
    [picnic.cupcake(), 13, 3.6, 0.9, 1.9, 55], [picnic.cupcake('#fff3da', '#ff8f4a'), 11, 3.6, 0.9, 1.9, 55], [picnic.cupcake('#8fe0c4', '#b067e8'), 11, 3.6, 0.9, 1.7, 55],
    [picnic.doughnut(), 12, 4.4, 0.8, 1.6, 50], [picnic.doughnut('#6b3a24'), 10, 4.4, 0.8, 1.6, 50], [picnic.strawberry(), 34, 3, 0.7, 1.6, 50],
    [picnic.teacup(), 6, 7.5, 1, 1.7, 70], [picnic.teacup('#fff4d6', '#ff6a5a'), 5, 7.5, 1, 1.6, 70], [picnic.melonSlice(), 9, 9, 0.8, 1.5, 70], [picnic.cheeseWedge(), 13, 5.5, 0.8, 1.5, 60],
    [picnic.juiceBottle(), 7, 5.5, 1, 1.7, 90], [picnic.basket(), 2, 20, 1.3, 1.7, 80], [garden.daisy(), 18, 1.5, 0.8, 1.4, 60],
  ];
}

/** Nearest gap between a spot and any drivable corridor. */
function clearanceAt(path, x, z) {
  let gap = path.main.project(x, z).distance - path.halfWidth - VERGE;
  for (const cut of path.shortcuts) gap = Math.min(gap, cut.project(x, z).distance - cut.halfWidth - 1.2);
  return gap;
}

function scatter(path, random, count, clearance, low, high, reach, taken) {
  const places = [];
  for (let tries = 0; places.length < count && tries < count * 30; tries += 1) {
    const s = path.main.pointAt(random() * path.length);
    const scale = lerp(low, high, random() ** 1.6);
    const side = random() < 0.5 ? -1 : 1;
    const off = path.halfWidth + VERGE + clearance * scale + 0.6 + random() ** 1.7 * reach;
    const x = s.x + s.rx * off * side;
    const z = s.z + s.rz * off * side;
    const size = clearance * scale;
    if (clearanceAt(path, x, z) < size + 0.3) continue;
    if (taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.size + size) ** 2 * 0.8)) continue;
    if (size > 1.4) taken.push({ x, z, size });
    // Flowers turn their faces to the road.
    const facing = Math.atan2(-s.rx * side, -s.rz * side) + (random() - 0.5) * 1.6;
    places.push({ x, y: groundHeight(path, x, z) - 0.15, z, scale, turn: facing });
  }
  return places;
}

/** Stones, lanterns or sugar cubes along both edges of the corridor, leaving gaps where shortcuts begin. */
function lineCorridor(path, scenery) {
  const places = [];
  const gap = scenery === 'glowcap' ? 2 : 1;
  path.main.samples.forEach((s, i) => {
    if (i % gap) return;
    for (const side of [-1, 1]) {
      const off = (path.halfWidth + VERGE + 0.9) * side;
      const x = s.x + s.rx * off;
      const z = s.z + s.rz * off;
      if (path.shortcuts.some((cut) => cut.project(x, z).distance < cut.halfWidth + 1.6)) continue;
      places.push({ x, y: s.y + s.bank * off - 0.15, z, turn: Math.atan2(s.tx, s.tz), scale: 0.86 + ((i * 7) % 5) * 0.07 });
    }
  });
  return garden.edgeMarker(scenery).toInstances(places);
}

function markCorners(path, scenery) {
  const places = [];
  let last = -99;
  path.main.samples.forEach((s, i) => {
    if (Math.abs(s.curve) < 0.034 || i - last < 7) return;
    last = i;
    const off = -Math.sign(s.curve) * (path.halfWidth + VERGE + 2.4);
    const x = s.x + s.rx * off;
    const z = s.z + s.rz * off;
    if (clearanceAt(path, x, z) < 1) return;
    // Arrows run with the bend; the board faces oncoming karts.
    const face = Math.atan2(s.x - x - s.tx * 9, s.z - z - s.tz * 9);
    places.push({ x, y: groundHeight(path, x, z) - 0.1, z, turn: face, flip: s.curve > 0 });
  });
  const group = new THREE.Group();
  // The chevrons read left-to-right for a right-hand bend, so left-hand boards are built mirrored.
  const right = places.filter((p) => p.flip);
  const left = places.filter((p) => !p.flip);
  if (right.length) group.add(garden.chevronBoard(scenery).toInstances(right));
  if (left.length) {
    const mirrored = garden.chevronBoard(scenery).toInstances(left);
    new Set(mirrored.children.map((mesh) => mesh.geometry)).forEach(mirrorAcrossX);
    group.add(mirrored);
  }
  return group;
}

/** Mirror a non-indexed shape left to right, keeping its faces outward. */
function mirrorAcrossX(geometry) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    p.setX(i, -p.getX(i));
    n.setX(i, -n.getX(i));
  }
  for (let i = 0; i < p.count; i += 3) {
    for (const attribute of Object.values(geometry.attributes)) {
      for (let c = 0; c < attribute.itemSize; c += 1) {
        const a = attribute.getComponent(i, c);
        attribute.setComponent(i, c, attribute.getComponent(i + 1, c));
        attribute.setComponent(i + 1, c, a);
      }
    }
  }
}

/** Two vine-wrapped posts and the banner karts race under. */
function buildStartArch(path, theme) {
  const group = new THREE.Group();
  const b = new PartBuilder();
  const reach = path.halfWidth + 2;
  for (const side of [-1, 1]) {
    b.add(shapes.tube(0.55, 0.75, 9.4, 14), '#8a5a34', { at: [side * reach, 4.7, 0] });
    for (let i = 0; i < 9; i += 1) b.add(leafShape(1.5, 0.5, 0.3), i % 2 ? '#4fb040' : '#6cc84a', { at: [side * reach, 0.8 + i, 0], turn: [-0.4, i * 1.9, 0], finish: 'satin' });
    b.add(shapes.ball(20, 14), theme.kerb[0], { at: [side * reach, 9.9, 0], scale: 1.05, finish: 'gloss' });
    for (let i = 0; i < 6; i += 1) b.add(shapes.ball(10, 8), '#fffdf5', { at: [side * reach + Math.sin((i / 6) * TAU) * 1.3, 8.6 + Math.cos((i / 6) * TAU) * 0.2, Math.cos((i / 6) * TAU) * 1.3], scale: [0.5, 0.18, 0.5], finish: 'satin' });
  }
  b.add(shapes.tube(0.3, 0.3, reach * 2, 10), '#8a5a34', { at: [0, 9.1, -0.25], turn: [0, 0, Math.PI / 2] });
  group.add(b.toGroup());
  const banner = new THREE.Mesh(new THREE.BoxGeometry(reach * 2 - 1.4, 3.1, 0.25), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: '#2a2136' })).concat([0, 1].map(() => {
    const map = bannerTexture('BRAMBLE BUGGIES', 'START  ·  FINISH', theme.night ? '#3a1f7a' : '#d8232f', '#fff6d8');
    return new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: theme.night ? 0.6 : 0.18 });
  })));
  banner.position.y = 7.6;
  banner.castShadow = true;
  group.add(banner);
  const p = path.main.pointAt(0);
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI;
  return group;
}

/** Tiers of cheering bugs either side of the grid; `bounce` makes them hop. */
function seatCrowd(path, random) {
  const kinds = [['#ff5a4e', '#ffe14a'], ['#3f8bff', '#ffffff'], ['#ffc21a', '#ff5fa8'], ['#5fce5a', '#ff8a2a'], ['#b06bff', '#8ff0ff']];
  const places = kinds.map(() => []);
  const steps = new PartBuilder();
  const seats = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 19; i += 1) {
        const along = -46 + i * 3.1 + random() * 0.8;
        if (Math.abs(along) < 3) continue;
        const p = path.main.pointAt((along + path.length) % path.length, side * (path.halfWidth + VERGE + 2.4 + row * 2.3));
        const seat = { x: p.x, y: p.y + 0.5 + row * 1.15, z: p.z, turn: Math.atan2(-p.rx * side, -p.rz * side), scale: 0.95 + random() * 0.35 };
        places[Math.floor(random() * kinds.length)].push(seat);
        seats.push([p, row]);
      }
    }
  }
  for (const [p, row] of seats) steps.add(shapes.box(3.4, 1.15 + row * 1.15, 3.4, 0.3, 1), row % 2 ? '#c98a4e' : '#dba465', { at: [p.x, p.y - 0.15 + row * 0.575, p.z], turn: [0, Math.atan2(p.tx, p.tz), 0] });
  const group = new THREE.Group();
  group.add(steps.toGroup());
  const crowds = kinds.map(([shell, flag], i) => {
    const crowd = garden.spectator(shell, flag).toInstances(places[i]);
    group.add(crowd);
    return crowd;
  });
  return { group, bounce: (time) => crowds.forEach((crowd, i) => { crowd.position.y = Math.abs(Math.sin(time * 5.2 + i * 1.3)) * 0.45; }) };
}

/** The hollow log, crystal arch or wafer roll that hides the shortcut. */
function roofShortcut(cut) {
  const palettes = { log: ['#8a5a34', '#6b4226', '#d8ab72'], crystal: ['#5a49c9', '#3f3399', '#7dffe6'], wafer: ['#e0a45a', '#c98440', '#fff0d0'] };
  const [bark, dark, rim] = palettes[cut.shell];
  const b = new PartBuilder();
  const from = Math.round(cut.samples.length * 0.36);
  const to = Math.round(cut.samples.length * 0.7);
  for (let i = from; i < to; i += 1) {
    const p = cut.samples[i];
    const turn = Math.atan2(p.tx, p.tz);
    const ends = i === from || i === to - 1;
    const arch = new THREE.CylinderGeometry(5.1, 5.1, cut.step * 1.12, 26, 1, true, -1.9, 3.8).rotateX(Math.PI / 2).rotateZ(Math.PI);
    b.add(arch, (v) => (Math.sin(Math.atan2(v.x, v.y) * 11 + i * 0.4) > 0.2 ? bark : dark), { at: [p.x, p.y + 0.7, p.z], turn: [0, turn, 0] });
    const inner = new THREE.CylinderGeometry(4.75, 4.75, cut.step * 1.12, 26, 1, true, -1.9, 3.8).rotateX(Math.PI / 2).rotateZ(Math.PI);
    const order = inner.index.array;
    for (let k = 0; k < order.length; k += 3) [order[k], order[k + 1]] = [order[k + 1], order[k]];
    inner.attributes.normal.array.forEach((value, k, all) => { all[k] = -value; });
    b.add(inner, dark, { at: [p.x, p.y + 0.7, p.z], turn: [0, turn, 0] });
    if (ends) b.add(new THREE.TorusGeometry(4.95, 0.42, 10, 32, 3.8).rotateZ(Math.PI / 2 - 1.9), rim, { at: [p.x, p.y + 0.7, p.z], turn: [0, turn, 0], finish: cut.shell === 'crystal' ? 'glow' : 'satin' });
  }
  return b.toGroup();
}

/** Thousands of short blades that sway, thickest beside the road. */
function growGrass(path, random, theme, count) {
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, 0.09, 0, 0, -0.06, 0.6, 0.04, 0.06, 0.6, 0.04, 0, 1.15, 0.16], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.2, 0, 1, 0.2, 0, 1, 0.2, 0, 1, 0.2, 0, 1, 0.2], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const sway = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sway = sway;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float sway;\nvarying float vTip;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vTip = position.y;
      vec3 root = instanceMatrix[3].xyz;
      float gust = sin(sway * 1.7 + root.x * 0.16 + root.z * 0.11) + 0.5 * sin(sway * 3.1 + root.x * 0.5);
      transformed.x += gust * 0.16 * position.y * position.y;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.62, 1.28, clamp(vTip, 0.0, 1.0));').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const mesh = new THREE.InstancedMesh(blade, material, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const color = new THREE.Color();
  const shades = theme.ground.map((c) => new THREE.Color(c));
  let n = 0;
  for (let tries = 0; n < count && tries < count * 3; tries += 1) {
    const along = random() * path.length;
    const side = random() < 0.5 ? -1 : 1;
    const off = path.halfWidth + 1.3 + random() ** 1.5 * 26;
    const p = path.main.pointAt(along, off * side);
    const beyond = off > path.halfWidth + VERGE;
    const nearCut = path.shortcuts.some((cut) => cut.project(p.x, p.z).distance < cut.halfWidth + 0.4);
    if (nearCut) continue;
    const y = beyond ? groundHeight(path, p.x, p.z) : p.y - 0.06;
    const tall = beyond ? 1.1 + random() * 1.7 : 0.45 + random() * 0.5;
    q.setFromEuler(e.set((random() - 0.5) * 0.5, random() * TAU, (random() - 0.5) * 0.5));
    mesh.setMatrixAt(n, m.compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(1.5, tall, 1.5)));
    mesh.setColorAt(n, color.copy(shades[0]).lerp(shades[random() < 0.7 ? 1 : 2], random()));
    n += 1;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, blow: (time) => { sway.value = time; } };
}

function fenceHorizon(path) {
  const places = [];
  const c = path.main.samples.reduce((sum, s) => ({ x: sum.x + s.x / path.main.samples.length, z: sum.z + s.z / path.main.samples.length }), { x: 0, z: 0 });
  for (let i = 0; i < 46; i += 1) {
    const a = (i / 46) * TAU;
    places.push({ x: c.x + Math.sin(a) * 236, y: -6, z: c.z + Math.cos(a) * 236, turn: a + Math.PI, scale: 1 });
  }
  return garden.picketFence().toInstances(places, { shadows: false, plot: 160 });
}

export function plantScenery(path) {
  const { course } = path;
  const random = seededRandom(course.seed);
  const group = new THREE.Group();
  const taken = [];
  const arch = path.main.pointAt(0);
  taken.push({ x: arch.x, z: arch.z, size: 34 });
  const plan = plantingPlan(course.scenery).sort((a, b) => b[2] - a[2]);
  for (const [prop, count, clearance, low, high, reach] of plan) {
    const places = scatter(path, random, count, clearance, low, high, reach, taken);
    if (places.length) group.add(prop.toInstances(places));
  }
  group.add(lineCorridor(path, course.scenery), markCorners(path, course.scenery), buildStartArch(path, course.theme));
  const crowd = seatCrowd(path, random);
  group.add(crowd.group);
  for (const cut of path.shortcuts) group.add(roofShortcut(cut));
  if (course.scenery !== 'glowcap') group.add(fenceHorizon(path));
  const grass = course.scenery === 'picnic' ? null : growGrass(path, random, course.theme, 26000);
  if (grass) group.add(grass.mesh);
  return {
    group,
    animate(time) {
      crowd.bounce(time);
      grass?.blow(time);
    },
  };
}
