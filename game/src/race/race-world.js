// One race from grid to flag: steps the karts, counts laps, ranks the field, calls the finish.
import { Kart } from '../karts/kart-physics.js';
import { resolveKartContact, resolveObstacle } from '../karts/impacts.js';
import { AiDriver, DIFFICULTY } from '../karts/ai-driver.js';
import { ItemSystem } from '../items/item-system.js';
import { TrackPath, PAD_LENGTH, PAD_HALF_WIDTH } from '../track/track-path.js';
import { gridSlot } from '../track/track-mesh.js';
import { wrapAngle, wrapDelta } from '../core/math.js';

const STEP = 1 / 90;
const COUNTDOWN = 3.6;

export class RaceWorld {
  /** `lineup` is racers in grid order; `playerId` is the racer steered by hand, or null for a demo. */
  constructor(course, lineup, playerId, difficulty = 'brisk', seed = 1, path = new TrackPath(course)) {
    this.course = course;
    this.path = path;
    this.laps = course.laps;
    this.items = new ItemSystem(path, seed * 97 + 5);
    this.obstacles = path.obstacles.map((o) => ({ ...o, struck: Infinity, force: 0, pushX: 0, pushZ: 0 }));
    this.karts = lineup.map((racer, i) => {
      const kart = new Kart(i, racer);
      kart.placeOnGrid(path, { ...gridSlot(path, i), index: i });
      return kart;
    });
    this.player = this.karts.find((k) => k.racer.id === playerId) ?? null;
    this.focus = this.player ?? this.karts[0];
    this.drivers = this.karts.map((kart, i) => new AiDriver(kart, path, DIFFICULTY[difficulty], seed * 31 + i * 7));
    this.time = 0;
    this.clock = -COUNTDOWN;
    this.phase = 'countdown';
    this.order = this.karts.slice();
    this.feed = [];
    this.bursts = [];
    this.launchHeld = 0;
    this.spare = 0;
    this.autopilot = !this.player;
  }

  get countdown() {
    return this.clock < 0 ? Math.ceil(-this.clock) : 0;
  }

