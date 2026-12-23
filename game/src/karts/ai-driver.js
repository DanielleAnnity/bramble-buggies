// The rival drivers. They read the racing line, drift the bends, dodge what is lying on the road
// and spend their items; each has its own nerve, preferred lane and taste for shortcuts.
import { clamp, wrapAngle, wrapDelta, seededRandom } from '../core/math.js';
import { driftTier } from './kart-physics.js';

export const DIFFICULTY = {
  breezy: { label: 'Breezy', pace: 0.9, shortcut: 0.1, nerve: 0.5 },
  brisk: { label: 'Brisk', pace: 0.965, shortcut: 0.35, nerve: 0.8 },
  bramble: { label: 'Bramble', pace: 1.015, shortcut: 0.7, nerve: 1 },
};

export class AiDriver {
  constructor(kart, path, level, seed) {
    this.kart = kart;
    this.path = path;
    this.level = level;
    this.random = seededRandom(seed);
    this.lane = (this.random() - 0.5) * 4.4;
    this.itemPatience = 1 + this.random() * 3;
    this.cut = null;
    this.decidedLap = -1;
    this.wobble = this.random() * 10;
  }

  /** Choose, once per lap, whether to dive for the shortcut. */
  considerShortcut(kart) {
    const lap = Math.floor(kart.distance / this.path.length);
    const cut = this.path.shortcuts[0];
    if (!cut) return;
    const ahead = wrapDelta(kart.along, cut.start, this.path.length);
    if (lap !== this.decidedLap && ahead > 0 && ahead < 30) {
      this.decidedLap = lap;
      this.cut = this.random() < this.level.shortcut ? cut : null;
    }
    if (this.cut && wrapDelta(cut.end, kart.along, this.path.length) > -14 && wrapDelta(cut.end, kart.along, this.path.length) < 60) this.cut = null;
  }

  aimPoint(kart, world) {
    const { path } = this;
    const look = 9 + Math.max(0, kart.speed) * 0.42;
    if (this.cut) {
      const cut = this.cut;
      const into = wrapDelta(cut.start, kart.along, path.length);
      if (into > -8) {
        const p = cut.project(kart.x, kart.z);
        return cut.pointAt(clamp(p.rawAlong + look * 0.75, 0, cut.length), 0);
      }
    }
    const at = (kart.along + look) % path.length;
    let lateral = path.racingLine[path.main.index(Math.round(at / path.main.step))] + this.lane * 0.62 + Math.sin(world.time * 0.6 + this.wobble) * 0.5;
    lateral = this.dodge(kart, world, lateral);
    const limit = path.halfWidth - 1.7;
    return path.main.pointAt(at, clamp(lateral, -limit, limit));
  }

  /** Swing wide of traps; swing toward dew pods when the slot is empty. */
  dodge(kart, world, lateral) {
    for (const trap of world.items.traps) {
      const gap = wrapDelta(kart.along, trap.along, this.path.length);
      if (gap > 0 && gap < 26 && Math.abs(trap.lateral - lateral) < 2.6) lateral += trap.lateral > 0 ? -3.4 : 3.4;
    }
    if (!kart.item) {
      let best = 99;
      for (const pod of world.items.pods) {
        const gap = wrapDelta(kart.along, pod.along, this.path.length);
        if (pod.sleep > 0 || gap < 2 || gap > 34) continue;
        if (Math.abs(pod.lateral - lateral) < Math.abs(best - lateral)) best = pod.lateral;
      }
      if (best !== 99) return best;
    }
    for (const other of world.karts) {
      if (other === kart) continue;
      const gap = wrapDelta(kart.along, other.along, this.path.length);
      if (gap > 0.5 && gap < 7 && Math.abs(other.lateral - kart.lateral) < 2.2 && kart.speed > other.speed - 2) lateral += other.lateral > kart.lateral ? -2.6 : 2.6;
    }
    return lateral;
  }

  drive(dt, world) {
    const { kart, path, level } = this;
    const c = kart.controls;
    this.considerShortcut(kart);
    const aim = this.aimPoint(kart, world);
    const want = Math.atan2(aim.x - kart.x, aim.z - kart.z);
    const error = -wrapAngle(want - kart.heading);
    c.gas = 1;
    c.brake = 0;
    c.steer = clamp(error * 2.6, -1, 1);

    // Drift the longer bends; hold until the charge pays or the bend opens.
    const bend = path.main.pointAt((kart.along + 12) % path.length).curve;
    const onCut = this.cut && kart.sense.shortcut;
    if (!kart.driftSide) c.drift = !onCut && Math.abs(bend) > 0.024 && Math.sign(error) === Math.sign(bend) && Math.abs(error) > 0.12 && kart.speed > 24 && kart.grounded && level.nerve > 0.6;
    else c.drift = (Math.abs(bend) > 0.012 || driftTier(kart.driftCharge) < 0) && error * kart.driftSide > -0.32;
    // Never slide off the paving: let go as the edge comes up.
    if (Math.abs(kart.lateral) > path.halfWidth - 1.6 && !onCut) c.drift = false;
    if (Math.abs(error) > 1.1 && kart.speed > 16) c.brake = 1;

    // Keep the pack honest: leaders ease off a touch, stragglers dig in.
    const gap = world.focus ? kart.distance - world.focus.distance : 0;
    kart.handicap = level.pace * (1 - clamp(gap / 900, -0.07, 0.055));
    this.unstick(kart, dt);
    this.spendItem(kart, dt, world);
  }

  unstick(kart, dt) {
    kart.stuck = kart.speed < 3 && kart.spin <= 0 ? kart.stuck + dt : 0;
    if (kart.stuck < 2.2) return;
    const p = this.path.main.pointAt(kart.along, 0);
    Object.assign(kart, { x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz), stuck: 0 });
    this.cut = null;
  }

  spendItem(kart, dt, world) {
    if (!kart.item || kart.rouletteTime > 0 || kart.spin > 0) return;
    this.itemPatience -= dt;
    if (this.itemPatience > 0) return;
    const straight = Math.abs(kart.sense.shortcut ? 0 : this.path.main.pointAt((kart.along + 20) % this.path.length).curve) < 0.016;
    const chaser = world.karts.some((k) => k !== kart && wrapDelta(k.distance, kart.distance, 1e9) > 2 && kart.distance - k.distance < 16);
    const quarry = world.karts.some((k) => k !== kart && k.distance > kart.distance + 5 && k.distance < kart.distance + 75);
    const ready = { chilli: straight, honey: chaser, burr: quarry, acorn: true, dandelion: kart.place > 2, bee: true }[kart.item];
    if (ready || this.itemPatience < -7) {
      world.items.use(kart, world);
      this.itemPatience = 1.2 + this.random() * 3.5;
    }
  }
}
