/* ==========================================================================
   WORLD — turns the letter map (map.js) into ground, river, objects,
   collision, the two scroll places and walking routes.
   ========================================================================== */

const GROUND_CHARS = {
  '.': 'grass', ',': 'flowers', '"': 'tall', m: 'mushrooms',
  '=': 'path', ':': 'dirt', '~': 'water', '#': 'cliff', '%': 'stairs',
};
const PROP_CHARS = {
  H: 'hedge', T: 'tree', Y: 'pine', o: 'bush', r: 'rock', t: 'stump',
  f: 'fence', l: 'lamp', u: 'barrel', k: 'crate',
};
const PATHISH = ['path', 'dirt', 'stairs'];

/** Pixel-art ellipse used as a soft shadow under things. */
const _shadowCache = {};
function shadowSprite(rx, ry) {
  const key = rx + 'x' + ry;
  if (_shadowCache[key]) return _shadowCache[key];
  const c = makeCanvas(rx * 2, ry * 2), g = c.getContext('2d');
  g.fillStyle = 'rgba(20, 40, 20, 0.22)';
  for (let y = 0; y < ry * 2; y++) {
    const dy = (y + 0.5 - ry) / ry;
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
    g.fillRect(rx - half, y, half * 2, 1);
  }
  return (_shadowCache[key] = c);
}

class World {
  constructor(rows, objectDefs, npcDefs) {
    const width = Math.max(...rows.map((r) => r.length));
    rows.forEach((r, i) => {
      if (r.length !== width) console.warn(`map.js: row ${i} is ${r.length} wide (expected ${width}) — padding with grass.`);
    });
    this.rows = rows.map((r) => r.padEnd(width, '.'));
    this.w = width;
    this.h = rows.length;
    this.pxW = this.w * TILE;
    this.pxH = this.h * TILE;

    this.ground = [];      // [y][x] ground type name
    this.solid = [];       // [y][x] true = blocked (the river is handled by the game)
    this.objects = [];     // static things drawn in the world (y-sorted)
    this.flats = [];       // things lying flat on the ground (drawn first)
    this.zones = {};       // '1', '2' → the place of each scroll
    this.npcSpawns = [];   // { id, x, y }
    this.maze = null;      // { x0, y0, x1, y1, exit } in tiles
    this.playerStart = { x: this.pxW / 2, y: this.pxH / 2 };

    this.parse(objectDefs || {}, npcDefs || {});
    this.objects.sort((a, b) => a.sortY - b.sortY);
    const mask = waterMask(this);
    this.floor = renderGround(this, mask);
    this.river = renderRiver(this, mask);
  }

  charAt(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '';
    return this.rows[y][x];
  }

