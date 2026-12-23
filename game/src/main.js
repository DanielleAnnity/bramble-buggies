// Bramble Buggies: ties the menus, the race and the screen together.
import { COURSES } from './track/courses.js';
import { RACERS, racerById } from './karts/racers.js';
import { RaceWorld } from './race/race-world.js';
import { RaceStage } from './race/race-stage.js';
import { CupStandings } from './race/cup-standings.js';
import { DriverInput } from './core/input.js';
import { RaceHud } from './ui/race-hud.js';
import { MenuScreens } from './ui/menu-screens.js';
import { RenderPipeline } from './fx/render-pipeline.js';
import { ChaseCamera } from './fx/chase-camera.js';
import { GardenBand } from './audio/garden-band.js';
import { ordinal } from './core/math.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);

export class Game {
  constructor() {
    this.pipeline = new RenderPipeline($('race-view'));
    this.chase = new ChaseCamera(this.pipeline.camera);
    this.input = new DriverInput($('race-view'));
    this.hud = new RaceHud($('race-hud'));
    this.menus = new MenuScreens($('menu-screens'));
    this.band = new GardenBand();
    this.stages = new Map();
    this.racer = racerById(localStorage.getItem('bramble-racer') ?? 'pip');
    this.level = 'brisk';
    this.mode = 'title';
    this.rush = 0;
    this.input.onCommand = (command) => this.obey(command);
    const wake = () => this.band.wake();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
  }

  /** Put a world on stage, reusing a course that is already planted. */
  mount(course, lineup, playerId, level = this.level, seed = 1 + Math.floor(Math.random() * 9999)) {
    const known = this.stages.get(course.id);
    this.world = new RaceWorld(course, lineup, playerId, level, seed, known?.world.path);
    if (known) known.cast(this.world);
    else this.stages.set(course.id, new RaceStage(this.world));
    this.stage = this.stages.get(course.id);
    this.pipeline.showScene(this.stage.scene, course.theme);
    this.chase.snapBehind(this.world.focus);
    this.lastCount = 9;
  }

  // ---- screens ----

  openTitle() {
    this.mode = 'title';
    this.cup = null;
    $('race-hud').hidden = true;
    this.mount(COURSES[0], RACERS, null, 'brisk');
    this.band.playTune('dewdrop');
    this.band.hurry(false);
    this.menus.showTitle({
      cup: () => {
        this.cup = new CupStandings(COURSES);
        this.openRacers();
      },
      single: () => this.openRacers(),
    });
  }

  openRacers() {
    this.mode = 'racers';
    this.mount(COURSES[0], RACERS, null, 'brisk');
    this.menus.showRacers(this.racer.id, {
      hover: (name, id) => { if (name === 'racer') this.admire(id); },
      racer: (id) => {
        this.racer = racerById(id);
        localStorage.setItem('bramble-racer', id);
        this.openCourses();
      },
      back: () => this.openTitle(),
    });
    this.admire(this.racer.id);
  }

  admire(id) {
    this.admired = this.world.karts.find((k) => k.racer.id === id);
    const line = document.querySelector('[data-line]');
    if (line) line.textContent = `“${this.admired.racer.line}”`;
  }

  openCourses() {
    this.mode = 'courses';
    if (this.cup) return this.startRace(this.cup.course);
    return this.menus.showCourses(this.level, {
      course: (id) => this.startRace(COURSES.find((c) => c.id === id)),
      level: (id) => {
        this.level = id;
        this.openCourses();
      },
      back: () => this.openRacers(),
    });
  }

  startRace(course) {
    const rivals = RACERS.filter((r) => r !== this.racer);
    // The player starts sixth: near enough to fight, far enough to have to.
    const lineup = this.cup && this.cup.round > 0 ? this.cup.gridOrder(RACERS) : [...rivals.slice(0, 5), this.racer, ...rivals.slice(5)];
    this.course = course;
    this.mount(course, lineup, this.racer.id);
    this.menus.clear();
    document.activeElement?.blur();
    this.hud.begin(this.world);
    this.hud.shoutText(course.name, this.cup ? `Bramble Cup, round ${this.cup.round + 1} of 3` : course.blurb, 1.4);
    this.band.playTune(course.id);
    this.band.hurry(false);
    this.input.clearPresses();
    this.mode = 'race';
    this.afterFinish = 0;
    this.freeze = 0;
  }

