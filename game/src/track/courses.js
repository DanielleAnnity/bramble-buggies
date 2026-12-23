// The three courses of the Bramble Cup: their centre lines, hazards, shortcuts and light.
// Points are [x, z, height]; every position along a lap (`at`) is a fraction of its length, and
// `side` is metres to the right of the centre line.

const spots = (...list) => list.map(([at, side]) => ({ at, side }));

export const COURSES = [
  {
    id: 'dewdrop',
    name: 'Dewdrop Lane',
    blurb: 'Morning sun, wide bends and a hollow log for the brave.',
    laps: 3,
    seed: 11,
    halfWidth: 8,
    points: [
      [-100, -70, 0], [-102, -20, 0], [-100, 35, 1], [-82, 82, 4], [-38, 98, 8], [2, 76, 9], [22, 36, 6],
      [58, 16, 3], [92, 40, 4], [112, 84, 7], [152, 92, 8], [176, 54, 6], [168, 4, 3], [134, -34, 1], [88, -44, 0],
      [52, -76, 0], [10, -106, 2], [-42, -112, 2], [-84, -104, 1],
    ],
    itemRows: [0.13, 0.36, 0.58, 0.83],
    boostPads: spots([0.062, -2.4], [0.185, -3.4], [0.208, 2.5], [0.245, -3], [0.395, 3.8], [0.445, 1.2], [0.495, -3.6], [0.61, -3.4], [0.655, -3.8], [0.715, 0], [0.765, 2.6], [0.85, -3]),
    obstacles: spots([0.1, 0.8], [0.205, -0.6], [0.205, 5.7], [0.42, -0.6], [0.505, 0.9], [0.63, -0.2], [0.68, 2.2], [0.745, -1.5], [0.8, 3.2]),
    ramps: [{ at: 0.29, height: 1.9, length: 9 }, { at: 0.875, height: 1.7, length: 9 }],
    shortcuts: [{ from: 0.365, to: 0.575, via: [[104, 22, 4], [138, 26, 4]], shell: 'log' }],
    scenery: 'garden',
    theme: {
      night: false, skyTop: '#1f7fe6', skyLow: '#bfe9ff', haze: '#c4e9f5', sun: '#fff0cf', sunPower: 3.1,
      sunFrom: [-0.55, 0.72, 0.38], fill: '#bfe4ff', bounce: '#7fae4c', fillPower: 0.9,
      ground: ['#5aa52e', '#87c93c', '#3f8a2a'], road: ['#c9a67a', '#b98f63', '#e2c79d'],
      kerb: ['#ff5a4e', '#fff6e6'], fog: [150, 520], bloom: 0.16,
    },
  },
  {
    id: 'glowcap',
    name: 'Glowcap Hollow',
    blurb: 'A moonlit mushroom wood. Trust the glowing kerbs.',
    laps: 3,
    seed: 29,
    halfWidth: 7.6,
    points: [
      [-60, -100, 0], [-10, -104, 0], [40, -98, 2], [84, -76, 5], [98, -34, 8], [72, 0, 9], [30, 4, 6], [6, 32, 3],
      [24, 66, 2], [66, 72, 4], [100, 94, 6], [92, 134, 5], [48, 148, 3], [0, 140, 2], [-42, 112, 4], [-54, 68, 7],
      [-46, 24, 8], [-68, -12, 5], [-108, -26, 2], [-124, -62, 0], [-102, -94, 0],
    ],
    itemRows: [0.1, 0.33, 0.55, 0.79],
    boostPads: spots([0.055, 2.2], [0.13, 3.2], [0.153, -2.7], [0.29, -1.4], [0.37, -3.2], [0.49, 3.4], [0.52, 3.2], [0.69, 3.2], [0.72, 3.2], [0.765, -3], [0.845, 0], [0.905, 3.2]),
    obstacles: spots([0.078, -0.6], [0.15, 0.4], [0.15, -5.8], [0.37, 0.8], [0.45, -0.5], [0.505, -0.8], [0.575, -1.4], [0.705, -0.4], [0.76, 2.6], [0.88, -0.5]),
    ramps: [{ at: 0.205, height: 2, length: 9 }, { at: 0.6, height: 1.8, length: 9 }],
    shortcuts: [{ from: 0.405, to: 0.605, via: [[26, 98, 3], [22, 118, 3]], shell: 'crystal' }],
    scenery: 'glowcap',
    theme: {
      night: true, skyTop: '#0b0b33', skyLow: '#5a3a9a', haze: '#33287a', sun: '#a9b8ff', sunPower: 2.1,
      sunFrom: [0.45, 0.75, -0.4], fill: '#7a7dff', bounce: '#2c6f77', fillPower: 1.15,
      ground: ['#1f5a5c', '#2b7a68', '#2a3f77'], road: ['#5c5590', '#4b4580', '#8078bd'],
      kerb: ['#35ffd2', '#ff5fd0'], fog: [110, 420], bloom: 0.3,
    },
  },
  {
    id: 'picnic',
    name: 'Picnic Panic',
    blurb: 'Sunset on the tablecloth. Mind the cupcakes.',
    laps: 3,
    seed: 47,
    halfWidth: 8,
    points: [
      [110, -60, 0], [112, -10, 0], [106, 40, 2], [78, 78, 5], [34, 84, 7], [6, 54, 6], [-20, 22, 4], [-60, 30, 3],
      [-84, 66, 4], [-122, 80, 6], [-154, 48, 6], [-148, 2, 4], [-112, -24, 2], [-60, -30, 1], [-34, -60, 0], [-34, -98, 0],
      [-4, -126, 1], [40, -118, 2], [84, -102, 1],
    ],
    itemRows: [0.12, 0.34, 0.57, 0.86],
    boostPads: spots([0.068, 2.4], [0.142, 3], [0.163, -2.8], [0.235, 3], [0.41, 2.6], [0.485, 3.6], [0.525, 3.4], [0.605, 3.2], [0.71, -3.2], [0.755, -2], [0.8, 3.4], [0.895, 3]),
    obstacles: spots([0.09, -0.4], [0.16, 0.4], [0.16, -6], [0.22, 0.4], [0.44, -0.3], [0.495, 0.2], [0.545, -0.8], [0.72, 0.6], [0.765, 3.6], [0.815, -0.2], [0.92, -0.4]),
    ramps: [{ at: 0.265, height: 2, length: 9 }, { at: 0.63, height: 1.8, length: 9 }],
    shortcuts: [{ from: 0.385, to: 0.575, via: [[-72, 12, 3], [-104, 14, 3]], shell: 'wafer' }],
    scenery: 'picnic',
    theme: {
      night: false, skyTop: '#5b6fd8', skyLow: '#ffc58a', haze: '#ffc79a', sun: '#ffc58c', sunPower: 3.4,
      sunFrom: [0.72, 0.42, 0.42], fill: '#d3c4ff', bounce: '#d98a5c', fillPower: 0.95,
      ground: ['#e8574f', '#fff1dc', '#f2958a'], road: ['#8a5a3c', '#7a4c31', '#b98457'],
      kerb: ['#ffd23e', '#fffaf0'], fog: [150, 520], bloom: 0.2,
    },
  },
];
