// The race camera: sits low behind the kart, swings wide in a drift, stretches under boost, lurches
// forward in a crash as if it had not braked in time,
// and hands over to orbit shots for the menus and the finish.
import { damp, lerp, smoothstep, wrapAngle } from '../core/math.js';

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.x = this.y = this.z = 0;
    this.fov = 62;
    this.shake = 0;
    this.back = 7.4;
    this.lurch = 0;
  }

  snapBehind(kart) {
    this.yaw = kart.heading;
    this.floor = kart.y;
    this.follow(kart, 1, 0);
  }

  jolt(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  slam(force) {
    this.jolt(2 + force * 3);
    this.lurch = 1.6 + force * 1.9;
  }

  follow(kart, dt, time, lookBack = false) {
    const travel = Math.abs(kart.speed) > 6 && kart.spin <= 0 ? Math.atan2(kart.vx, kart.vz) : kart.heading;
    const aim = kart.heading + wrapAngle(travel - kart.heading) * 0.35;
    this.yaw += wrapAngle(aim - this.yaw) * (1 - Math.exp(-6.5 * dt));
    this.floor = damp(this.floor ?? kart.y, kart.y, kart.grounded ? 12 : 5, dt);
    const boosting = kart.boost > 0 || kart.bee > 0 || kart.nitroOn;
    this.back = damp(this.back, kart.nitroOn ? 9 : boosting ? 8.4 : 7.7, 4, dt);
    this.lurch = damp(this.lurch, 0, 5.5, dt);
    this.fov = damp(this.fov, kart.nitroOn ? 84 : boosting ? 76 : 60 + Math.min(6, Math.abs(kart.speed) * 0.17), 5, dt);
    this.shake = damp(this.shake, 0, 7, dt);
    const yaw = this.yaw + (lookBack ? Math.PI : 0);
    const wobble = this.shake * Math.sin(time * 70);
    const { camera } = this;
    const back = this.back - this.lurch;
    const sway = this.shake * Math.sin(time * 53 + 1) * 0.16;
    camera.position.set(kart.x - Math.sin(yaw) * back + Math.cos(yaw) * sway, this.floor + 3.9 - this.lurch * 0.22 + wobble * 0.22, kart.z - Math.cos(yaw) * back - Math.sin(yaw) * sway);
    camera.lookAt(kart.x + Math.sin(yaw) * 6, this.floor + 1.0, kart.z + Math.cos(yaw) * 6);
    camera.rotateZ(kart.slide * 0.03 + wobble * 0.012);
    this.applyFov();
  }

  /** Circle a subject at a fixed distance; `pan` slides it right of centre, clear of a menu. */
  orbit(x, y, z, angle, distance, height, fov = 46, pan = 0) {
    this.fov = fov;
    this.camera.position.set(x + Math.sin(angle) * distance, y + height, z + Math.cos(angle) * distance);
    this.camera.lookAt(x + Math.cos(angle) * -pan, y + 1.2, z + Math.sin(angle) * pan);
    this.applyFov();
  }

  /** The grid fly-in while the lights count down: past every nose, then round behind the driver. */
  sweepGrid(kart, middle, progress) {
    const ease = smoothstep(0.3, 1, progress);
    const at = (from, to) => lerp(from, to, ease);
    this.orbit(at(middle.x, kart.x), at(middle.y, kart.y), at(middle.z, kart.z), kart.heading + at(0.58, Math.PI), at(14, 7.7), at(6.6, 3.9), at(60, 60));
  }

  applyFov() {
    if (Math.abs(this.camera.fov - this.fov) < 0.01) return;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }
}
