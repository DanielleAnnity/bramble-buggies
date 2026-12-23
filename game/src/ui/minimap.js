// The course drawn small: used live in the race and as a preview on the course cards.

export class Minimap {
  constructor(canvas, path, { padding = 14 } = {}) {
    this.canvas = canvas;
    this.path = path;
    const xs = path.main.samples.map((s) => s.x);
    const zs = path.main.samples.map((s) => s.z);
    const box = { x: Math.min(...xs), z: Math.min(...zs), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...zs) - Math.min(...zs) };
    this.scale = Math.min((canvas.width - padding * 2) / box.w, (canvas.height - padding * 2) / box.h);
    this.left = (canvas.width - box.w * this.scale) / 2 - box.x * this.scale;
    this.top = (canvas.height - box.h * this.scale) / 2 - box.z * this.scale;
    this.backdrop = this.drawCourse();
  }

  /** Seen from above with forward running up the page: x is mirrored so right turns bend right. */
  place(x, z) {
    return [this.canvas.width - (x * this.scale + this.left), z * this.scale + this.top];
  }

  trace(g, ribbon) {
    g.beginPath();
    for (const s of ribbon.samples) g.lineTo(...this.place(s.x, s.z));
    if (ribbon.closed) g.closePath();
  }

  drawCourse() {
    const layer = document.createElement('canvas');
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const g = layer.getContext('2d');
    const unit = this.canvas.width / 260;
    g.lineJoin = g.lineCap = 'round';
    for (const cut of this.path.shortcuts) {
      g.setLineDash([5 * unit, 8 * unit]);
      g.strokeStyle = '#ffcf24';
      g.lineWidth = 4 * unit;
      this.trace(g, cut);
      g.stroke();
      g.setLineDash([]);
    }
    for (const [width, color] of [[20, '#2a1a3a'], [13, '#fff8e6']]) {
      g.strokeStyle = color;
      g.lineWidth = width * unit;
      this.trace(g, this.path.main);
      g.stroke();
    }
    const p = this.path.main.pointAt(0);
    const [x, y] = this.place(p.x, p.z);
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(p.tz, -p.tx));
    g.fillStyle = '#f5283c';
    g.fillRect(-3 * unit, -11 * unit, 6 * unit, 22 * unit);
    g.restore();
    return layer;
  }

  draw(world) {
    const g = this.canvas.getContext('2d');
    const unit = this.canvas.width / 260;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.backdrop, 0, 0);
    if (!world) return;
    for (const kart of [...world.order].reverse()) {
      const mine = kart === world.focus;
      const [x, y] = this.place(kart.x, kart.z);
      g.beginPath();
      g.arc(x, y, (mine ? 12 : 8) * unit, 0, 7);
      g.fillStyle = kart.racer.color;
      g.fill();
      g.lineWidth = (mine ? 5 : 3) * unit;
      g.strokeStyle = mine ? '#ffffff' : '#2a1a3a';
      g.stroke();
    }
  }
}