  pauseRace() {
    this.mode = 'paused';
    this.band.driveEngine(null);
    this.menus.showPause({
      resume: () => {
        this.menus.clear();
        this.input.clearPresses();
        this.mode = 'race';
      },
      restart: () => this.startRace(this.course),
      quit: () => this.openTitle(),
    });
  }

  openResults() {
    this.mode = 'results';
    $('race-hud').hidden = true;
    this.band.driveEngine(null);
    let rows = this.world.results();
    const place = this.world.player.place;
    let title = place === 1 ? 'You won!' : `You finished ${ordinal(place)}`;
    let next = 'Pick a course';
    const banked = this.cup;
    if (banked) {
      rows = banked.bank(rows);
      next = banked.finished ? 'Take a bow' : `Next: ${banked.course.name}`;
      if (banked.finished) {
        const cupPlace = banked.placeOf(this.racer);
        rows = banked.finalTable(rows);
        title = cupPlace === 1 ? 'Bramble Cup champion!' : `${ordinal(cupPlace)} in the Bramble Cup`;
      }
    }
    this.menus.showResults(rows, this.racer, { title, next, points: Boolean(banked) }, {
      next: () => {
        if (!banked) this.openCourses();
        else if (banked.finished) this.openTitle();
        else this.startRace(banked.course);
      },
      restart: () => {
        if (banked) this.undoRound(banked, rows);
        this.startRace(this.course);
      },
      quit: () => this.openTitle(),
    });
  }

  undoRound(cup, rows) {
    cup.round -= 1;
    for (const row of rows) cup.totals.set(row.racer.id, row.total - row.points);
  }

  obey(command) {
    if ((command === 'pause' || command === 'blur') && this.mode === 'race') this.pauseRace();
    else if (command === 'mute') this.band.setMuted(!this.band.muted);
    else if (command === 'mouse' && this.mode === 'race') {
      if (this.input.mouseSteer) this.hud.shoutText('MOUSE', 'Move to steer, right button drifts, left uses items', 2);
      else this.hud.shoutText('KEYS', 'Keyboard steering', 1.4);
    }
  }

  // ---- frame ----

  frame(dt) {
    if (this.mode !== 'paused') {
      const reader = this.mode === 'racers' ? null : () => this.input.readControls();
      if (this.mode === 'racers') this.world.time += dt;
      else if (this.freeze > 0) this.freeze -= dt;
      else this.world.advance(dt, reader);
      this.hearEvents();
    }
    this.aimCamera(dt);
    this.stage.update(this.mode === 'paused' ? 0 : dt, this.pipeline.camera, this.pipeline.height);
    if (this.mode === 'race') this.runRaceScreen(dt);
    const f = this.world.focus;
    this.rush += (((this.mode === 'race' && (f.boost > 0 || f.bee > 0 || f.nitroOn)) ? (f.nitroOn ? 1.7 : 1) : 0) - this.rush) * Math.min(1, dt * 7);
    this.pipeline.render(this.rush);
  }

