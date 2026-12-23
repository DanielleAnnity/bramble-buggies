// Road, ground and checker textures, painted at start-up on canvases: nothing is loaded.
import * as THREE from '../../vendor/three.min.js';
import { seededRandom } from '../core/math.js';

function paintTexture(width, height, paint, { repeat = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Worn paving with a dashed centre line; u runs across the road, v along it. */
export function roadTexture([base, dark, light], seed = 3) {
  const random = seededRandom(seed);
  return paintTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const rows = 8;
    const columns = 8;
    for (let r = 0; r < rows; r += 1) {
      for (let c = -1; c < columns; c += 1) {
        const x = ((c + (r % 2) * 0.5) * w) / columns;
        const y = (r * h) / rows;
        g.globalAlpha = 0.12 + random() * 0.38;
        g.fillStyle = random() < 0.5 ? dark : light;
        g.beginPath();
        g.roundRect(x + 3, y + 3, w / columns - 6, h / rows - 6, 12);
        g.fill();
      }
    }
    g.globalAlpha = 0.25;
    for (let i = 0; i < 900; i += 1) {
      g.fillStyle = random() < 0.5 ? dark : light;
      g.fillRect(random() * w, random() * h, 2 + random() * 3, 2 + random() * 3);
    }
    g.globalAlpha = 0.85;
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.roundRect(w / 2 - 7, h * 0.12, 14, h * 0.42, 7);
    g.fill();
    g.fillRect(16, 0, 9, h);
    g.fillRect(w - 25, 0, 9, h);
  });
}

/** Soft mottled turf, or a woven tablecloth check for the picnic. */
export function groundTexture(scenery, [base, light, dark], seed = 5) {
  const random = seededRandom(seed);
  if (scenery === 'picnic') {
    return paintTexture(256, 256, (g, w, h) => {
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      g.fillStyle = dark;
      g.fillRect(0, 0, w / 2, h);
      g.fillRect(0, 0, w, h / 2);
      g.fillStyle = base;
      g.fillRect(0, 0, w / 2, h / 2);
      g.globalAlpha = 0.09;
      g.fillStyle = '#7a2a2a';
      for (let i = 0; i < w; i += 4) {
        g.fillRect(i, 0, 1.5, h);
        g.fillRect(0, i, w, 1.5);
      }
    });
  }
  return paintTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i += 1) {
      g.globalAlpha = 0.1 + random() * 0.25;
      g.strokeStyle = random() < 0.55 ? light : dark;
      g.lineWidth = 1.5 + random() * 2.5;
      const x = random() * w;
      const y = random() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (random() - 0.5) * 12, y - 6 - random() * 16);
      g.stroke();
    }
  });
}

export function dirtTexture(night) {
  const random = seededRandom(9);
  return paintTexture(256, 256, (g, w, h) => {
    g.fillStyle = night ? '#3d6b86' : '#8d6238';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i += 1) {
      g.globalAlpha = 0.3;
      g.fillStyle = random() < 0.5 ? (night ? '#2a4c6b' : '#6d4726') : (night ? '#63a3b5' : '#b58a57');
      g.beginPath();
      g.arc(random() * w, random() * h, 1 + random() * 4, 0, 7);
      g.fill();
    }
  });
}

export function checkerTexture(columns, rows, dark = '#1d1a26', light = '#fffdf5') {
  return paintTexture(columns * 32, rows * 32, (g) => {
    for (let x = 0; x < columns; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        g.fillStyle = (x + y) % 2 ? dark : light;
        g.fillRect(x * 32, y * 32, 32, 32);
      }
    }
  });
}

/** Lettering for the start banner. */
export function bannerTexture(title, subtitle, back, ink) {
  return paintTexture(1536, 256, (g, w, h) => {
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    for (let x = 0; x < w; x += 32) {
      for (const y of [0, 16, h - 32, h - 16]) {
        g.fillStyle = ((x / 32 + (y % 32) / 16) % 2) ? '#1d1a26' : '#fffdf5';
        g.fillRect(x, y, 32, 16);
      }
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = ink;
    g.font = "118px 'Lilita One', 'Trebuchet MS', sans-serif";
    g.fillText(title, w / 2, h * 0.47);
    g.font = "34px 'Fredoka', 'Trebuchet MS', sans-serif";
    g.fillText(subtitle, w / 2, h * 0.79);
  }, { repeat: false });
}

/** A chevron panel that glows forward along the road. */
export function chevronTexture(ink, back) {
  return paintTexture(128, 128, (g, w, h) => {
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 24;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(14, 96);
    g.lineTo(64, 40);
    g.lineTo(114, 96);
    g.stroke();
  });
}
