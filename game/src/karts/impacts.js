// Meeting something solid. A square hit stops a kart dead: it recoils, stalls for a beat and has to
// pull away again. A shallow brush only scrapes. Two karts trading paint shove each other instead.
import { clamp, wrapAngle } from '../core/math.js';

export const CRASH = {
  into: 5, // closing speed, in metres a second, above which a touch is a hit
  glance: 0.24, // below this share of the kart's pace (about 14 degrees) it is only a scrape
  stun: 0.42, // seconds with the engine stalled
  grace: 0.75, // seconds after the stall in which nothing can stall it again
  recoil: 3.4,
};

/**
 * A kart has run into something fixed; (nx, nz) points from it back to the kart.
 * Returns 'crash' for a dead stop, 'brush' for a scrape, or null when it is already moving away.
 */
export function strike(kart, nx, nz, debris) {
  const into = -(kart.vx * nx + kart.vz * nz);
  if (into <= 0) return null;
  const square = into >= CRASH.into && into >= Math.hypot(kart.vx, kart.vz) * CRASH.glance;
  if (square && kart.grace <= 0 && kart.bee <= 0 && kart.spin <= 0) {
    if (kart.shield <= 0) return crash(kart, nx, nz, into, debris);
    // The acorn cap takes the blow: it shatters, and the kart keeps rolling.
    kart.shield = 0;
    kart.grace = 0.6;
    kart.events.push('shield-break');
  }
  kart.vx += nx * into * 1.15;
  kart.vz += nz * into * 1.15;
  return 'brush';
}

function crash(kart, nx, nz, into, debris) {
  const recoil = CRASH.recoil + into * 0.07;
  kart.vx = nx * recoil;
  kart.vz = nz * recoil;
  kart.speed = 0;
  kart.vy = 2.6;
  kart.grounded = false;
  kart.boost = 0;
  kart.nitroOn = false;
  kart.endDrift(false);
  kart.stun = CRASH.stun;
  kart.grace = CRASH.stun + CRASH.grace;
  kart.crumple = clamp(into / 26, 0.45, 1);
  kart.contact = { x: kart.x - nx * 1.3, y: kart.y + 0.8, z: kart.z - nz * 1.3, nx, nz, debris, force: kart.crumple };
  kart.events.push('crash');
  return 'crash';
}

/** Swing the nose toward (tx, tz), leaning a little off the surface, so the kart slides past it. */
export function slidePast(kart, tx, tz, nx, nz, dt) {
  const along = Math.atan2(tx + nx * 0.14, tz + nz * 0.14);
  kart.heading = wrapAngle(kart.heading + wrapAngle(along - kart.heading) * Math.min(1, dt * 9));
}

/** A pot, crystal or doughnut standing in the road. Measured from the nose, where the kart meets it. */
export function resolveObstacle(kart, obstacle, halfWidth, dt) {
  const fx = Math.sin(kart.heading);
  const fz = Math.cos(kart.heading);
  const dx = kart.x + fx * 0.55 - obstacle.x;
  const dz = kart.z + fz * 0.55 - obstacle.z;
  const d = Math.hypot(dx, dz) || 1e-4;
  const reach = obstacle.radius + 1.15;
  if (d >= reach || kart.y > obstacle.y + obstacle.height) return null;
  const nx = dx / d;
  const nz = dz / d;
  kart.x += nx * (reach - d);
  kart.z += nz * (reach - d);
  const result = strike(kart, nx, nz, obstacle.debris);
  if (result === 'crash') Object.assign(obstacle, { struck: 0, force: kart.crumple, pushX: -nx, pushZ: -nz });
  if (result === 'brush') {
    // Go round whichever side the nose already favours, unless the edge of the road is there.
    let way = fx * -nz + fz * nx >= 0 ? 1 : -1;
    const right = -nz * way * kart.sense.tz * -1 + nx * way * kart.sense.tx;
    if (Math.abs(obstacle.lateral) > halfWidth - 3.2 && right * obstacle.lateral > 0) way = -way;
    slidePast(kart, -nz * way, nx * way, nx, nz, dt);
  }
  return result;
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