  /** Ground under a non-ground tile, guessed from its neighbours. */
  inferGround(x, y, preferPath) {
    const counts = {};
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const t = GROUND_CHARS[this.charAt(x + dx, y + dy)];
      if (t) counts[t] = (counts[t] || 0) + 1;
    }
    if (preferPath) for (const t of PATHISH) if (counts[t]) return t;
    let best = null;
    for (const t of ['grass', 'flowers', 'tall', 'mushrooms']) if (counts[t] && (!best || counts[t] > counts[best])) best = t;
    if (best) return best;
    for (const t of PATHISH) if (counts[t]) return t;
    return 'grass';
  }

  parse(objectDefs, npcDefs) {
    const { w, h } = this;
    const seen = new Set();
    for (let y = 0; y < h; y++) {
      this.ground.push([]);
      this.solid.push([]);
      for (let x = 0; x < w; x++) {
        const ch = this.rows[y][x];
        const ground = GROUND_CHARS[ch]
          || (ch === 'H' || /[0-9]/.test(ch) ? 'dirt' : this.inferGround(x, y, ch === '@' || !!npcDefs[ch]));
        this.ground[y].push(ground);
        // the river leaves the map at the top and bottom: stop there
        this.solid[y].push(ground === 'cliff' || (ground === 'water' && (y < 2 || y >= h - 2)));
      }
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = this.rows[y][x];
        if (GROUND_CHARS[ch]) continue;
        const px = x * TILE, py = y * TILE;

        if (ch === '@') {
          this.playerStart = { x: px + 8, y: py + 11 };
        } else if (/[0-9]/.test(ch)) {
          const z = this.zones[ch] || (this.zones[ch] = { tiles: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
          z.tiles.push([x, y]);
          z.x0 = Math.min(z.x0, px); z.y0 = Math.min(z.y0, py);
          z.x1 = Math.max(z.x1, px + TILE); z.y1 = Math.max(z.y1, py + TILE);
        } else if (npcDefs[ch]) {
          this.npcSpawns.push({ id: npcDefs[ch], x: px + 8, y: py + 14 });
        } else if (PROP_CHARS[ch]) {
          this.addProp(PROP_CHARS[ch], x, y);
        } else if (objectDefs[ch]) {
          if (seen.has(x + ',' + y)) continue;
          this.addObject(objectDefs[ch], this.floodBox(x, y, ch, seen));
        } else {
          console.warn(`map.js: unknown map letter "${ch}" at column ${x}, row ${y}`);
        }
      }
    }

    for (const [marker, z] of Object.entries(this.zones)) {
      z.cx = (z.x0 + z.x1) / 2;
      z.cy = (z.y0 + z.y1) / 2;
      z.contains = (px, py) => this.charAt(Math.floor(px / TILE), Math.floor(py / TILE)) === marker;
      this.addScroll(marker, z);
    }
    // the maze: the box around all hedges, and the gap in its right wall
    if (this.maze) {
      const m = this.maze;
      for (let y = m.y0; y <= m.y1; y++) if (this.charAt(m.x1, y) !== 'H') m.exit = { x: m.x1, y };
    }
  }

  /** Bounding box of a connected block of the same letter. */
  floodBox(sx, sy, ch, seen) {
    const stack = [[sx, sy]];
    let x0 = sx, y0 = sy, x1 = sx, y1 = sy;
    seen.add(sx + ',' + sy);
    while (stack.length) {
      const [x, y] = stack.pop();
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        if (!seen.has(key) && this.charAt(nx, ny) === ch) { seen.add(key); stack.push([nx, ny]); }
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  block(x, y, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (j >= 0 && i >= 0 && j < this.h && i < this.w) this.solid[j][i] = true;
    }
  }

  /** Add a static sprite object. (sx, sy) = top-left in world pixels. */
  addSprite(sprite, sx, sy, sortY, extra = {}) {
    const obj = Object.assign({
      sprite, x: sx, y: sy, w: sprite.width, h: sprite.height, sortY,
      draw(ctx, camX, camY) { ctx.drawImage(this.sprite, this.x - camX, this.y - camY); },
    }, extra);
    this.objects.push(obj);
    return obj;
  }

  addProp(kind, x, y) {
    const px = x * TILE, py = y * TILE;
    const pick = (arr) => arr[Math.floor(hash(x, y, 5) * arr.length)];
    this.block(x, y);
    switch (kind) {
      case 'hedge': {
        const m = this.maze || (this.maze = { x0: x, y0: y, x1: x, y1: y, exit: null });
        m.x0 = Math.min(m.x0, x); m.x1 = Math.max(m.x1, x); m.y1 = Math.max(m.y1, y);
        this.addSprite(drawHedge(x, y, (dx, dy) => this.charAt(x + dx, y + dy) === 'H'), px, py - HEDGE_LIFT, py + 15);
        break;
      }
      case 'tree':
        this.addSprite(pick(Art.props.tree), px - 8, py - 24, py + 15, { shadow: { x: px + 8, y: py + 14, rx: 11, ry: 4 } });
        break;
      case 'pine':
        this.addSprite(pick(Art.props.pine), px, py - 16, py + 15, { shadow: { x: px + 8, y: py + 14, rx: 6, ry: 3 } });
        break;
      case 'bush':
        this.addSprite(pick(Art.props.bush), px, py + 1, py + 14, { shadow: { x: px + 8, y: py + 14, rx: 7, ry: 2 } });
        break;
      case 'rock':
        this.addSprite(pick(Art.props.rock), px, py + 3, py + 13, { shadow: { x: px + 8, y: py + 14, rx: 7, ry: 2 } });
        break;
      case 'stump':
        this.addSprite(Art.props.stump, px, py + 2, py + 14);
        break;
      case 'barrel':
        this.addSprite(Art.props.barrel, px + 2, py + 1, py + 14, { shadow: { x: px + 8, y: py + 15, rx: 6, ry: 2 } });
        break;
      case 'crate':
        this.addSprite(Art.props.crate, px + 1, py + 2, py + 14, { shadow: { x: px + 8, y: py + 15, rx: 7, ry: 2 } });
        break;
      case 'lamp':
        this.addSprite(Art.props.lamp, px, py - 16, py + 15, { shadow: { x: px + 8, y: py + 15, rx: 5, ry: 2 } });
        break;
      case 'fence': {
        const f = (dx, dy) => this.charAt(x + dx, y + dy) === 'f';
        const mask = (f(0, -1) ? 1 : 0) | (f(1, 0) ? 2 : 0) | (f(0, 1) ? 4 : 0) | (f(-1, 0) ? 8 : 0);
        this.addSprite(Art.props.fence[mask], px, py, py + 13);
        break;
      }
    }
  }

  addObject(def, box) {
    const px = box.x * TILE, py = box.y * TILE;
    const bottom = (box.y + box.h) * TILE;
    this.block(box.x, box.y, box.w, box.h);
    switch (def.type) {
      case 'house':
        this.addSprite(Art.house(box.w, box.h, def), px, py, bottom - 1, { shadow: { x: px + box.w * 8, y: bottom - 1, rx: box.w * 8, ry: 3 } });
        break;
      case 'bench':
        this.addSprite(Art.props.bench, px, py, py + 14);
        break;
      case 'well':
        this.addSprite(Art.props.well, px, py, py + 31, { shadow: { x: px + 16, y: py + 31, rx: 14, ry: 2 } });
        break;
      default:
        console.warn('map.js: unknown object type', def.type);
    }
  }

  /** A scroll floating over a round stone slab. It glows until it has been read. */
  addScroll(marker, z) {
    const { slab, slabRing, glow, scroll } = Art.props;
    const left = Math.round(z.cx - slab.width / 2), top = Math.round(z.cy - 17);
    this.flats.push({
      x: left, y: top, w: slab.width, h: slab.height,
      draw(ctx, camX, camY, game) {
        ctx.drawImage(slab, left - camX, top - camY);
        if (game.hasRead(marker)) return;
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(game.time * 3);
        ctx.drawImage(slabRing, left - camX, top - camY);
        ctx.globalAlpha = 1;
      },
    });
    this.addSprite(scroll, Math.round(z.cx - scroll.width / 2), Math.round(z.cy - 22), z.cy + 4, {
      shadow: { x: z.cx, y: z.cy + 4, rx: 11, ry: 3 },
      draw(ctx, camX, camY, game) {
        const read = game.hasRead(marker);
        const lift = read ? 2 : Math.round(Math.sin(game.time * 2.4) * 2) - 2;
        if (!read) {
          ctx.globalAlpha = 0.75 + 0.25 * Math.sin(game.time * 3);
          ctx.drawImage(glow, this.x + this.w / 2 - glow.width / 2 - camX, this.y + this.h / 2 - glow.height / 2 + lift - camY);
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(this.sprite, this.x - camX, this.y + lift - camY);
      },
    });
  }

  isSolidTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return true;
    return this.solid[ty][tx];
  }

  isWater(px, py) {
    const row = this.ground[Math.floor(py / TILE)];
    return !!row && row[Math.floor(px / TILE)] === 'water';
  }

  /** Does a pixel box (x0,y0 inclusive → x1,y1 exclusive) touch a tile for which test(tx, ty) is true? */
  boxTouches(b, test) {
    for (let ty = Math.floor(b.y0 / TILE); ty <= Math.floor((b.y1 - 1) / TILE); ty++) {
      for (let tx = Math.floor(b.x0 / TILE); tx <= Math.floor((b.x1 - 1) / TILE); tx++) if (test(tx, ty)) return true;
    }
    return false;
  }

  /* ---------- finding the way ---------- */

  /**
   * Walking distance from every tile to the nearest goal tile (Infinity = no way).
   * goals: [[tx, ty], ...]   wade: may the route go through the river?
   * Paths count a little less than grass, so routes like to follow the road.
   */
  distanceField(goals, wade) {
    const { w, h } = this;
    const open = (x, y) => !this.isSolidTile(x, y) && (wade || this.ground[y][x] !== 'water')
      && !this.npcSpawns.some((n) => Math.floor(n.x / TILE) === x && Math.floor(n.y / TILE) === y);
    const cost = (x, y) => (PATHISH.includes(this.ground[y][x]) ? 0.7 : 1);
    const dist = new Float32Array(w * h).fill(Infinity);
    const queue = [];
    for (const [x, y] of goals) { dist[y * w + x] = 0; queue.push([x, y]); }
    for (let q = 0; q < queue.length; q++) {
      const [x, y] = queue[q], here = dist[y * w + x];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || !open(nx, ny)) continue;
        if (dx && dy && (!open(nx, y) || !open(x, ny))) continue; // don't cut corners
        const d = here + (dx && dy ? Math.SQRT2 : 1) * (cost(x, y) + cost(nx, ny)) / 2;
        if (d < dist[ny * w + nx] - 1e-4) { dist[ny * w + nx] = d; queue.push([nx, ny]); }
      }
    }
    return dist;
  }

  /** The route from a world pixel to the goal of a distance field: a smooth list of points, or null. */
  route(field, px, py) {
    const { w } = this;
    let tx = Math.floor(px / TILE), ty = Math.floor((py - 2) / TILE);
    if (this.isSolidTile(tx, ty) || field[ty * w + tx] === Infinity) return null;
    let pts = [[px, py - 4]];
    while (field[ty * w + tx] > 0) {
      let best = Infinity, bx = tx, by = ty;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx, ny = ty + dy;
        if ((!dx && !dy) || this.isSolidTile(nx, ny) || field[ny * w + nx] >= field[ty * w + tx]) continue;
        if (dx && dy && (field[ty * w + nx] === Infinity || field[ny * w + tx] === Infinity)) continue;
        // steepest way down
        const score = (field[ny * w + nx] - field[ty * w + tx]) / (dx && dy ? Math.SQRT2 : 1);
        if (score < best) { best = score; bx = nx; by = ny; }
      }
      if (bx === tx && by === ty) break;
      tx = bx; ty = by;
      pts.push([tx * TILE + 8, ty * TILE + 7]);
    }
    // round the corners (cut each one twice)
    for (let k = 0; k < 2 && pts.length > 2; k++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }
}
