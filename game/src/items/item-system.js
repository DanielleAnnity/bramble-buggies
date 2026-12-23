// Items in play: dew pods to drive through, honey on the road, thistle burrs on the hunt,
// gales and bumblebee tows. Holds their rules; item-models.js holds their looks.
import { wrapDelta, damp, seededRandom, clamp } from '../core/math.js';
import { drawItem } from './item-catalog.js';

const POD_SLEEP = 5;
const POD_LANES = [-5.2, -1.75, 1.75, 5.2];
const BURR_SPEED = 60;
const ROULETTE = 1.1;

export class ItemSystem {
  constructor(path, seed) {
    this.path = path;
    this.random = seededRandom(seed);
    this.pods = [];
    this.traps = [];
    this.burrs = [];
    this.gales = [];
    for (const at of path.course.itemRows) for (const lateral of POD_LANES) this.pods.push(this.placed(at * path.length, lateral, { sleep: 0 }));
    // One pod waits in the middle of each shortcut.
    for (const cut of path.shortcuts) {
      const p = cut.pointAt(cut.length * 0.55);
      this.pods.push({ x: p.x, y: p.y, z: p.z, along: (cut.start + (cut.end - cut.start) * 0.55) % path.length, lateral: 99, sleep: 0 });
    }
  }

  placed(along, lateral, extra) {
    const p = this.path.main.pointAt(along, lateral);
    return { x: p.x, y: p.y, z: p.z, along, lateral, ...extra };
  }

  step(dt, world) {
    for (const pod of this.pods) {
      pod.sleep = Math.max(0, pod.sleep - dt);
      if (pod.sleep > 0) continue;
      for (const kart of world.karts) {
        if ((kart.x - pod.x) ** 2 + (kart.z - pod.z) ** 2 > 4.4 || Math.abs(kart.y - pod.y) > 3) continue;
        pod.sleep = POD_SLEEP;
        kart.events.push('pod');
        if (!kart.item && !kart.finished) {
          kart.item = drawItem(this.random, kart.place, world.karts.length);
          kart.rouletteTime = ROULETTE;
        }
        break;
      }
    }
    for (const kart of world.karts) {
      if (kart.rouletteTime > 0) {
        kart.rouletteTime -= dt;
        if (kart.rouletteTime <= 0) kart.events.push('item-ready');
      }
    }
    this.stepTraps(dt, world);
    this.stepBurrs(dt, world);
    this.gales = this.gales.filter((gale) => (gale.life -= dt) > 0);
  }

  stepTraps(dt, world) {
    this.traps = this.traps.filter((trap) => {
      trap.age += dt;
      if (trap.age > 45) return false;
      for (const kart of world.karts) {
        if (trap.age < 0.7 && kart === trap.owner) continue;
        if ((kart.x - trap.x) ** 2 + (kart.z - trap.z) ** 2 < 4.2 && kart.y - trap.y < 1) {
          if (kart.hit('honey')) this.credit(trap.owner, kart, 'honey', world);
          return false;
        }
      }
      return true;
    });
  }

  stepBurrs(dt, world) {
    this.burrs = this.burrs.filter((burr) => {
      burr.life -= dt;
      burr.distance += BURR_SPEED * dt;
      const quarry = world.karts.filter((k) => k !== burr.owner && k.distance > burr.distance - 1.5 && !k.finished).sort((a, b) => a.distance - b.distance)[0];
      if (quarry && quarry.distance - burr.distance < 42) burr.lateral = damp(burr.lateral, clamp(quarry.lateral, -12, 12), 6, dt);
      const p = this.path.main.pointAt(((burr.distance % this.path.length) + this.path.length) % this.path.length, burr.lateral);
      Object.assign(burr, { x: p.x, y: p.y, z: p.z, heading: Math.atan2(p.tx, p.tz) });
      for (const kart of world.karts) {
        if (kart === burr.owner && burr.life > 5) continue;
        if ((kart.x - burr.x) ** 2 + (kart.z - burr.z) ** 2 < 5 && Math.abs(kart.y - burr.y) < 2.4) {
          if (kart.hit('burr')) this.credit(burr.owner, kart, 'burr', world);
          world.bursts.push({ kind: 'burr', x: burr.x, y: burr.y + 0.8, z: burr.z });
          return false;
        }
      }
      return burr.life > 0;
    });
  }

  credit(owner, victim, item, world) {
    world.feed.push({ owner, victim, item });
  }

  use(kart, world) {
    if (!kart.item || kart.rouletteTime > 0 || kart.spin > 0) return false;
    const item = kart.item;
    kart.item = null;
    kart.events.push(`use-${item}`);
    if (item === 'chilli') kart.giveBoost(1.7, '#ff5a1f');
    if (item === 'acorn') kart.shield = 14;
    if (item === 'honey') {
      const x = kart.x - Math.sin(kart.heading) * 3.4;
      const z = kart.z - Math.cos(kart.heading) * 3.4;
      this.traps.push({ x, y: kart.ground, z, along: (kart.along - 3.4 + this.path.length) % this.path.length, lateral: kart.lateral, owner: kart, age: 0, turn: this.random() * 6 });
    }
    if (item === 'burr') this.burrs.push({ owner: kart, distance: kart.distance + 3, lateral: clamp(kart.lateral, -8, 8), life: 6, x: kart.x, y: kart.y, z: kart.z, heading: 0 });
    if (item === 'dandelion') {
      this.gales.push({ owner: kart, life: 2.4 });
      for (const other of world.karts) {
        if (other === kart || other.distance <= kart.distance || other.finished) continue;
        if (other.shield > 0) other.shield = 0;
        else if (other.bee <= 0) {
          other.slowed = 2.4;
          other.boost = 0;
          other.events.push('gale');
        }
      }
    }
    if (item === 'bee') {
      kart.bee = 4.2;
      kart.boostColor = '#ffe14a';
    }
    return true;
  }

  /** Gap to the nearest burr hunting this kart from behind, for the warning light. */
  threatTo(kart) {
    let gap = Infinity;
    for (const burr of this.burrs) {
      const d = wrapDelta(burr.distance, kart.distance, 1e9);
      if (burr.owner !== kart && d > 0 && d < 60) gap = Math.min(gap, d);
    }
    return gap;
  }
}
