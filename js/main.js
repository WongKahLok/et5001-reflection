/* ==========================================================================
   MAIN — the game loop, the two stages, the camera and the drawing.

     title → maze → scroll 1 → path → river → scroll 2 → ending

   It is all one continuous world: no loading screens, and nothing that has
   to be clicked away. The way around the maze and through the river is open
   from the start. "Show next step" only points it out.
   ========================================================================== */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }; // starts and stops gently
const mixView = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t) });

const Game = {
  state: 'loading',   // 'title' | 'play' | 'ending'
  time: 0,
  finale: 0,          // 0..1: how far the camera has moved out to the whole journey
  debug: CONFIG.DEBUG,
  fps: 60,
  fields: {},         // cached walking distances, one per destination

  init() {
    Art.init();
    this.canvas = document.getElementById('screen');
    this.ctx = this.canvas.getContext('2d');
    this.buffer = makeCanvas(1, 1);   // the visible part of the world, pixel by pixel …
    this.sharp = makeCanvas(1, 1);    // … and a helper to enlarge it without blur

    const w = (this.world = new World(MAP, MAP_OBJECTS, MAP_NPCS));
    const one = w.zones['1'], two = w.zones['2'];
    if (!one || !two || !w.river || !w.maze || !w.maze.exit) {
      console.error('map.js: the map needs a maze (H) with a gap in its right wall, a river (~) and the scroll places 1 and 2.');
    }
    this.stages = [
      { id: 'maze', text: STORY.maze, page: REFLECTIONS.first, zone: one },
      { id: 'river', text: STORY.river, page: REFLECTIONS.second, zone: two },
    ];
    // the two ends of the crossing, straight across from scroll 2
    const row = Math.floor(two.cy / TILE);
    let x = Math.floor(two.x0 / TILE);
    while (x > 0 && w.ground[row][x] !== 'water') x--;
    this.farBank = { x: (x + 1) * TILE + 8, y: row * TILE };
    while (x > 0 && w.ground[row][x] === 'water') x--;
    this.nearBank = [x, row];

    UI.init(this);
    ScrollPage.init(this);
    this.reset();
    this.fit();
    addEventListener('resize', () => this.fit());
    addEventListener('keydown', () => Sound.unlock(), { once: true });
    addEventListener('pointerdown', () => Sound.unlock(), { once: true });

    this.state = 'title';
    UI.showTitle();
    this.applyUrlOptions();

    let last = performance.now();
    const loop = (now) => {
      const dt = clamp((now - last) / 1000, 0, 0.05); // (the first frame can be dated slightly before `last`)
      last = now;
      this.update(dt);
      this.render();
      Input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  /** index.html?skip, ?stage=2, ?scroll=1 (see config.js) */
  applyUrlOptions() {
    const [first, second] = this.stages, scroll = Number(URL_OPTIONS.get('scroll'));
    if (!CONFIG.SKIP_TITLE && !URL_OPTIONS.has('stage') && !scroll) return;
    this.startGame();
    if (URL_OPTIONS.get('stage') === '2' || scroll === 2) { // stand behind scroll 1, as if it had been read
      Object.assign(first, { started: true, revealed: true, since: 99, read: true });
      this.stage = 1;
      this.player.x = Math.round(first.zone.x1 + 24);
      this.player.y = Math.round(first.zone.cy + 3);
      UI.setGoal('', STORY.path.task);
    }
    if (scroll) this.readScroll(scroll === 2 ? second : first);
  },

  /** Fit the game into the window, in real screen pixels. */
  fit() {
    const VW = CONFIG.VIEW_W, VH = CONFIG.VIEW_H, dpr = window.devicePixelRatio || 1;
    const fill = Math.min(innerWidth / VW, innerHeight / VH) * dpr;
    const whole = Math.floor(fill);                       // whole numbers look sharpest …
    const s = whole >= 2 && whole > fill * 0.88 ? whole : fill; // … if they nearly fill the window
    this.maxSteps = dpr >= 1.5 ? 2 : 3;                   // (see render)
    this.canvas.width = Math.round(VW * s);
    this.canvas.height = Math.round(VH * s);
    const el = UI.gameEl;
    el.style.width = this.canvas.width / dpr + 'px';
    el.style.height = this.canvas.height / dpr + 'px';
    el.style.setProperty('--u', (s / dpr).toFixed(3) + 'px');
    if (ScrollPage.open) ScrollPage.fitText();
  },

  /** Back to the very beginning. */
  reset() {
    const w = this.world, pc = STORY.characters[STORY.player];
    this.player = new Player({ x: w.playerStart.x, y: w.playerStart.y, dir: 'right', sprite: Art.character(pc.sprite, pc.colors) });
    this.npcs = w.npcSpawns.map((n) => {
      const ch = STORY.characters[n.id] || {};
      return new NPC({ x: n.x, y: n.y, dir: 'left', name: ch.name, sprite: Art.character(ch.sprite || 'professor', ch.colors) });
    });
    this.stage = 0;                 // 0 = maze, 1 = river
    for (const s of this.stages) Object.assign(s, { started: false, timer: 0, revealed: false, since: 0, read: false });
    this.standingOn = null;         // the scroll place under the monkey's feet
    this.canWade = false;           // does the monkey dare to step into the river?
    this.push = 0;
    this.hesitated = false;
    this.touchedWater = -1;
    this.splash = 0;
    this.thought = {};              // what the monkey has said already
    this.trail = null;              // the way to the next scroll
    this.trailKey = '';
    this.arrow = null;              // angle of the guide arrow, or null when hidden
    this.view = this.cameraView();
  },

  startGame() {
    if (this.state !== 'title') return;
    this.state = 'play';
    UI.hideTitle();
  },

  /** The whole journey at a glance, with the closing words. */
  finish() {
    this.state = 'ending';
    this.endedAt = this.time;
    this.trail = null;
    this.arrow = null;
    Sound.fanfare();
    UI.showEnding();
  },

  restart() {
    if (this.state !== 'ending' || this.time - this.endedAt < 2) return;
    this.reset();
    this.state = 'play'; // the camera now flies back to the maze by itself
    UI.hideEnding();
  },

  /** Has the scroll with this map digit been read? */
  hasRead(marker) { return !!(this.stages[marker - 1] || {}).read; },

  /* ==========================================================================
     UPDATE
     ========================================================================== */
  update(dt) {
    this.time += dt;
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
    if (Input.pressed('mute')) UI.setMuted(Sound.toggleMute());
    if (Input.pressed('debug')) this.debug = !this.debug;

    if (this.state === 'title') {
      UI.drawCast(this.time);
      if (Input.moved() || Input.pressed('action')) this.startGame();
    } else if (this.state === 'ending' && Input.pressed('action')) {
      this.restart();
    }
    if (this.state === 'play') this.updatePlay(dt);

    this.finale = clamp(this.finale + (this.state === 'ending' ? dt / 3.6 : -dt / 2.6), 0, 1);
    for (const n of this.npcs) n.update(dt, this.player);
    for (const s of this.stages) if (s.revealed) s.since += dt;
    ScrollPage.animate(dt);
    this.view = this.cameraView();
    this.updateArrow(dt);
    UI.update(dt);
  },

  updatePlay(dt) {
    const p = this.player;
    if (ScrollPage.open) { // the world waits while you read
      p.breath += dt;
      ScrollPage.update(dt);
      return;
    }
    const wide = clamp(this.view.w / CONFIG.VIEW_W, 1, 2); // seen from further away, the monkey walks faster
    p.update(dt, (x, y) => this.collides(x, y), (0.5 + wide * 0.5) * (p.wade >= 1 ? 0.8 : 1));
    this.updateWading(dt);
    this.updateStage(dt);
    this.updateScrolls();
    this.updateTrail();
  },

  /** Would the monkey's feet at (x, y) hit a wall, a prop or somebody? */
  collides(x, y) {
    const b = this.player.box(x, y), w = this.world;
    if (w.boxTouches(b, (tx, ty) => w.isSolidTile(tx, ty))) return true;
    for (const n of this.npcs) {
      const nb = n.box();
      if (b.x0 < nb.x1 && b.x1 > nb.x0 && b.y0 < nb.y1 && b.y1 > nb.y0) return true;
    }
    if (!this.canWade && w.boxTouches(b, (tx, ty) => w.ground[ty][tx] === 'water')) {
      this.touchedWater = this.time;
      return true;
    }
    return false;
  },

  /* ==========================================================================
     THE TWO STAGES
     ========================================================================== */
  updateStage(dt) {
    const s = this.stages[this.stage], p = this.player, m = this.world.maze;
    if (this.finale > 0) return; // the camera is still flying back after "Play again"
    if (!s.started) {
      if (s.id === 'river' && p.x < this.closeUp().to) return; // not there yet
      s.started = true;
      UI.setGoal(s.text.name, s.text.task);
      return;
    }
    if (s.revealed) return;

    s.timer += dt;
    if (s.timer >= CONFIG.NEXT_STEP_AFTER[s.id]) UI.showNext();
    const reach = CONFIG.VIEW_H / 2, end = p.y < reach ? 'top' : p.y > this.world.pxH - reach ? 'bottom' : '';
    if (s.id === 'river' && end && !this.thought[end]) { // walked along the bank as far as you can see
      this.thought[end] = true;
      this.think(this.thought.noBridge ? 'stillNoBridge' : 'noBridge');
    }

    // The button is optional: whoever finds the way alone gets the same answer.
    const found = s.id === 'maze'
      ? p.y > (m.y1 + 1) * TILE + 6 || p.x < (m.x0 - 3) * TILE
      : p.wade >= 1;
    if (found || (UI.nextReady() && Input.pressed('action'))) this.reveal(s);
  },

  /** "Show next step": the camera moves back, and the way that was always there appears. */
  reveal(s = this.stages[this.stage]) {
    if (this.state !== 'play' || !s.started || s.revealed) return;
    s.revealed = true;
    if (s.id === 'river') this.canWade = true;
    UI.hideNext();
    UI.setGoal(s.text.name, s.text.answer, true);
    Sound.reveal();
  },

  /**
   * The river looks deep, so the monkey stops at the edge. Nothing else is in
   * the way: whoever pushes on (a second time, or for two seconds) walks right in.
   */
  updateWading(dt) {
    const p = this.player, wet = this.world.isWater(p.x, p.y - 2);
    p.wade += ((wet ? 2.4 : 0) - p.wade) * Math.min(1, dt * 14);
    if (wet) {
      this.think('wet');
      this.splash -= dt;
      if (p.moving && this.splash <= 0) { Sound.splash(); this.splash = 0.3; }
    }
    if (this.canWade) return;
    if (this.time - this.touchedWater > 0.12) {
      if (this.push) this.hesitated = true;
      this.push = 0;
      return;
    }
    if (!this.push) this.think('noBridge');
    this.push += dt;
    if (this.push > (this.hesitated ? 0.4 : 2)) this.canWade = true;
  },

  /** A short thought over the monkey's head (each one only once). */
  think(key) {
    if (this.thought[key]) return;
    this.thought[key] = true;
    UI.say(STORY.river[key]);
  },

  /** Stepping onto a scroll's stone slab opens it. */
  updateScrolls() {
    const p = this.player, s = this.stages.find((st) => st.zone.contains(p.x, p.y - 2)) || null;
    if (s && s !== this.standingOn) this.readScroll(s);
    this.standingOn = s;
  },

  readScroll(s) {
    const last = s === this.stages[this.stages.length - 1], first = !s.read;
    this.standingOn = s;
    this.player.moving = false;
    UI.hideNext();
    UI.hideSay();
    ScrollPage.show(s.page, last, () => {
      s.read = true;
      if (last) return this.finish();
      if (first) {
        this.stage = 1;
        UI.setGoal('', STORY.path.task);
      }
    });
  },

  /* ==========================================================================
     SHOWING THE WAY
     ========================================================================== */

  /** Where to go now, or null while the player should look around alone. */
  destination() {
    const s = this.stages[this.stage];
    if (s.read) return null;
    if (s.revealed) return { key: s.id, wade: s.id === 'river', tile: [Math.floor(s.zone.cx / TILE), Math.floor(s.zone.cy / TILE)] };
    if (s.id === 'river' && !s.started) return { key: 'bank', wade: false, tile: this.nearBank };
    return null;
  },

  /** The walking route as a row of dots, measured from its end so they stay in place while you walk. */
  updateTrail() {
    const d = this.destination(), p = this.player;
    if (!d) { this.trail = null; this.trailKey = ''; return; }
    const key = [d.key, Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE)].join();
    if (key === this.trailKey) return;
    this.trailKey = key;
    const field = this.fields[d.key] || (this.fields[d.key] = this.world.distanceField([d.tile], d.wade));
    const route = this.world.route(field, p.x, p.y);
    if (!route) { this.trail = null; return; }
    route.reverse();
    const len = [0];
    for (let i = 1; i < route.length; i++) len.push(len[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    const total = len[len.length - 1];
    const at = (dist) => { // the point `dist` pixels before the goal
      let i = 1;
      while (i < len.length - 1 && len[i] < dist) i++;
      const t = clamp((dist - len[i - 1]) / (len[i] - len[i - 1] || 1), 0, 1);
      return [mix(route[i - 1][0], route[i][0], t), mix(route[i - 1][1], route[i][1], t)];
    };
    const dots = [];
    for (let dist = 20; dist < total; dist += 20) dots.push({ at: at(dist), ahead: total - dist });
    this.trail = { key: d.key, total, dots, ahead: total > 24 ? at(Math.max(0, total - 44)) : null };
  },

  /** The golden arrow circles the monkey and turns towards the route. */
  updateArrow(dt) {
    const p = this.player, to = CONFIG.GUIDE_ARROW && this.trail && !ScrollPage.open ? this.trail.ahead : null;
    if (!to) { this.arrow = null; return; }
    const angle = Math.atan2(to[1] - (p.y - 4), to[0] - p.x);
    if (this.arrow === null) { this.arrow = angle; return; }
    const diff = Math.atan2(Math.sin(angle - this.arrow), Math.cos(angle - this.arrow));
    this.arrow += diff * Math.min(1, dt * 10);
  },

  /* ==========================================================================
     CAMERA — a view is a centre (x, y) and a width, in world pixels.
     The height follows from the 16:9 screen.
     ========================================================================== */

  /** On the way to the river the camera moves in from `from` to `to` (world x). */
  closeUp() {
    return { from: this.stages[0].zone.x1 + TILE * 4, to: this.world.river.x - TILE * 6 };
  },

  cameraView() {
    const w = this.world, p = this.player, m = w.maze, ratio = CONFIG.VIEW_W / CONFIG.VIEW_H;
    const [maze, river] = this.stages, shown = (s) => ease(s.since / CONFIG.REVEAL_TIME);

    // the maze fills the screen: nothing to see beside it
    const mw = (m.x1 - m.x0 + 1) * TILE, mh = (m.y1 - m.y0 + 1) * TILE;
    const mazeOnly = { x: m.x0 * TILE + mw / 2, y: m.y0 * TILE + mh / 2 - 3, w: Math.max(mw + TILE * 3, (mh + 4) * ratio) };
    mazeOnly.x = Math.min(mazeOnly.x, p.x + mazeOnly.w / 2 - 14); // lean along if the monkey wanders off to the left
    // the big picture: the world from top to bottom
    const wide = this.keepInside({ x: p.x, y: p.y, w: w.pxH * ratio });
    // close to the monkey
    const close = this.keepInside({ x: p.x + 24, y: p.y - 8, w: CONFIG.VIEW_W });
    // the river from bank to bank, with the scroll behind it
    const across = this.keepInside({ x: w.pxW, y: p.y, w: CONFIG.VIEW_W * 1.7 });
    // the whole journey
    const all = { x: w.pxW / 2, y: w.pxH / 2, w: Math.max(w.pxW, w.pxH * ratio) };

    const c = this.closeUp(), near = ease((p.x - c.from) / (c.to - c.from));
    let v = mixView(mazeOnly, wide, shown(maze));
    v = mixView(v, mixView(close, across, shown(river)), near);
    return mixView(v, all, ease(this.finale));
  },

  keepInside(v) {
    const h = v.w * CONFIG.VIEW_H / CONFIG.VIEW_W, { pxW, pxH } = this.world;
    const keep = (c, size, max) => (size >= max ? max / 2 : clamp(c, size / 2, max - size / 2));
    return { x: keep(v.x, v.w, pxW), y: keep(v.y, h, pxH), w: v.w };
  },

  /* ==========================================================================
     RENDER
     ========================================================================== */
  render() {
    const { ctx, canvas, view: v } = this, W = canvas.width, H = canvas.height;
    const vh = v.w * CONFIG.VIEW_H / CONFIG.VIEW_W, scale = W / v.w;
    const left = v.x - v.w / 2, top = v.y - vh / 2;

    // 1. the visible part of the world at its real size
    const x0 = Math.floor(left), y0 = Math.floor(top);
    const bw = Math.ceil(left + v.w) - x0 + 1, bh = Math.ceil(top + vh) - y0 + 1;
    const buffer = this.sized(this.buffer, bw, bh);
    this.drawWorld(buffer.getContext('2d'), x0, y0, bw, bh);

    // 2. onto the screen
    const sx = left - x0, sy = top - y0, whole = (n) => Math.abs(n - Math.round(n)) < 0.002;
    if (whole(scale) && whole(sx * scale) && whole(sy * scale)) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buffer, sx, sy, v.w, vh, 0, 0, W, H);
    } else if (scale > 1) {
      // between two zoom levels: enlarge in whole steps first, then shrink to fit. Keeps the pixels crisp and even.
      const k = Math.min(this.maxSteps, Math.ceil(scale)), sharp = this.sized(this.sharp, bw * k, bh * k), g = sharp.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(buffer, 0, 0, bw, bh, 0, 0, bw * k, bh * k);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sharp, sx * k, sy * k, v.w * k, vh * k, 0, 0, W, H);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(buffer, sx, sy, v.w, vh, 0, 0, W, H);
    }
    this.drawIndicators(ctx, (x, y) => [(x - left) * scale, (y - top) * scale]);
  },

  /** A canvas that is at least this big. It grows in large steps, because every change of size costs time. */
  sized(canvas, w, h) {
    if (canvas.width < w || canvas.height < h) {
      const step = (now, need) => Math.ceil(Math.max(now, need) / 512) * 512;
      canvas.width = step(canvas.width, w);
      canvas.height = step(canvas.height, h);
    }
    return canvas;
  },

  /** Draw the world with (x0, y0) in the top-left corner of g. */
  drawWorld(g, x0, y0, w, h) {
    const world = this.world;
    const seen = (o, m) => o.x + o.w > x0 - m && o.x < x0 + w + m && o.y + o.h > y0 - m && o.y < y0 + h + m;
    g.fillStyle = '#14161c';
    g.fillRect(0, 0, w, h);
    g.drawImage(world.floor, -x0, -y0);
    if (world.river) world.river.draw(g, x0, y0, w, h, this.time, ease(this.stages[1].since / 1.6));
    for (const f of world.flats) if (seen(f, 0)) f.draw(g, x0, y0, this);
    this.drawTrail(g, x0, y0);

    // shadows first, then everything from back to front
    for (const o of world.objects) {
      if (!o.shadow || !seen(o, 16)) continue;
      const s = o.shadow;
      g.drawImage(shadowSprite(s.rx, s.ry), Math.round(s.x - s.rx - x0), Math.round(s.y - s.ry - y0));
    }
    const people = [this.player, ...this.npcs].sort((a, b) => a.sortY - b.sortY);
    for (const c of people) c.drawShadow(g, x0, y0);
    let i = 0;
    for (const o of world.objects) { // (already sorted)
      while (i < people.length && people[i].sortY < o.sortY) people[i++].draw(g, x0, y0);
      if (seen(o, 0)) o.draw(g, x0, y0, this);
    }
    while (i < people.length) people[i++].draw(g, x0, y0);
    if (y0 < 0) { g.fillStyle = '#14161c'; g.fillRect(0, 0, w, -y0); } // tree tops reach over the edge of the map
    if (this.debug) this.drawDebug(g, x0, y0);
  },

  /** The way to the scroll appears dot by dot, right after the camera has moved out. */
  drawTrail(g, x0, y0) {
    const t = this.trail, s = this.stages[this.stage];
    if (!t || t.key !== s.id || this.state !== 'play') return;
    const grown = ease((s.since - CONFIG.REVEAL_TIME * 0.6) / 1.4) * (t.total + 10), dot = Art.ui.dot;
    for (const d of t.dots) {
      if (d.ahead < 18 || d.ahead > grown) continue;
      g.globalAlpha = 0.72 + 0.28 * Math.sin(d.ahead * 0.05 - this.time * 5); // a wave that runs towards the goal
      g.drawImage(dot, Math.round(d.at[0] - 4 - x0), Math.round(d.at[1] - 4 - y0));
    }
    g.globalAlpha = 1;
  },

  /** Where the bouncing marker points: the exit, the far bank or the next scroll. */
  goalPoint() {
    const s = this.stages[this.stage];
    if (!s.started || s.read) return null;
    if (s.revealed) return [s.zone.cx, s.zone.cy - 26];
    if (s.id === 'river') return [this.farBank.x, this.farBank.y];
    const e = this.world.maze.exit;
    return [e.x * TILE + 8, e.y * TILE - 1];
  },

  /** The arrow and the marker are drawn onto the screen, so they stay big however far the camera is away. */
  drawIndicators(ctx, toScreen) {
    if (this.state !== 'play' || ScrollPage.open) return;
    const unit = this.canvas.width / CONFIG.VIEW_W, zoom = CONFIG.VIEW_W / this.view.w, t = this.time;
    const size = (n) => Math.max(1, Math.round(unit * n)); // whole steps keep the pixels even
    ctx.imageSmoothingEnabled = false;
    const put = (sprite, x, y, k) => ctx.drawImage(sprite, Math.round(x - sprite.width * k / 2), Math.round(y - sprite.height * k / 2), sprite.width * k, sprite.height * k);
    const goal = this.goalPoint();
    if (goal) {
      const [x, y] = toScreen(...goal);
      put(Art.ui.marker, x, y - (10 + Math.sin(t * 4) * 2) * unit, size(1));
    }
    if (this.arrow !== null) {
      const arrows = Art.ui.arrows, n = arrows.length, a = this.arrow;
      const [x, y] = toScreen(this.player.x, this.player.y - 8);
      const r = (7 + 10 * zoom + Math.sin(t * 6) * 1.5) * unit; // gentle "this way!" pulse
      put(arrows[((Math.round((a / (Math.PI * 2)) * n) % n) + n) % n], x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, size(zoom > 0.8 ? 1 : 0.75));
    }
  },

  /** F3 / ` : red = solid, yellow = scroll places, cyan = hitboxes. */
  drawDebug(g, x0, y0) {
    const w = this.world;
    g.fillStyle = 'rgba(255, 40, 40, 0.28)';
    for (let ty = 0; ty < w.h; ty++) for (let tx = 0; tx < w.w; tx++) {
      if (w.solid[ty][tx]) g.fillRect(tx * TILE - x0, ty * TILE - y0, TILE, TILE);
    }
    g.fillStyle = 'rgba(255, 211, 77, 0.4)';
    for (const z of Object.values(w.zones)) for (const [x, y] of z.tiles) g.fillRect(x * TILE - x0, y * TILE - y0, TILE, TILE);
    g.strokeStyle = '#00ffff';
    for (const c of [this.player, ...this.npcs]) {
      const b = c.box();
      g.strokeRect(b.x0 - x0 + 0.5, b.y0 - y0 + 0.5, b.x1 - b.x0 - 1, b.y1 - b.y0 - 1);
    }
  },
};

window.addEventListener('load', () => Game.init());
