// How a kart drives: grip, drift with a three-stage charge, boosts, jumps, slipstream and the
// single, fair spin of a hit. Pure simulation: no rendering, no input devices.
import { clamp, damp, lerp, wrapAngle, TAU } from '../core/math.js';

export const TUNING = {
  topSpeed: 35, launch: 22, brake: 46, reverse: 11, coast: 9, gravity: 34,
  turnRate: 1.95, grip: 9, driftGrip: 3.1,
  surface: { road: 1, dirt: 0.84, grass: 0.52 },
  boostSpeed: 1.38, spinTime: 0.95, shrugTime: 2.2,
};

/** Drift charge tiers: seconds of charge needed, boost earned, spark colour. */
export const DRIFT_TIERS = [
  { charge: 0.75, boost: 0.7, color: '#3fc6ff' },
  { charge: 1.6, boost: 1.25, color: '#ff9a1f' },
  { charge: 2.7, boost: 2.0, color: '#ff4fd8' },
];

export function driftTier(charge) {
  let tier = -1;
  DRIFT_TIERS.forEach((t, i) => {
    if (charge >= t.charge) tier = i;
  });
  return tier;
}

export class Kart {
  constructor(id, racer) {
    this.id = id;
    this.racer = racer;
    this.controls = { gas: 0, brake: 0, steer: 0, drift: false };
    this.handicap = 1;
    this.radius = 1.25;
  }

  placeOnGrid(path, slot) {
    const p = path.main.pointAt(slot.along, slot.lateral);
    Object.assign(this, {
      x: p.x, y: p.y, z: p.z, heading: Math.atan2(p.tx, p.tz), vx: 0, vz: 0, vy: 0, speed: 0,
      steer: 0, slide: 0, driftSide: 0, driftCharge: 0, spin: 0, spinAngle: 0, shrug: 0,
      boost: 0, boostColor: '#ffb02e', shield: 0, slowed: 0, bee: 0, draft: 0, airTime: 0, landed: 0, trick: false,
      grounded: true, ground: p.y, slope: 0, bank: 0, surface: 'road', distance: -slot.back, along: slot.along, lateral: slot.lateral,
      hint: { main: path.main.index(Math.round(slot.along / path.main.step)) }, item: null, itemCount: 0, rouletteTime: 0, bumped: 0, scraped: 0,
      finished: false, finishTime: 0, place: slot.index + 1, lapTimes: [], lapStart: 0, stuck: 0, events: [], usedShortcut: 0,
    });
    this.sense = path.sense(this.x, this.z, this.hint);
  }

  giveBoost(seconds, color = '#ffb02e') {
    this.boost = Math.max(this.boost, seconds);
    this.boostColor = color;
    this.events.push('boost');
  }

  /** A hit spins the kart exactly once, then shrugs off further hits for a moment. */
  hit(cause) {
    if (this.shield > 0) {
      this.shield = 0;
      this.shrug = 0.8;
      this.events.push('shield-break');
      return false;
    }
    if (this.shrug > 0 || this.spin > 0 || this.bee > 0) return false;
    this.spin = TUNING.spinTime;
    this.shrug = TUNING.spinTime + TUNING.shrugTime;
    this.boost = 0;
    this.endDrift(false);
    this.vx *= 0.35;
    this.vz *= 0.35;
    if (this.grounded) this.vy = 7;
    this.grounded = false;
    this.events.push('spin');
    this.hitBy = cause;
    return true;
  }

  startDrift() {
    this.driftSide = Math.sign(this.controls.steer);
    this.driftCharge = 0;
    this.vy = 4.2;
    this.grounded = false;
    this.events.push('hop');
  }

  endDrift(reward) {
    const tier = driftTier(this.driftCharge);
    if (reward && tier >= 0) this.giveBoost(DRIFT_TIERS[tier].boost, DRIFT_TIERS[tier].color);
    this.driftSide = 0;
    this.driftCharge = 0;
  }

