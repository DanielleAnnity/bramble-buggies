// What the driver reads at speed: lap, place, item, map, running order, drift charge, shouts.
import { ITEMS, ITEM_ICONS } from '../items/item-catalog.js';
import { DRIFT_TIERS, NITRO, driftTier } from '../karts/kart-physics.js';
import { formatTime, ordinal } from '../core/math.js';
import { Minimap } from './minimap.js';

const PRAISE_SECONDS = 1.1;
const FEED_SECONDS = 3.5;
const ICON_IDS = Object.keys(ITEM_ICONS);

export class RaceHud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="hud-lap loud"><span>LAP</span><b data-lap></b></div>
      <div class="hud-time loud" data-time></div>
      <div class="hud-feed" data-feed></div>
      <div class="hud-item" data-item><span data-icon></span><em class="loud" data-item-name></em></div>
      <canvas class="hud-map" width="420" height="420" data-map></canvas>
      <ol class="hud-order" data-order></ol>
      <div class="hud-place loud" data-place><b></b><i></i><small></small></div>
      <div class="hud-speed loud"><b data-speed></b> <small>km/h</small></div>
      <div class="hud-drift" data-drift><span class="loud"></span><div><i></i></div></div>
      <div class="hud-nitro" data-nitro><span class="loud">NITRO <kbd>[SHIFT]</kbd></span><div><i></i></div></div>
      <div class="hud-praise loud" data-praise></div>
      <div class="hud-warning loud" data-warning hidden>BURR BEHIND!</div>
      <div class="wrong-way loud" data-wrong hidden>WRONG WAY</div>
      <div class="hud-shout loud" data-shout></div>`;
    this.at = (name) => root.querySelector(`[data-${name}]`);
    this.shown = {};
    this.shoutLeft = 0;
    this.praiseLeft = 0;
  }

  begin(world) {
    this.map = new Minimap(this.at('map'), world.path, { padding: 26 });
    this.at('feed').innerHTML = '';
    this.at('order').innerHTML = world.karts.map((k) => `<li data-kart="${k.id}"><b></b><i style="--c:${k.racer.color}"></i>${k.racer.name}</li>`).join('');
    this.shown = {};
    this.shoutText('');
    this.root.hidden = false;
  }

  /** Write only what changed, so the page stays still at 60 frames a second. */
  set(name, value, write) {
    if (this.shown[name] === value) return false;
    this.shown[name] = value;
    write(this.at(name) ?? this.root, value);
    return true;
  }

  shoutText(text, sub = '', seconds = 1.2, color = '', high = false) {
    const el = this.at('shout');
    el.classList.toggle('high', high);
    el.innerHTML = text ? `${text}${sub ? `<small>${sub}</small>` : ''}` : '';
    el.style.color = color;
    el.classList.remove('pop');
    void el.offsetWidth;
    if (text) el.classList.add('pop');
    this.shoutLeft = seconds;
  }

  /** A small cheer beside the kart for a move done well. */
  praise(text, color) {
    const el = this.at('praise');
    el.textContent = text;
    el.style.color = color;
    this.praiseLeft = PRAISE_SECONDS;
  }

  /** The whole read-out jumps when the kart hits something. */
  flinch(force) {
    this.praise('CRUNCH!', '#ff6b5a');
    const kick = `calc(var(--u) * ${(0.8 + force * 1.6).toFixed(2)})`;
    this.root.animate([{ translate: '0 0' }, { translate: `0 ${kick}` }, { translate: `calc(${kick} * -0.6) calc(${kick} * -0.5)` }, { translate: `calc(${kick} * 0.4) 0` }, { translate: '0 0' }], { duration: 320 });
  }

  announceHit({ owner, victim, item }) {
    const line = document.createElement('p');
    line.innerHTML = `${owner.racer.name} ${ITEM_ICONS[item]} ${victim.racer.name}`;
    line.secondsLeft = FEED_SECONDS;
    this.at('feed').prepend(line);
    while (this.at('feed').children.length > 3) this.at('feed').lastChild.remove();
  }

  update(world, dt, time) {
    const kart = world.focus;
    this.set('lap', `${world.lapOf(kart)}/${world.laps}`, (el, v) => { el.textContent = v; });
    this.at('time').textContent = formatTime(Math.max(0, kart.finished ? kart.finishTime : world.clock));
    this.set('place', kart.place, (el, v) => {
      const [number, suffix, field] = el.children;
      number.textContent = v;
      suffix.textContent = ordinal(v).slice(String(v).length);
      field.textContent = `of ${world.karts.length}`;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    });
    this.at('item').hidden = kart.finished || world.clock < 0;
    this.updateItem(kart, time);
    this.updateDrift(kart);
    this.updateNitro(kart, world, time);
    this.set('speed', Math.round(Math.abs(kart.speed) * 3.1), (el, v) => { el.textContent = v; });
    this.set('ranking', world.order.map((k) => k.id).join(), () => {
      const list = this.at('order');
      world.order.forEach((k, i) => {
        const row = list.querySelector(`[data-kart="${k.id}"]`);
        row.firstChild.textContent = i + 1;
        row.classList.toggle('you', k === kart);
        list.append(row);
      });
    });
    this.at('warning').hidden = kart.finished || world.items.threatTo(kart) === Infinity;
    const facing = Math.sin(kart.heading) * kart.sense.tx + Math.cos(kart.heading) * kart.sense.tz;
    this.at('wrong').hidden = !(facing < -0.5 && kart.speed > 8 && !kart.finished);
    this.map.draw(world);
    this.fadeMessages(dt);
    if (this.shoutLeft > 0 && (this.shoutLeft -= dt) <= 0) this.shoutText('');
  }

  /** Cheers and hit lines age in race time, so they hold still when the race is paused. */
  fadeMessages(dt) {
    this.praiseLeft = Math.max(0, this.praiseLeft - dt);
    const age = PRAISE_SECONDS - this.praiseLeft;
    this.at('praise').style.opacity = this.praiseLeft ? Math.min(1, age * 9, this.praiseLeft * 4) : 0;
    for (const line of [...this.at('feed').children]) if ((line.secondsLeft -= dt) <= 0) line.remove();
  }

  updateItem(kart, time) {
    const rolling = kart.rouletteTime > 0;
    const id = rolling ? ICON_IDS[Math.floor(time * 14) % ICON_IDS.length] : kart.item;
    this.set('icon', id ?? '', (el, v) => { el.innerHTML = v ? ITEM_ICONS[v] : ''; });
    this.set('item', !rolling && kart.item ? 'ready' : '', (el, v) => { el.className = `hud-item ${v}`; });
    this.set('item-name', !rolling && kart.item ? kart.item : '', (el, v) => { el.innerHTML = v ? `${ITEMS[v].name} <kbd>[E]</kbd>` : ''; });
  }

  updateNitro(kart, world, time) {
    const el = this.at('nitro');
    el.hidden = kart.finished || world.clock < 0;
    this.set('nitro-state', `${kart.nitroOn ? 'burning' : ''} ${kart.nitro >= NITRO.ignite ? 'ready' : ''}`, (_, state) => { el.className = `hud-nitro ${state}`; });
    this.set('nitro-level', Math.round(kart.nitro * 100), (_, level) => { el.querySelector('i').style.width = `${level}%`; });
    el.querySelector('i').style.opacity = kart.nitroOn ? 0.75 + Math.sin(time * 40) * 0.25 : 1;
  }

  updateDrift(kart) {
    const el = this.at('drift');
    el.classList.toggle('on', kart.driftSide !== 0);
    if (!kart.driftSide) return;
    const tier = driftTier(kart.driftCharge);
    const color = tier < 0 ? '#ffffff' : DRIFT_TIERS[tier].color;
    const bar = el.querySelector('i');
    bar.style.width = `${Math.min(100, (kart.driftCharge / DRIFT_TIERS[2].charge) * 100)}%`;
    bar.style.background = color;
    el.firstChild.textContent = ['DRIFT', 'DEW SPARK!', 'AMBER SPARK!', 'BLOSSOM SPARK!'][tier + 1];
    el.firstChild.style.color = color;
  }
}
