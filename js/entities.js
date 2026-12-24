/* ==========================================================================
   ENTITIES — the player (monkey) and the people in the world (Prof. Lerwen).
   Positions (x, y) are the character's FEET, in world pixels.
   ========================================================================== */

/** Flat ring on the water, r pixels wide to each side. */
const _rings = {};
function ringSprite(r) {
  if (_rings[r]) return _rings[r];
  const ry = Math.round(r * 0.42), c = makeCanvas(r * 2 + 1, ry * 2 + 1), g = c.getContext('2d');
  g.fillStyle = '#f2fbff';
  for (let a = 0; a < 360; a += 3) {
    g.fillRect(Math.round(r + Math.cos(a * Math.PI / 180) * r), Math.round(ry + Math.sin(a * Math.PI / 180) * ry), 1, 1);
  }
  return (_rings[r] = c);
}

class Character {
  constructor({ x, y, sprite, dir = 'down' }) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.sprite = sprite;   // from Art.character(...)
    this.dir = dir;
    this.moving = false;
    this.anim = 0;          // walk animation clock
    this.breath = Math.random() * 10;
    this.wade = 0;          // how many pixels of the feet are under water
  }

  get sortY() { return this.y; }

  /** Collision box around the feet (x0, y0 inclusive → x1, y1 exclusive). */
  box(x = this.x, y = this.y) {
    return { x0: x - 5, y0: y - 6, x1: x + 5, y1: y };
  }

  faceToward(other) {
    const dx = other.x - this.x, dy = other.y - this.y;
    if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
    else this.dir = dy > 0 ? 'down' : 'up';
  }

  currentFrame() {
    const frames = this.sprite.frames[this.dir];
    if (!this.moving) return frames[0];
    return frames[[1, 0, 2, 0][Math.floor(this.anim) % 4]];
  }

  drawShadow(ctx, camX, camY) {
    if (this.wade >= 1) return;
    ctx.drawImage(shadowSprite(6, 2), this.x - 6 - camX, this.y - 3 - camY);
  }

  draw(ctx, camX, camY) {
    const f = this.currentFrame();
    const X = this.x - f.width / 2 - camX, Y = this.y - f.height - camY;
    if (this.wade >= 1) { this.drawWading(ctx, f, X, Y); return; }
    // gentle "breathing" while standing: upper body moves 1px, feet stay put
    const bob = !this.moving && Math.floor(this.breath * 1.5) % 2 === 1 ? -1 : 0;
    if (!bob) { ctx.drawImage(f, X, Y); return; }
    const split = f.height - 4;
    ctx.drawImage(f, 0, split, f.width, f.height - split, X, Y + split, f.width, f.height - split);
    ctx.drawImage(f, 0, 0, f.width, split, X, Y + bob, f.width, split);
    ctx.drawImage(f, 0, split - 1, f.width, 1, X, Y + split - 1, f.width, 1);
  }

  /** Standing in ankle-deep water: the feet are hidden and rings spread around the legs. */
  drawWading(ctx, f, X, Y) {
    const cx = X + f.width / 2, cy = Y + f.height - 2, sunk = Math.round(this.wade);
    for (const k of [0, 0.5]) {
      const t = (this.breath * (this.moving ? 1.6 : 0.8) + k) % 1, ring = ringSprite(6 + Math.floor(t * 7));
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.drawImage(ring, Math.round(cx - ring.width / 2), Math.round(cy - ring.height / 2));
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(f, 0, 0, f.width, f.height - sunk, X, Y + sunk, f.width, f.height - sunk);
    ctx.fillStyle = 'rgba(242, 251, 255, 0.9)'; // where the water touches the legs
    ctx.fillRect(cx - 5, Y + f.height - 1, 10, 1);
  }
}

class Player extends Character {
  constructor(opts) {
    super(opts);
    this.rx = 0; // sub-pixel movement remainders
    this.ry = 0;
  }

  /**
   * collides(x, y) → true if the player's box at (x, y) would hit something.
   * pace: 1 = normal speed
   */
  update(dt, collides, pace = 1) {
    this.breath += dt;
    const { x: ax, y: ay } = Input.axis();
    this.moving = ax !== 0 || ay !== 0;
    if (!this.moving) {
      this.anim = 0;
      this.rx = this.ry = 0;
      return;
    }
    // facing: horizontal wins only if no vertical input, or we were already facing that way
    if (ax && !ay) this.dir = ax > 0 ? 'right' : 'left';
    else if (ay && !ax) this.dir = ay > 0 ? 'down' : 'up';
    else {
      const h = ax > 0 ? 'right' : 'left', v = ay > 0 ? 'down' : 'up';
      if (this.dir !== h && this.dir !== v) this.dir = v;
    }
    const running = Input.held('run');
    const speed = CONFIG.PLAYER_SPEED * pace * (running ? CONFIG.RUN_MULTIPLIER : 1) * (ax && ay ? Math.SQRT1_2 : 1);
    this.anim += dt * (running ? 12 : 8);
    this.rx += ax * speed * dt;
    this.ry += ay * speed * dt;
    const sx = Math.trunc(this.rx), sy = Math.trunc(this.ry);
    this.rx -= sx;
    this.ry -= sy;
    this.step(sx, 0, ay === 0, collides);
    this.step(0, sy, ax === 0, collides);
  }

  /** Move pixel by pixel; when blocked, slide around corners (nudge). */
  step(dx, dy, canNudge, collides) {
    const n = Math.abs(dx || dy), sx = Math.sign(dx), sy = Math.sign(dy);
    for (let i = 0; i < n; i++) {
      if (!collides(this.x + sx, this.y + sy)) { this.x += sx; this.y += sy; continue; }
      this.rx = sx ? 0 : this.rx;
      this.ry = sy ? 0 : this.ry;
      if (!canNudge) break;
      // look for an opening within 6px to the side and drift toward it
      for (let k = 1; k <= 6; k++) {
        if (sx) {
          if (!collides(this.x + sx, this.y - k) && !collides(this.x, this.y - 1)) { this.y -= 1; break; }
          if (!collides(this.x + sx, this.y + k) && !collides(this.x, this.y + 1)) { this.y += 1; break; }
        } else {
          if (!collides(this.x - k, this.y + sy) && !collides(this.x - 1, this.y)) { this.x -= 1; break; }
          if (!collides(this.x + k, this.y + sy) && !collides(this.x + 1, this.y)) { this.x += 1; break; }
        }
      }
      break;
    }
  }
}

class NPC extends Character {
  constructor(opts) {
    super(opts);
    this.name = opts.name || '';
    this.homeDir = opts.dir || 'down';
  }

  update(dt, player) {
    this.breath += dt;
    // turn to look at the player when they come close
    const dx = player.x - this.x, dy = player.y - this.y;
    if (dx * dx + dy * dy < 120 * 120) this.faceToward(player);
    else this.dir = this.homeDir;
  }
}
