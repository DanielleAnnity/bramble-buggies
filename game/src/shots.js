// Photo mode, opened with ?shot=grid|race|night|finish. Each scene plays the real race forward with
// the same autopilot the rivals use, then stops on a moment worth keeping, HUD and all.
import { COURSES } from './track/courses.js';
import { RACERS, racerById } from './karts/racers.js';

const FRAME = 1 / 60;

const SCENES = {
  race: { course: 'dewdrop', racer: 'pip', seed: 171, until: (w) => w.clock > 38.35 },
  grid: { course: 'dewdrop', racer: 'pip', seed: 4, until: (w) => w.clock > -2.7 },
  night: { course: 'glowcap', racer: 'zest', seed: 43, until: (w) => w.clock > 12.95 },
  finish: { course: 'picnic', racer: 'pip', seed: 32, until: (w, game) => game.afterFinish > 0.45 },
};

/** Run the game to a scene's moment and hold the frame. `?seed=` and `?at=` try other moments. */
export function stageShot(game, name) {
  const query = new URLSearchParams(location.search);
  const scene = { ...(SCENES[name] ?? SCENES.race) };
  if (query.has('at')) scene.until = (w) => w.clock > Number(query.get('at'));
  if (query.has('course')) scene.course = query.get('course');
  document.body.classList.add('photo');
  game.racer = racerById(query.get('racer') ?? scene.racer);
  const course = COURSES.find((c) => c.id === scene.course);
  game.level = 'brisk';
  game.startRace(course);
  const rivals = RACERS.filter((r) => r !== game.racer);
  game.mount(course, [...rivals.slice(0, 3), game.racer, ...rivals.slice(3)], game.racer.id, 'brisk', Number(query.get('seed') ?? scene.seed));
  game.hud.begin(game.world);
  game.world.autopilot = true;
  for (let i = 0; i < 60 * 150 && !scene.until(game.world, game); i += 1) advanceFrame(game);
  game.pipeline.render(game.rush);
  window.photo = { game, step: (frames = 1) => { for (let i = 0; i < frames; i += 1) advanceFrame(game); game.pipeline.render(game.rush); } };
}

/** One frame of play without drawing it. */
function advanceFrame(game) {
  const { render } = game.pipeline;
  game.pipeline.render = () => {};
  game.frame(FRAME);
  game.pipeline.render = render;
}