  hearEvents() {
    const { world } = this;
    for (const kart of world.karts) {
      for (const event of kart.events.splice(0)) {
        this.stage.react(kart, event);
        if (kart !== world.player || this.mode !== 'race') continue;
        this.band.cue(event);
        if (event === 'slipstream') this.hud.praise('SLIPSTREAM!', '#d8f4ff');
        if (event === 'trick') this.hud.praise('AIR HOP!', '#9dff5a');
        if (event === 'nitro-full') this.hud.praise('NITRO FULL!', '#5fe8ff');
        if (event === 'pad') this.chase.jolt(0.35);
        if (event === 'nitro') this.chase.jolt(0.7);
        if (event === 'crash') this.feelCrash(kart.contact.force);
        if (event === 'spin') this.chase.jolt(1.6);
        if (event === 'land' || event === 'bump') this.chase.jolt(0.5);
        if (event === 'lap') this.hud.shoutText(`LAP ${world.lapOf(kart)}`, `last lap ${kart.lapTimes.at(-1).toFixed(2)}s`);
        if (event === 'final-lap') {
          this.hud.shoutText('FINAL LAP', `last lap ${kart.lapTimes.at(-1).toFixed(2)}s`, 1.6);
          this.band.hurry(true);
        }
        if (event === 'finish') this.hud.shoutText('FINISH!', kart.place === 1 ? 'First across the line' : `${ordinal(kart.place)} place`, 3.4, '', true);
      }
    }
    for (const hit of world.feed.splice(0)) if (this.mode === 'race') this.hud.announceHit(hit);
  }

  /** A crash holds the world still for a blink, then lets the camera, the HUD and the sound take the blow. */
  feelCrash(force) {
    this.freeze = 0.05 + force * 0.07;
    this.chase.slam(force);
    this.hud.flinch(force);
  }

  runRaceScreen(dt) {
    const { world, hud } = this;
    if (world.clock < 0 && world.countdown <= 3 && world.countdown !== this.lastCount) {
      this.lastCount = world.countdown;
      hud.shoutText(String(world.countdown), '', 1, '', true);
      this.band.cue('beep');
    } else if (world.clock >= 0 && this.lastCount !== 0) {
      this.lastCount = 0;
      hud.shoutText('GO!', '', 0.8, '#9dff5a');
    }
    hud.update(world, dt, world.time);
    this.band.driveEngine(world.player.finished ? null : world.player);
    if (world.player.finished) {
      this.afterFinish += dt;
      if (this.afterFinish > 4.2) this.openResults();
    }
  }

  aimCamera(dt) {
    const { world, chase } = this;
    const t = world.time;
    const kart = world.focus;
    if (this.mode === 'title') {
      const star = world.order[Math.floor(t / 9) % 3];
      chase.orbit(star.x, star.y, star.z, star.heading + Math.PI + 0.7 + Math.sin(t * 0.3) * 0.7, 9.5, 3.4, 52);
      world.focus = star;
    } else if (this.mode === 'racers') {
      const k = this.admired ?? kart;
      this.look = this.look ?? { x: k.x, y: k.y, z: k.z };
      for (const axis of ['x', 'y', 'z']) this.look[axis] += (k[axis] - this.look[axis]) * Math.min(1, dt * 8);
      chase.orbit(this.look.x, this.look.y + 0.4, this.look.z, k.heading + 0.55 + Math.sin(t * 0.5) * 0.5, 7.4, 2.2, 44, 2.1);
      world.focus = k;
    } else if (this.mode === 'results' || (this.mode === 'race' && kart.finished)) {
      // Swing round to the front: the winner, the banner and everyone still coming.
      const spin = this.afterFinish * 0.16;
      chase.orbit(kart.x, kart.y, kart.z, kart.heading - 0.42 + spin, this.mode === 'results' ? 10 : 8.6, 2.5, 56, this.mode === 'results' ? -4.4 : 0);
    } else if (world.clock < -1) chase.sweepGrid(kart, world.path.main.pointAt(world.path.length - 13), (world.clock + 3.6) / 2.6);
    else if (this.mode !== 'courses') chase.follow(kart, dt, t, this.input.is('look'));
  }

  run() {
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      this.pipeline.easeLoad(dt);
      this.frame(Math.min(0.05, dt));
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

await Promise.all([document.fonts.load("40px 'Lilita One'"), document.fonts.load("600 20px 'Fredoka'")]);
const game = new Game();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(game, shot);
else {
  game.openTitle();
  game.run();
  window.bramble = game;
}
$('curtain').classList.add('open');
document.body.dataset.ready = 'yes';
