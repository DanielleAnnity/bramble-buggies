// The eight racers of Bramble Buggies: who drives, which fruit they hollowed out, and how it handles.
// speed, launch and grip are multipliers around 1.

export const RACERS = [
  { id: 'pip', name: 'Pip', bug: 'ladybird', fruit: 'strawberry', color: '#f5283c', trim: '#3fae3a', shell: '#e31b2e', speed: 1.0, launch: 1.0, grip: 1.0, line: 'Never been late. Never been slow.' },
  { id: 'zest', name: 'Zest', bug: 'bee', fruit: 'lemon', color: '#ffd400', trim: '#ffffff', shell: '#ffb300', speed: 0.985, launch: 1.09, grip: 1.03, line: 'Buzzes off the line first.' },
  { id: 'bram', name: 'Bram', bug: 'beetle', fruit: 'blueberry', color: '#2468ff', trim: '#8fd0ff', shell: '#1b3fae', speed: 1.02, launch: 0.93, grip: 0.95, line: 'Heavy shell, long stride.' },
  { id: 'melo', name: 'Melo', bug: 'caterpillar', fruit: 'watermelon', color: '#35c24a', trim: '#ff5f7a', shell: '#8be04a', speed: 1.015, launch: 0.95, grip: 0.98, line: 'Big appetite for straights.' },
  { id: 'tango', name: 'Tango', bug: 'ant', fruit: 'orange', color: '#ff7a00', trim: '#3f9e35', shell: '#6b2a18', speed: 0.99, launch: 1.05, grip: 1.05, line: 'Carries ten times her weight in corners.' },
  { id: 'plum', name: 'Madame Plum', bug: 'moth', fruit: 'plum', color: '#8a2be8', trim: '#e8c8ff', shell: '#d9b8f0', speed: 1.005, launch: 0.98, grip: 1.02, line: 'Drawn to the podium lights.' },
  { id: 'dash', name: 'Dash', bug: 'butterfly', fruit: 'dragonfruit', color: '#ff3fa4', trim: '#b8f04a', shell: '#40e0ff', speed: 0.98, launch: 1.06, grip: 1.08, line: 'Floats through the apex.' },
  { id: 'coco', name: 'Coco', bug: 'cricket', fruit: 'coconut', color: '#f4f1e6', trim: '#7a4a2a', shell: '#7fd8b0', speed: 1.01, launch: 0.97, grip: 0.99, line: 'Hops first, steers later.' },
];

export const racerById = (id) => RACERS.find((racer) => racer.id === id) ?? RACERS[0];
