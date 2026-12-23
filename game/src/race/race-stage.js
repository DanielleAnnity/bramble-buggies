// Puts a RaceWorld on screen: owns the scene, the kart models, items, effects and scenery.
import * as THREE from '../../vendor/three.min.js';
import { buildTrackMesh } from '../track/track-mesh.js';
import { plantScenery } from '../scenery/plant-scenery.js';
import { Sky } from '../scenery/sky.js';
import { KartModel } from '../karts/kart-model.js';
import { RoadObstacles } from '../scenery/road-obstacles.js';
import { ItemModels } from '../items/item-models.js';
import { Particles } from '../fx/particles.js';
import { DRIFT_TIERS, NITRO, driftTier } from '../karts/kart-physics.js';

const DUST = { garden: '#7fbf4a', glowcap: '#62d8c4', picnic: '#ffe9cf' };

export class RaceStage {
  constructor(world) {
    this.world = world;
    this.scene = new THREE.Scene();
    this.sky = new Sky(world.course.theme);
    this.track = buildTrackMesh(world.path);
    this.scenery = plantScenery(world.path);
    this.obstacles = new RoadObstacles(world.path);
    this.scene.add(this.sky.group, this.track.group, this.scenery.group, this.obstacles.group);
    this.actors = new THREE.Group();
    this.scene.add(this.actors);
    this.cast(world);
  }

  /** Put a fresh field on the same course without replanting the garden. */
  cast(world) {
    this.world = world;
    this.actors.clear();
    this.karts = world.karts.map((kart) => new KartModel(kart.racer));
    this.items = new ItemModels(world.items, world.karts);
    this.particles = new Particles();
    this.actors.add(...this.karts.map((k) => k.root), this.items.group, this.particles.group);
    this.spray = 0;
    this.petals = 0;
  }

  update(dt, camera, viewHeight) {
    const { world } = this;
    const time = world.time;
    world.karts.forEach((kart, i) => this.karts[i].pose(kart, time, dt));
    this.items.sync(world.items, world.karts, time, camera);
    this.obstacles.sync(world.obstacles);
    this.track.animate(time);
    this.scenery.animate(time);
    this.emitTrails(dt);
    this.particles.setViewport(viewHeight, camera.fov);
    this.particles.step(dt);
    this.sky.follow(world.focus.x, world.focus.y, world.focus.z, camera, time);
  }

  emitTrails(dt) {
    const { world, particles } = this;
    this.spray += dt;
    if (this.spray > 1 / 60) {
      this.spray = 0;
      for (const kart of world.karts) {
        const tier = driftTier(kart.driftCharge);
        particles.trail(kart, kart.driftSide && tier >= 0 ? DRIFT_TIERS[tier].color : null, DUST[world.course.scenery]);
        if (kart.nitroOn) particles.nitroJet(kart, NITRO.color);
      }
    }
    for (const burst of world.bursts.splice(0)) particles.burst(burst.x, burst.y, burst.z, ['#b04dff', '#8dff6a', '#ffffff'], 26, 9);
    if (world.karts.some((k) => k.finished)) {
      this.petals += dt;
      if (this.petals > 0.12) {
        this.petals = 0;
        const line = world.path.main.pointAt(4);
        particles.throwPetals(line.x, line.y, line.z, 12, 9);
        if (world.focus.finished) particles.throwPetals(world.focus.x, world.focus.y, world.focus.z, 8, 7);
      }
    }
  }

  /** Splashes for the moments a kart reports. */
  react(kart, event) {
    const { particles } = this;
    if (event === 'spin') particles.burst(kart.x, kart.y + 1, kart.z, kart.hitBy === 'honey' ? ['#ffb01f', '#ffe08a'] : ['#ffe14a', '#ffffff', kart.racer.color], 30, 8, 0.3);
    if (event === 'crash') particles.impact(kart.contact, kart.racer.color);
    if (event === 'pad') particles.burst(kart.x, kart.y + 0.3, kart.z, ['#ffd23e', '#ffffff', '#ff7a1a'], 12, 6, 0.2);
    if (event === 'nitro') particles.burst(kart.x - Math.sin(kart.heading) * 2, kart.y + 0.8, kart.z - Math.cos(kart.heading) * 2, [NITRO.color, '#ffffff'], 16, 7, 0.22);
    if (event === 'pod') particles.burst(kart.x, kart.y + 1.4, kart.z, ['#8fe6ff', '#ffffff', '#ffd23e'], 20, 6);
    if (event === 'shield-break') particles.burst(kart.x, kart.y + 1.2, kart.z, ['#c98a3a', '#ffe9a8'], 24, 8);
    if (event === 'land') particles.burst(kart.x, kart.y + 0.2, kart.z, ['#fff6e8', '#d8c8a8'], 12, 5, 0.3);
    if (event === 'bump') particles.burst(kart.x, kart.y + 0.8, kart.z, ['#ffffff', '#ffe14a'], 6, 4, 0.12);
  }
}