  step(dt, path) {
    const c = this.controls;
    this.landed = 0;
    this.coolTimers(dt);
    const spinning = this.spin > 0;
    this.steer = damp(this.steer, spinning ? 0 : clamp(c.steer, -1, 1), 11, dt);

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let forward = this.vx * fx + this.vz * fz;
    let sideways = -this.vx * fz + this.vz * fx;

    // Drift: hold it through a corner to charge, let go to boost.
    const fast = forward > TUNING.topSpeed * 0.42;
    if (c.drift && !this.driftHeld && this.grounded && fast && !spinning && Math.abs(c.steer) > 0.25) this.startDrift();
    if (c.drift && !this.driftHeld && !this.grounded && this.airTime > 0.08 && !this.driftSide) this.trick = true;
    if (this.driftSide && (!c.drift || !fast)) this.endDrift(!c.drift);
    this.driftHeld = c.drift;
    if (this.driftSide && this.grounded) {
      const into = this.steer * this.driftSide;
      this.driftCharge += dt * (0.75 + 0.55 * Math.max(0, into));
    }
    this.slide = damp(this.slide, this.driftSide, 7, dt);

    // Engine.
    const boosting = this.boost > 0 || this.bee > 0;
    let top = TUNING.topSpeed * this.racer.speed * this.handicap;
    if (!boosting) top *= TUNING.surface[this.surface];
    if (boosting) top *= TUNING.boostSpeed;
    if (this.slowed > 0) top *= 0.62;
    if (this.bee > 0) top *= 1.12;
    if (this.grounded && !spinning) {
      if (c.brake && !boosting) forward -= (forward > 0 ? TUNING.brake : forward > -TUNING.reverse ? TUNING.launch * 0.6 : 0) * dt;
      else if (c.gas || boosting) {
        const push = boosting ? 62 : TUNING.launch * this.racer.launch * (1.15 - 0.75 * clamp(forward / top, 0, 1));
        if (forward < top) forward = Math.min(top, forward + push * dt);
      } else forward -= Math.sign(forward) * Math.min(Math.abs(forward), TUNING.coast * dt);
      if (forward > top) forward = damp(forward, top, this.surface === 'grass' ? 3.4 : 1.7, dt);
      sideways = damp(sideways, 0, (this.driftSide ? TUNING.driftGrip : TUNING.grip) * this.racer.grip, dt);
    }
    if (spinning) forward = damp(forward, 0, 1.4, dt);

    // Steering: a drift turns tighter or wider but never the other way.
    const bite = clamp(Math.abs(forward) / 9, 0, 1) * lerp(1, 0.74, clamp(forward / (TUNING.topSpeed * 1.4), 0, 1));
    let turn = this.steer * TUNING.turnRate * this.racer.grip * bite * Math.sign(forward || 1);
    if (this.driftSide) turn = this.driftSide * lerp(0.62, 2.05, (this.steer * this.driftSide + 1) / 2) * this.racer.grip * bite;
    if (!this.grounded) turn *= 0.55;
    if (!spinning) this.heading = wrapAngle(this.heading - turn * dt);

    const hx = lerp(fx, Math.sin(this.heading), this.driftSide ? 0.9 : 1);
    const hz = lerp(fz, Math.cos(this.heading), this.driftSide ? 0.9 : 1);
    this.vx = hx * forward - hz * sideways;
    this.vz = hz * forward + hx * sideways;
    this.speed = forward;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.touchGround(dt, path);
  }

  coolTimers(dt) {
    for (const timer of ['spin', 'shrug', 'boost', 'shield', 'slowed', 'bee', 'bumped', 'scraped']) this[timer] = Math.max(0, this[timer] - dt);
    this.spinAngle = this.spin > 0 ? (1 - this.spin / TUNING.spinTime) * TAU : 0;
  }

