// Title, racer pick, course pick, pause and results: every screen works by mouse or keyboard.
import { RACERS } from '../karts/racers.js';
import { COURSES } from '../track/courses.js';
import { DIFFICULTY } from '../karts/ai-driver.js';
import { TrackPath } from '../track/track-path.js';
import { formatTime, ordinal } from '../core/math.js';
import { Minimap } from './minimap.js';

const KEYS = `<div class="keys"><span><kbd>W A S D</kbd> / <kbd>Arrows</kbd> drive</span><span><kbd>Space</kbd> hop &amp; drift</span><span><kbd>Shift</kbd> nitro</span><span><kbd>E</kbd> / <kbd>Click</kbd> use item</span><span><kbd>C</kbd> look back</span><span><kbd>M</kbd> mouse steering</span><span><kbd>P</kbd> pause</span><span><kbd>N</kbd> sound</span></div>`;
const stat = (label, value) => `<span class="stat">${label}<i style="--v:${Math.round((value - 0.88) * 450)}%"></i></span>`;

export class MenuScreens {
  constructor(root) {
    this.root = root;
    window.addEventListener('keydown', (event) => this.moveFocus(event));
  }

  clear() {
    this.root.innerHTML = '';
  }

  show(html, actions) {
    this.root.innerHTML = html;
    for (const button of this.root.querySelectorAll('[data-do]')) {
      const [name, value] = button.dataset.do.split(':');
      button.addEventListener('click', () => actions[name](value));
      if (actions.hover) button.addEventListener('pointerenter', () => actions.hover(name, value));
      if (actions.hover) button.addEventListener('focus', () => actions.hover(name, value));
    }
    (this.root.querySelector('[data-first]') ?? this.root.querySelector('button'))?.focus({ preventScroll: true });
  }

  /** Arrow keys walk to the nearest button in that direction. */
  moveFocus(event) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.code];
    const from = document.activeElement;
    if (!step || !this.root.contains(from)) return;
    event.preventDefault();
    const a = from.getBoundingClientRect();
    let best = null;
    let bestScore = Infinity;
    for (const button of this.root.querySelectorAll('button')) {
      const b = button.getBoundingClientRect();
      const dx = (b.left + b.right - a.left - a.right) / 2;
      const dy = (b.top + b.bottom - a.top - a.bottom) / 2;
      const ahead = dx * step[0] + dy * step[1];
      const score = ahead + 2.5 * Math.abs(dx * step[1] + dy * step[0]);
      if (button !== from && ahead > 4 && score < bestScore) [best, bestScore] = [button, score];
    }
    best?.focus();
  }

  showTitle(actions) {
    this.show(`<section class="screen"><h1 class="loud">BRAMBLE<span>BUGGIES</span></h1>
      <p class="tag">Eight bugs. Eight hollowed-out fruits. One very large garden.</p>
      <div class="stack"><button class="go" data-do="cup" data-first>Bramble Cup</button><button data-do="single">Single race</button>${KEYS}</div></section>`, actions);
  }

  showRacers(picked, actions) {
    const cards = RACERS.map((r) => `<button data-do="racer:${r.id}" style="--c:${r.color}" ${r.id === picked ? 'data-first' : ''}>${r.name}<small>${r.bug} in a ${r.fruit}</small><span class="stats">${stat('Speed', r.speed)}${stat('Launch', r.launch)}${stat('Grip', r.grip)}</span></button>`).join('');
    this.show(`<section class="screen"><h2 class="loud">Pick your buggy</h2><p class="tag" data-line></p><div class="racers">${cards}</div><div class="bar low"><button data-do="back">Back</button></div></section>`, actions);
  }

  showCourses(difficulty, actions) {
    const cards = COURSES.map((c, i) => `<button data-do="course:${c.id}" ${i ? '' : 'data-first'}><canvas width="480" height="320" style="background:linear-gradient(${c.theme.skyTop},${c.theme.night ? c.theme.haze : c.theme.ground[0]})"></canvas>${c.name}<small>${c.blurb}</small></button>`).join('');
    const levels = Object.entries(DIFFICULTY).map(([id, level]) => `<button data-do="level:${id}" class="${id === difficulty ? 'picked' : ''}">${level.label}</button>`).join('');
    this.show(`<section class="screen"><h2 class="loud">Choose a course</h2><div class="courses">${cards}</div><div class="bar"><button data-do="back">Back</button><span class="spacer"></span><b>Rivals</b>${levels}</div></section>`, actions);
    this.root.querySelectorAll('canvas').forEach((canvas, i) => new Minimap(canvas, new TrackPath(COURSES[i]), { padding: 34 }).draw());
  }

  showPause(actions) {
    this.show(`<section class="screen"><div class="sheet"><h2 class="loud">Paused</h2><div class="stack"><button class="go" data-do="resume" data-first>Resume</button><button data-do="restart">Restart race</button><button data-do="quit">Leave race</button></div>${KEYS}</div></section>`, actions);
  }

  showResults(rows, player, { title, next, points }, actions) {
    const body = rows.map((r) => `<tr class="${r.racer.id === player.id ? 'you' : ''}"><td>${ordinal(r.place)}</td><td><i style="--c:${r.racer.color}"></i>${r.racer.name}</td><td>${formatTime(r.time)}</td>${points ? `<td>+${r.points}</td><td>${r.total} pts</td>` : `<td>${r.best < Infinity ? `best ${formatTime(r.best)}` : ''}</td>`}</tr>`).join('');
    this.show(`<section class="screen results-side"><div class="sheet"><h2 class="loud">${title}</h2><table>${body}</table><div class="bar"><button class="go" data-do="next" data-first>${next}</button><button data-do="restart">Race again</button><button data-do="quit">Title</button></div></div></section>`, actions);
  }
}
