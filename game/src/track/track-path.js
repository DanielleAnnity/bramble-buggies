// A course's centre line as evenly spaced samples, and the questions the race asks of it:
// where am I along the lap, how far from the middle, how high is the ground here.
import { clamp, lerp, smoothstep, wrapDelta } from '../core/math.js';

const SPACING = 2;
export const VERGE = 6.5;
/** Boost pads are short: a quick kick, not a runway. */
export const PAD_LENGTH = 3.2;
export const PAD_HALF_WIDTH = 2.2;
const SHORTCUT_HALF_WIDTH = 3.6;

function catmullRom(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** Resample a control polygon into points SPACING apart. */
function samplePolyline(points, closed) {
  const dense = [];
  const count = points.length;
  const at = (i) => (closed ? points[(i + count) % count] : points[clamp(i, 0, count - 1)]);
  const spans = closed ? count : count - 1;
  for (let i = 0; i < spans; i += 1) {
    for (let k = 0; k < 40; k += 1) {
      const t = k / 40;
      dense.push([0, 1, 2].map((axis) => catmullRom(at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis], t)));
    }
  }
  dense.push(closed ? dense[0].slice() : points[count - 1].slice());
  const lengths = [0];
  for (let i = 1; i < dense.length; i += 1) {
    lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  const n = Math.round(total / SPACING);
  const out = [];
  let cursor = 0;
  for (let i = 0; i < (closed ? n : n + 1); i += 1) {
    const want = (i / n) * total;
    while (cursor < lengths.length - 2 && lengths[cursor + 1] < want) cursor += 1;
    const t = (want - lengths[cursor]) / Math.max(1e-6, lengths[cursor + 1] - lengths[cursor]);
    out.push({ x: lerp(dense[cursor][0], dense[cursor + 1][0], t), z: lerp(dense[cursor][1], dense[cursor + 1][1], t), y: lerp(dense[cursor][2], dense[cursor + 1][2], t) });
  }
  return { samples: out, length: total, step: total / n };
}

/** One ribbon of ground: the lap itself, or a shortcut that leaves and rejoins it. */
class Ribbon {
  constructor(points, halfWidth, closed) {
    const { samples, length, step } = samplePolyline(points, closed);
    this.samples = samples;
    this.length = length;
    this.step = step;
    this.halfWidth = halfWidth;
    this.closed = closed;
    this.measureFrames();
  }

  index(i) {
    const n = this.samples.length;
    return this.closed ? ((i % n) + n) % n : clamp(i, 0, n - 1);
  }

  measureFrames() {
    const s = this.samples;
    for (let i = 0; i < s.length; i += 1) {
      const a = s[this.index(i - 1)];
      const b = s[this.index(i + 1)];
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      s[i].tx = (b.x - a.x) / d;
      s[i].tz = (b.z - a.z) / d;
      s[i].rx = -s[i].tz;
      s[i].rz = s[i].tx;
      s[i].slope = (b.y - a.y) / d;
    }
    for (let i = 0; i < s.length; i += 1) {
      const a = s[this.index(i - 2)];
      const b = s[this.index(i + 2)];
      // Positive curvature bends to the driver's right.
      s[i].curve = (b.tx - a.tx) * s[i].rx + (b.tz - a.tz) * s[i].rz;
      s[i].curve /= 4 * this.step;
      s[i].bank = 0;
    }
  }

  /** Nearest place on the ribbon to (x, z). `hint` narrows the search to a neighbourhood. */
  project(x, z, hint = -1) {
    const s = this.samples;
    let best = 0;
    let bestD = Infinity;
    const scan = (i) => {
      const d = (s[i].x - x) ** 2 + (s[i].z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    };
    if (hint < 0) for (let i = 0; i < s.length; i += 1) scan(i);
    else for (let k = -10; k <= 10; k += 1) scan(this.index(hint + k));
    const p = s[best];
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    const next = s[this.index(best + (along >= 0 ? 1 : -1))];
    const t = clamp(Math.abs(along) / this.step, 0, 1);
    const cx = lerp(p.x, next.x, t);
    const cz = lerp(p.z, next.z, t);
    const rx = lerp(p.rx, next.rx, t);
    const rz = lerp(p.rz, next.rz, t);
    const lateral = (x - cx) * rx + (z - cz) * rz;
    const y = lerp(p.y, next.y, t) + clamp(lateral, -this.halfWidth - VERGE, this.halfWidth + VERGE) * lerp(p.bank, next.bank, t);
    return { index: best, along: (best * this.step + along + this.length) % this.length, rawAlong: best * this.step + along, lateral, y, rx, rz, tx: p.tx, tz: p.tz, distance: Math.hypot(x - cx, z - cz) };
  }

  /** World position at a distance along the ribbon and an offset to the driver's right. */
  pointAt(along, lateral = 0) {
    const f = along / this.step;
    const i = Math.floor(f);
    const a = this.samples[this.index(i)];
    const b = this.samples[this.index(i + 1)];
    const t = f - i;
    const rx = lerp(a.rx, b.rx, t);
    const rz = lerp(a.rz, b.rz, t);
    return {
      x: lerp(a.x, b.x, t) + rx * lateral, z: lerp(a.z, b.z, t) + rz * lateral,
      y: lerp(a.y, b.y, t) + lateral * lerp(a.bank, b.bank, t),
      tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t), rx, rz, curve: lerp(a.curve, b.curve, t),
    };
  }
}

const OBSTACLE_DEBRIS = { garden: '#d9703a', glowcap: '#8dfcff', picnic: '#ff8cc0' };

export class TrackPath {
  constructor(course) {
    this.course = course;
    this.main = new Ribbon(course.points, course.halfWidth, true);
    this.length = this.main.length;
    this.halfWidth = course.halfWidth;
    this.bankCorners();
    this.ramps = course.ramps.map((r) => ({ start: r.at * this.length, length: r.length, height: r.height, halfWidth: 3.6 }));
    this.racingLine = this.solveRacingLine();
    this.shortcuts = course.shortcuts.map((s) => this.carveShortcut(s));
    this.obstacles = course.obstacles.map(({ at, side }) => this.standObstacle(at * this.length, side));
  }

  /** Something solid in the road: where it stands and how much room it takes. */
  standObstacle(along, lateral) {
    const p = this.main.pointAt(along, lateral);
    return { x: p.x, y: p.y, z: p.z, turn: Math.atan2(-p.tx, -p.tz), along, lateral, radius: 1.35, height: 1.9, debris: OBSTACLE_DEBRIS[this.course.scenery] };
  }

  bankCorners() {
    const s = this.main.samples;
    const raw = s.map((p) => clamp(-p.curve * 3.2, -0.13, 0.13));
    for (let i = 0; i < s.length; i += 1) {
      let sum = 0;
      for (let k = -8; k <= 8; k += 1) sum += raw[this.main.index(i + k)];
      s[i].bank = sum / 17;
    }
  }

  /** Relax a line inside the road until it is as straight as it can be: slow in, clip the apex, run wide. */
  solveRacingLine() {
    const s = this.main.samples;
    const n = s.length;
    const limit = this.halfWidth - 2.2;
    const offset = new Float32Array(n);
    for (let pass = 0; pass < 900; pass += 1) {
      for (let i = 0; i < n; i += 1) {
        const reach = pass < 500 ? 6 : 2;
        const a = this.main.index(i - reach);
        const b = this.main.index(i + reach);
        const mx = (s[a].x + s[a].rx * offset[a] + s[b].x + s[b].rx * offset[b]) / 2;
        const mz = (s[a].z + s[a].rz * offset[a] + s[b].z + s[b].rz * offset[b]) / 2;
        const want = (mx - s[i].x) * s[i].rx + (mz - s[i].z) * s[i].rz;
        offset[i] = clamp(lerp(offset[i], want, 0.6), -limit, limit);
      }
    }
    return offset.map((value) => value * 0.8);
  }

  carveShortcut({ from, to, via, shell }) {
    const start = from * this.length;
    const end = to * this.length;
    const a = this.main.pointAt(start);
    const b = this.main.pointAt(end);
    const ribbon = new Ribbon([[a.x, a.z, a.y], ...via, [b.x, b.z, b.y]], SHORTCUT_HALF_WIDTH, false);
    // Where the shortcut crosses the lap's own corridor it lies flush with it.
    for (const p of ribbon.samples) {
      const m = this.main.project(p.x, p.z);
      p.clear = Math.abs(m.lateral) - this.halfWidth;
      p.y = lerp(m.y + 0.04, p.y, smoothstep(VERGE - 1, VERGE + 9, p.clear));
    }
    ribbon.measureFrames();
    return Object.assign(ribbon, { start, end, shell });
  }

  /** Extra height of a launch ramp under a lap position. */
  rampHeight(along, lateral) {
    for (const ramp of this.ramps) {
      const d = wrapDelta(ramp.start, along, this.length);
      if (d >= 0 && d <= ramp.length && Math.abs(lateral) < ramp.halfWidth) return (d / ramp.length) ** 1.35 * ramp.height;
    }
    return 0;
  }

  /**
   * The ground under a kart: height, surface, lap position, and how far outside the
   * drivable corridor it has strayed (`overflow`, with the direction back).
   */
  sense(x, z, hint) {
    const m = this.main.project(x, z, hint.main);
    hint.main = m.index;
    const edge = Math.abs(m.lateral) - this.halfWidth;
    const here = { along: m.along, lateral: m.lateral, y: m.y + this.rampHeight(m.along, m.lateral), surface: edge < 0.4 ? 'road' : 'grass', overflow: 0, backX: 0, backZ: 0, tx: m.tx, tz: m.tz, shortcut: null, index: m.index };
    if (edge < 0.4) return here;
    for (const cut of this.shortcuts) {
      const c = cut.project(x, z);
      const over = Math.abs(c.lateral) - cut.halfWidth;
      if (over < 1.4 || (edge > VERGE && c.distance < cut.halfWidth + 6)) {
        const share = clamp(c.rawAlong / cut.length, 0, 1);
        here.along = (cut.start + share * (cut.end - cut.start) + this.length) % this.length;
        here.y = c.y;
        here.surface = over < 0.3 ? 'dirt' : 'grass';
        here.shortcut = cut;
        here.shortcutAlong = c.rawAlong;
        here.tx = c.tx;
        here.tz = c.tz;
        if (over > 0.6 && edge > VERGE) {
          here.overflow = over - 0.6;
          here.backX = -Math.sign(c.lateral) * c.rx;
          here.backZ = -Math.sign(c.lateral) * c.rz;
        }
        hint.main = this.main.index(Math.round(here.along / this.main.step));
        if (edge < VERGE) hint.main = m.index;
        return here;
      }
    }
    if (edge > VERGE) {
      here.overflow = edge - VERGE;
      here.backX = -Math.sign(m.lateral) * m.rx;
      here.backZ = -Math.sign(m.lateral) * m.rz;
    }
    return here;
  }
}
