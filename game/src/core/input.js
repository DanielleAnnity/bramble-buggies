// Keyboard and mouse, folded into one set of driving controls.
// Mouse driving is optional: M toggles steering by pointer; left button uses the item, right drifts, middle burns nitro.

const DRIVE_KEYS = {
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyF: 'nitro', KeyE: 'item', Enter: 'item', KeyX: 'item', KeyC: 'look',
};

export class DriverInput {
  constructor(target) {
    this.held = new Set();
    this.itemPressed = false;
    this.mouseSteer = false;
    this.pointer = 0;
    this.mouse = { drift: false, nitro: false };
    this.onCommand = () => {};
    window.addEventListener('keydown', (event) => this.press(event));
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouse.drift = this.mouse.nitro = false;
      this.onCommand('blur');
    });
    target.addEventListener('pointermove', (event) => { this.pointer = (event.clientX / window.innerWidth) * 2 - 1; });
    target.addEventListener('pointerdown', (event) => {
      if (event.button === 0) this.itemPressed = true;
      if (event.button === 1) this.mouse.nitro = true;
      if (event.button === 2) this.mouse.drift = true;
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 1) this.mouse.nitro = false;
      if (event.button === 2) this.mouse.drift = false;
    });
    target.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  press(event) {
    const action = DRIVE_KEYS[event.code];
    if (action && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
    if (event.repeat) return;
    if (action === 'item') this.itemPressed = true;
    this.held.add(event.code);
    if (event.code === 'Escape' || event.code === 'KeyP') this.onCommand('pause');
    if (event.code === 'KeyN') this.onCommand('mute');
    if (event.code === 'KeyM') {
      this.mouseSteer = !this.mouseSteer;
      this.onCommand('mouse');
    }
  }

  is(action) {
    for (const code of this.held) if (DRIVE_KEYS[code] === action) return true;
    return false;
  }

  /** Read once per simulation step; an item press is delivered once. */
  readControls() {
    const useItem = this.itemPressed;
    this.itemPressed = false;
    let steer = (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0);
    if (this.mouseSteer && !steer) steer = Math.abs(this.pointer) < 0.05 ? 0 : Math.max(-1, Math.min(1, this.pointer * 2.2));
    return { gas: this.is('gas') || (this.mouseSteer && !this.is('brake')) ? 1 : 0, brake: this.is('brake') ? 1 : 0, steer, drift: this.is('drift') || this.mouse.drift, nitro: this.is('nitro') || this.mouse.nitro, useItem };
  }

  clearPresses() {
    this.itemPressed = false;
  }
}