  touchGround(dt, path) {
    const before = this.sense.along;
    let s = path.sense(this.x, this.z, this.hint);
    if (s.overflow > 0) {
      // The hedge line: slide along it, losing a little pace.
      this.x += s.backX * s.overflow;
      this.z += s.backZ * s.overflow;
      const into = -(this.vx * s.backX + this.vz * s.backZ);
      if (into > 0) {
        this.vx += s.backX * into * 1.25;
        this.vz += s.backZ * into * 1.25;
        this.turnAlongHedge(s, dt);
        const keep = 1 - Math.min(0.3, into * 0.014);
        this.vx *= keep;
        this.vz *= keep;
        if (into > 5 && this.scraped <= 0) {
          this.scraped = 0.4;
          this.events.push('scrape');
        }
      }
      s = path.sense(this.x, this.z, this.hint);
    }
    this.sense = s;
    let moved = s.along - before;
    if (moved > path.length / 2) moved -= path.length;
    if (moved < -path.length / 2) moved += path.length;
    this.distance += moved;
    this.along = s.along;
    this.lateral = s.lateral;
    this.surface = s.surface;
    if (s.shortcut) this.usedShortcut += dt;

    const climb = (s.y - this.ground) / Math.max(dt, 1e-4);
    this.ground = s.y;
    this.vy -= TUNING.gravity * dt;
    this.y += this.vy * dt;
    if (this.y <= s.y + (this.grounded ? 0.22 : 0)) {
      if (!this.grounded) this.land();
      this.grounded = true;
      this.y = s.y;
      this.vy = clamp(climb, -14, 11);
      this.airTime = 0;
    } else {
      this.grounded = false;
      this.airTime += dt;
    }
    const alignment = Math.sin(this.heading) * s.tx + Math.cos(this.heading) * s.tz;
    const probe = path.main.samples[path.main.index(s.index)];
    this.slope = clamp(this.grounded && Math.abs(climb) < 30 && this.speed > 4 ? climb / Math.max(8, Math.abs(this.speed)) : probe.slope * alignment, -0.4, 0.4);
    this.bank = s.shortcut ? 0 : -Math.atan(probe.bank) * alignment;
  }

  /** Glance off: the nose swings to run with the hedge instead of burying itself in it. */
  turnAlongHedge(s, dt) {
    const way = Math.sin(this.heading) * s.tx + Math.cos(this.heading) * s.tz >= -0.2 ? 1 : -1;
    const along = Math.atan2(s.tx * way + s.backX * 0.12, s.tz * way + s.backZ * 0.12);
    this.heading = wrapAngle(this.heading + wrapAngle(along - this.heading) * Math.min(1, dt * 9));
  }

  land() {
    this.landed = Math.max(4, -this.vy);
    if (this.airTime > 0.45) this.events.push('land');
    if (this.trick && this.airTime > 0.3) {
      this.giveBoost(0.8, '#9dff5a');
      this.events.push('trick');
    }
    this.trick = false;
  }
}

/** Two karts trade paint: push apart, swap the speed they met with. */
export function resolveKartContact(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  const reach = a.radius + b.radius;
  if (d >= reach || d < 1e-4 || Math.abs(a.y - b.y) > 1.6) return false;
  const nx = dx / d;
  const nz = dz / d;
  const push = (reach - d) / 2;
  a.x -= nx * push;
  a.z -= nz * push;
  b.x += nx * push;
  b.z += nz * push;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing > 0) {
    const j = closing * 0.75;
    a.vx -= nx * j;
    a.vz -= nz * j;
    b.vx += nx * j;
    b.vz += nz * j;
  }
  if (a.bee > 0) b.hit('bee');
  if (b.bee > 0) a.hit('bee');
  if (closing > 3 && a.bumped <= 0 && b.bumped <= 0) {
    a.bumped = b.bumped = 0.35;
    a.events.push('bump');
    b.events.push('bump');
  }
  return true;
}
