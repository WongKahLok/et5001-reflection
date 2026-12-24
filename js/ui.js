/* ==========================================================================
   UI — everything drawn with HTML on top of the game canvas: the task line,
   the "Show next step" button, thoughts, name tags, the open scroll, the
   title, the ending and the touch pad.
   ========================================================================== */
const UI = {
  touchMode: false,

  init(game) {
    this.game = game;
    const $ = (id) => document.getElementById(id);
    this.gameEl = $('game');
    this.goal = $('goal');
    this.goalName = this.goal.querySelector('.goal-name');
    this.goalText = this.goal.querySelector('.goal-text');
    this.next = $('next');
    this.sayEl = $('say');
    this.tags = $('tags');
    this.titleEl = $('title-screen');
    this.endingEl = $('ending-screen');
    this.soundBtn = $('btn-sound');
    this.debugEl = $('debug');
    this.touch = $('touch');

    document.title = STORY.title;
    this.titleEl.querySelector('.title').textContent = STORY.title;
    this.titleEl.querySelector('.subtitle').textContent = STORY.subtitle || '';
    this.cast = [...this.titleEl.querySelectorAll('.cast canvas')];
    this.next.querySelector('.next-ask').textContent = STORY.nextStep.question;
    this.next.querySelector('.next-label').textContent = STORY.nextStep.button;
    this.endingEl.querySelector('.end-title').textContent = STORY.ending.title;
    this.endingEl.querySelector('.end-text').textContent = STORY.ending.text;
    this.endingEl.querySelector('.end-again').textContent = STORY.ending.again;

    this.titleEl.addEventListener('pointerdown', () => game.startGame());
    this.next.addEventListener('click', () => { this.next.blur(); game.reveal(); });
    this.endingEl.querySelector('.end-again').addEventListener('click', () => game.restart());
    this.soundBtn.addEventListener('click', () => { this.setMuted(Sound.toggleMute()); this.soundBtn.blur(); });
    this.setMuted(Sound.muted);
    this.buildTags();
    this.setupTouch();
    this.startHint();
  },

  /** Called once per frame, after the camera has moved. */
  update(dt) {
    const g = this.game;
    this.gameEl.classList.toggle('reading', ScrollPage.open);
    this.updateTags();
    if (this.sayLeft > 0) {
      this.sayLeft -= dt;
      if (this.sayLeft <= 0) this.hideSay();
      else this.placeSay();
    }
    this.debugEl.classList.toggle('hidden', !g.debug);
    if (g.debug) {
      const p = g.player;
      this.debugEl.textContent = `${g.state} · stage ${g.stage + 1} · tile ${Math.floor(p.x / TILE)}, ${Math.floor((p.y - 2) / TILE)} · zoom ${(CONFIG.VIEW_W / g.view.w).toFixed(2)} · ${Math.round(g.fps)} fps`;
    }
  },

  /** A point in the world → where it is on the screen, as fractions 0..1. */
  toScreen(x, y) {
    const v = this.game.view, h = v.w * CONFIG.VIEW_H / CONFIG.VIEW_W;
    return [(x - v.x) / v.w + 0.5, (y - v.y) / h + 0.5];
  },

  /* ---------- the task line at the top ---------- */
  setGoal(name, text, answer = false) {
    this.goal.classList.toggle('hidden', !text);
    this.goalName.textContent = name;
    this.goalText.textContent = text;
    this.goal.classList.toggle('answer', answer);
    this.goal.classList.remove('drop');
    void this.goal.offsetWidth; // restart the animation
    this.goal.classList.add('drop');
  },

  /* ---------- "Show next step" ---------- */
  showNext() {
    if (!this.next.classList.contains('hidden')) return;
    this.next.classList.remove('hidden');
    this.nextSince = this.game.time;
    Sound.appear();
  },
  hideNext() { this.next.classList.add('hidden'); },
  /** Visible, and long enough that a key press is meant for it. */
  nextReady() { return !this.next.classList.contains('hidden') && this.game.time - this.nextSince > 0.5; },

  /* ---------- a short thought over the monkey's head ---------- */
  say(text) {
    if (!text) return;
    this.sayEl.querySelector('span').textContent = text;
    this.sayEl.classList.remove('hidden');
    this.sayLeft = 2 + text.length * 0.05;
    this.placeSay();
  },
  hideSay() { this.sayLeft = 0; this.sayEl.classList.add('hidden'); },
  placeSay() {
    const p = this.game.player, W = this.gameEl.clientWidth, H = this.gameEl.clientHeight, el = this.sayEl;
    const [fx, fy] = this.toScreen(p.x, p.y - p.sprite.h - 2);
    const half = el.offsetWidth / 2, x = fx * W, margin = W * 0.01;
    const left = clamp(x, half + margin, W - half - margin); // stay on the screen, but point at the monkey
    el.style.left = left + 'px';
    el.style.top = Math.max(el.offsetHeight + H * 0.1, fy * H) + 'px';
    el.style.setProperty('--tail', clamp(x - left, -half * 0.8, half * 0.8) + 'px');
  },

  /* ---------- little name tags in the world ---------- */
  buildTags() {
    this.tags.innerHTML = '';
    const tag = (text, cls) => {
      const el = document.createElement('div');
      el.className = 'tag hidden ' + cls;
      el.textContent = text;
      this.tags.appendChild(el);
      return el;
    };
    this.exitTag = tag(STORY.maze.exit || '', 'exit');
    this.nameTags = this.game.world.npcSpawns.map((n) => tag((STORY.characters[n.id] || {}).name || '', 'name'));
  },
  updateTags() {
    const g = this.game, playing = g.state === 'play' && !ScrollPage.open, e = g.world.maze.exit;
    const put = (el, show, x, y) => {
      const [fx, fy] = this.toScreen(x, y);
      el.classList.toggle('hidden', !show || !el.textContent || fx < 0 || fx > 1 || fy < 0 || fy > 1);
      el.style.left = fx * 100 + '%';
      el.style.top = fy * 100 + '%';
    };
    const [maze, river] = g.stages;
    put(this.exitTag, playing && maze.started && !maze.revealed, e.x * TILE + 8, e.y * TILE - 22);
    g.npcs.forEach((n, i) => put(this.nameTags[i], playing && river.started, n.x, n.y - n.sprite.h - 3));
  },

  /* ---------- title & ending ---------- */
  startHint() { this.titleEl.querySelector('.blink').textContent = this.touchMode ? STORY.start.touch : STORY.start.keys; },
  showTitle() { this.titleEl.classList.remove('hidden'); },
  hideTitle() { this.titleEl.classList.add('away'); },

  /** Animate the little cast on the title screen. */
  drawCast(time) {
    const cast = [STORY.characters[STORY.player], STORY.characters.lerwen];
    this.cast.forEach((cv, i) => {
      const art = Art.character(cast[i].sprite, cast[i].colors);
      if (cv.width !== art.w || cv.height !== art.h) { cv.width = art.w; cv.height = art.h; }
      const g = cv.getContext('2d');
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(art.frames.down[[1, 0, 2, 0][Math.floor(time * 6 + i * 2) % 4]], 0, 0);
    });
  },

  showEnding() {
    this.setGoal('', '');
    this.hideNext();
    this.hideSay();
    this.endingEl.classList.remove('hidden');
  },
  hideEnding() { this.endingEl.classList.add('hidden'); },

  setMuted(muted) {
    this.soundBtn.classList.toggle('muted', muted);
    this.soundBtn.title = muted ? 'Sound is off (M)' : 'Sound is on (M)';
  },

  /* ---------- touch pad ---------- */
  setupTouch() {
    const show = () => {
      this.touchMode = true;
      this.touch.classList.remove('hidden');
      this.gameEl.classList.add('touch-mode');
      this.startHint();
    };
    if (matchMedia('(pointer: coarse)').matches) show();
    addEventListener('touchstart', show, { once: true, passive: true });

    // one pad, direction from where the finger is (slide + diagonals)
    const pad = this.touch.querySelector('.dpad');
    let finger = null;
    const dirsOf = (e) => {
      const r = pad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dead = r.width * 0.12, out = [];
      if (Math.abs(dx) > dead && Math.abs(dx) > Math.abs(dy) * 0.5) out.push(dx > 0 ? 'right' : 'left');
      if (Math.abs(dy) > dead && Math.abs(dy) > Math.abs(dx) * 0.5) out.push(dy > 0 ? 'down' : 'up');
      return out;
    };
    const apply = (dirs) => {
      for (const d of ['up', 'down', 'left', 'right']) {
        if (dirs.includes(d)) { if (!Input.held(d)) Input.press(d); } else Input.release(d);
      }
      pad.dataset.dir = dirs.join('-');
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      finger = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      apply(dirsOf(e));
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === finger) apply(dirsOf(e)); });
    /** Let go of the pad, even if the finger is still on it. */
    this.releasePad = () => { finger = null; apply([]); };
    const end = (e) => { if (e.pointerId === finger) this.releasePad(); };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  },
};