  /** Advance by a frame, in fixed steps, so every machine races the same race. */
  advance(dt, readPlayer) {
    this.spare = Math.min(this.spare + dt, 0.12);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      this.step(STEP, readPlayer);
    }
  }

  step(dt, readPlayer) {
    this.time += dt;
    const wasWaiting = this.clock < 0;
    this.clock += dt;
    if (wasWaiting) this.holdGrid(dt, readPlayer);
    if (this.clock < 0) return;
    if (wasWaiting) this.dropFlag();

    for (const kart of this.karts) {
      const byHand = kart === this.player && !kart.finished && !this.autopilot;
      if (byHand) this.steerByHand(kart, readPlayer);
      else this.drivers[kart.id].drive(dt, this);
      kart.step(dt, this.path);
      for (const obstacle of this.obstacles) resolveObstacle(kart, obstacle, this.path.halfWidth, dt);
      this.rideBoostPads(kart);
      if (kart.bee > 0) this.towByBee(kart, dt);
    }
    for (let i = 0; i < this.karts.length; i += 1) for (let j = i + 1; j < this.karts.length; j += 1) resolveKartContact(this.karts[i], this.karts[j]);
    for (const obstacle of this.obstacles) obstacle.struck += dt;
    this.catchSlipstream(dt);
    this.items.step(dt, this);
    this.countLaps();
    this.rankField();
  }

  /** Throttle held in the last moments of the countdown earns a flying start; too early floods it. */
  holdGrid(dt, readPlayer) {
    if (!this.player || this.autopilot || !readPlayer) return;
    this.launchHeld = readPlayer().gas ? this.launchHeld + dt : 0;
  }

  dropFlag() {
    this.phase = 'racing';
    for (const kart of this.karts) {
      kart.events.push('go');
      if (kart === this.player && !this.autopilot) {
        if (this.launchHeld > 0.05 && this.launchHeld < 1.1) kart.giveBoost(1.1, '#9dff5a');
        else if (this.launchHeld > 2.2) kart.slowed = 0.9;
      } else if (this.drivers[kart.id].random() < 0.35) kart.giveBoost(0.6);
    }
  }

  steerByHand(kart, readPlayer) {
    const input = readPlayer();
    Object.assign(kart.controls, { gas: input.gas, brake: input.brake, steer: input.steer, drift: input.drift, nitro: input.nitro });
    kart.handicap = 1;
    if (input.useItem) this.items.use(kart, this);
  }

  /** Short pads: an instant kick, a brief boost and a sip of nitro, once for every pad crossed. */
  rideBoostPads(kart) {
    if (!kart.grounded || kart.sense.shortcut || kart.padHold > 0 || kart.stun > 0) return;
    for (const pad of this.course.boostPads) {
      const d = wrapDelta(pad.at * this.path.length, kart.along, this.path.length);
      if (d < -0.8 || d > PAD_LENGTH + 0.8 || Math.abs(kart.lateral - pad.side) > PAD_HALF_WIDTH + 0.8) continue;
      kart.padHold = 0.25;
      kart.kick(9);
      kart.giveBoost(0.55, '#ffd23e');
      kart.addNitro(0.07);
      kart.events.push('pad');
    }
  }

  /** The bumblebee knows the racing line: it pulls the nose round to it whatever the driver does. */
  towByBee(kart, dt) {
    const { main, length, racingLine } = this.path;
    const ahead = (kart.along + 14) % length;
    const p = main.pointAt(ahead, racingLine[main.index(Math.round(ahead / main.step))]);
    const turn = wrapAngle(Math.atan2(p.x - kart.x, p.z - kart.z) - kart.heading);
    kart.heading = wrapAngle(kart.heading + turn * Math.min(1, dt * 6));
  }

  /** Tuck in close behind a rival for a second and the still air slings you past. */
  catchSlipstream(dt) {
    for (const kart of this.karts) {
      const lead = this.karts.find((k) => k !== kart && k.distance - kart.distance > 2.5 && k.distance - kart.distance < 11 && Math.abs(k.lateral - kart.lateral) < 1.7);
      kart.draft = lead && kart.speed > 26 && kart.boost <= 0 ? kart.draft + dt : Math.max(0, kart.draft - dt * 2);
      if (kart.draft > 1.3) {
        kart.draft = 0;
        kart.giveBoost(0.75, '#d8f4ff');
        kart.addNitro(0.1);
        kart.events.push('slipstream');
      }
    }
  }

  lapOf(kart) {
    return Math.min(this.laps, Math.max(1, Math.floor(kart.distance / this.path.length) + 1));
  }

  countLaps() {
    for (const kart of this.karts) {
      const done = Math.floor(kart.distance / this.path.length);
      if (done <= kart.lapTimes.length || kart.finished) continue;
      kart.lapTimes.push(this.clock - kart.lapStart);
      kart.lapStart = this.clock;
      if (kart.lapTimes.length >= this.laps) this.crossFinish(kart);
      else kart.events.push(kart.lapTimes.length === this.laps - 1 ? 'final-lap' : 'lap');
    }
  }

  crossFinish(kart) {
    kart.finished = true;
    kart.finishTime = this.clock;
    kart.finishPlace = this.karts.filter((k) => k.finished).length;
    kart.place = kart.finishPlace;
    kart.item = null;
    kart.shield = 0;
    kart.events.push('finish');
    if (kart === this.focus) this.phase = 'finished';
  }

  rankField() {
    this.order.sort((a, b) => {
      if (a.finished || b.finished) return (a.finished ? a.finishPlace : 99) - (b.finished ? b.finishPlace : 99) || b.distance - a.distance;
      return b.distance - a.distance;
    });
    this.order.forEach((kart, i) => {
      kart.place = i + 1;
    });
  }

  /** Final classification; karts still out are timed by the pace they have shown. */
  results() {
    return this.order.map((kart) => {
      const total = this.laps * this.path.length;
      const time = kart.finished ? kart.finishTime : this.clock + Math.max(0, total - kart.distance) / 31;
      return { kart, racer: kart.racer, place: kart.place, time, best: Math.min(...kart.lapTimes, Infinity) };
    });
  }
}