const ScrollPage = {
  open: false,
  unrolled: 0, // 0 = rolled up, 1 = flat

  init(game) {
    this.game = game;
    const el = (this.el = document.getElementById('scroll'));
    this.titleEl = el.querySelector('.scr-title');
    this.text = el.querySelector('.scr-text');
    this.body = el.querySelector('.scr-body');
    this.hint = el.querySelector('.scr-hint');
    // a tap counts only if it also began on the open scroll (not on the touch pad that was there before)
    el.addEventListener('pointerdown', () => { this.tapped = this.ready(); });
    el.addEventListener('click', () => { if (this.tapped) this.goOn(); });
    this.text.addEventListener('scroll', () => this.refreshHint());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.open && this.fitText());
  },

  /** entry = { title, text }.  last = this is the end of the game.  onClose runs when it rolls up. */
  show(entry, last, onClose) {
    this.titleEl.textContent = (entry && entry.title) || '';
    this.body.innerHTML = reflectionHTML(entry && entry.text);
    this.last = last;
    this.onClose = onClose;
    this.tapped = false;
    this.open = true;
    this.openedAt = this.game.time;
    this.el.classList.remove('hidden', 'ready');
    this.fitText();
    this.text.scrollTop = 0;
    void this.el.offsetWidth; // (lets the background and the text fade in)
    this.el.classList.add('open');
    Input.clear();
    UI.releasePad();
    Sound.unroll();
  },

  /** Unroll or roll up a little further. Paper and rods follow the same number, so they always stay together. */
  animate(dt) {
    const goal = this.open ? 1 : 0;
    if (this.unrolled === goal) return;
    this.unrolled = clamp(this.unrolled + (goal ? dt / 0.8 : -dt / 0.45), 0, 1);
    this.el.style.setProperty('--open', ease(this.unrolled).toFixed(4));
    if (!this.unrolled) this.el.classList.add('hidden');
  },

  /** Make the letters as big as the scroll allows. */
  fitText() {
    const u = parseFloat(getComputedStyle(UI.gameEl).getPropertyValue('--u')) || 3, box = this.text;
    let size = 9;
    box.classList.remove('long');
    do {
      size -= 0.25;
      box.style.fontSize = Math.max(12, size * u) + 'px';
    } while (box.scrollHeight > box.clientHeight && size * u > 12 && size > 5);
    box.classList.toggle('long', box.scrollHeight > box.clientHeight); // still too long: let the reader scroll
    this.refreshHint();
  },

  more() { return this.text.scrollTop + this.text.clientHeight < this.text.scrollHeight - 4; },

  refreshHint() {
    const t = STORY.scroll;
    this.hint.textContent = this.more() ? t.more
      : this.last ? (UI.touchMode ? t.lastTouch : t.lastKeys) : (UI.touchMode ? t.touch : t.keys);
  },

  /** Ignore keys for a moment: they may still be meant for the walk up to the scroll. */
  ready() { return this.game.time - this.openedAt > 1.2; },

  update(dt) {
    this.el.classList.toggle('ready', this.ready());
    const long = this.text.classList.contains('long'), more = this.more();
    if (long) { // up and down move a long text …
      const dir = (Input.held('down') ? 1 : 0) - (Input.held('up') ? 1 : 0);
      if (dir) this.text.scrollTop += dir * this.text.clientHeight * 1.1 * dt;
      if (Input.pressed('up') || (Input.pressed('down') && more)) return;
    }
    if (Input.moved() || Input.pressed('action') || Input.pressed('cancel')) this.goOn(); // … any other key goes on
  },

  goOn() {
    if (!this.open || !this.ready()) return;
    if (this.more() && !Input.pressed('cancel')) { // first to the end of a long text (Esc closes it at once)
      this.text.scrollBy({ top: this.text.clientHeight * 0.8, behavior: 'smooth' });
      return;
    }
    this.open = false;
    this.el.classList.remove('open', 'ready');
    Sound.rollUp();
    this.onClose();
  },
};

/** Reflection text → HTML: blank line = new paragraph, "- " bullets, **bold**, *italics*. */
function reflectionHTML(text) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(?=\S)(.+?)\*/g, '<em>$1</em>');
  let html = '', para = [], list = [];
  const flush = () => {
    if (para.length) html += '<p>' + para.map(inline).join('<br>') + '</p>';
    if (list.length) html += '<ul>' + list.map((t) => '<li>' + inline(t) + '</li>').join('') + '</ul>';
    para = [];
    list = [];
  };
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim(), bullet = line.match(/^[-*•]\s+(.*)/);
    if (!line) flush();
    else if (bullet) { if (para.length) flush(); list.push(bullet[1]); }
    else { if (list.length) flush(); para.push(line); }
  }
  flush();
  return html;
}
