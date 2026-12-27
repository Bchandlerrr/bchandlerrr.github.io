// One Duck: the room and the duck's physics. No drawing, no DOM, no randomness,
// so the same room always gives the same walk (needed to replay a stranger's room).
(function (root) {
  const W = 800, H = 960, R = 34, DT = 1 / 120, G = 1400, WALK = 125, SPRING = 15;
  const room = {
    floor: 900,
    entry: { x: 0, w: 130, y: 430 },
    exit: { x: 670, w: 130, y: 330 },
    door: 155,
    cabinet: { x: 345, y: 650, w: 130, h: 250 },
  };
  const rad = (d) => (d * Math.PI) / 180;
  // Browsers may round Math.sin, Math.cos and Math.hypot differently in the last digit, and one digit
  // is enough to send a bouncing duck somewhere else. These use only + - * / and sqrt, which every
  // device computes identically, so a friend's phone replays exactly the walk you saw.
  const len = (x, y) => Math.sqrt(x * x + y * y);
  function sin(a) {
    while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    if (a > Math.PI / 2) a = Math.PI - a; else if (a < -Math.PI / 2) a = -Math.PI - a;
    let t = a, sum = a; for (let n = 1; n < 11; n++) { t *= (-a * a) / (2 * n * (2 * n + 1)); sum += t; } return sum;
  }
  const cos = (a) => sin(a + Math.PI / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // n: how many are in the box. angles: what a tap cycles through (degrees).
  const KINDS = {
    plank: { name: 'Plank', n: 2, half: 70, angles: [0, 15, 30, 45, -45, -30, -15], start: 0 },
    seesaw: { name: 'Seesaw', n: 1, half: 100, angles: [-22, 22], start: -22 },
    trampoline: { name: 'Bouncer', n: 2, half: 58, angles: [0, 15, 30, -30, -15], start: 0 },
    fan: { name: 'Fan', n: 2, half: 34, angles: [0, 45, 90, 135, 180, 225, 270, 315], start: 0 },
    toaster: { name: 'Toaster', n: 1, half: 46, angles: [0, 15, -15], start: 0 },
    balloon: { name: 'Balloon', n: 1, half: 26, angles: [0], start: 0 },
    boot: { name: 'Boot', n: 1, half: 40, angles: [0, -45, 180, -135], start: 0 },
    cat: { name: 'Cat', n: 1, half: 50, angles: [0, 180], start: 0 },
    bowl: { name: 'Fishbowl', n: 1, half: 30, angles: [0], start: 0 },
    cushion: { name: 'Cushion', n: 1, half: 46, angles: [0], start: 0 },
  };
  const FAN = { len: 340, half: 58, wind: 950, pull: 3.4 };

  function boxHit(px, py, cx, cy, hw, hh, a) {
    const c = cos(a), s = sin(a), dx = px - cx, dy = py - cy;
    const lx = dx * c + dy * s, ly = -dx * s + dy * c;
    const qx = clamp(lx, -hw, hw), qy = clamp(ly, -hh, hh);
    let nx = lx - qx, ny = ly - qy, d = len(nx, ny);
    if (d >= R) return null;
    if (d < 1e-6) {
      const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
      if (ox < oy) { nx = Math.sign(lx) || 1; ny = 0; d = -ox; } else { nx = 0; ny = Math.sign(ly) || -1; d = -oy; }
    } else { nx /= d; ny /= d; }
    return { nx: nx * c - ny * s, ny: nx * s + ny * c, depth: R - d, s: lx, top: ny < -0.5 };
  }

  // worn: what the duck picked up in earlier rooms. Looks only, it never changes the walk.
  function create(parts, worn = {}) {
    const S = {
      t: 0, spring: SPRING, status: 'run', events: [], bonks: 0, steps: 0,
      duck: { x: 30, y: room.entry.y - R, vx: WALK, vy: 0, dir: 1, ground: true, nx: 0, ny: -1, squash: 0, air: 0, balloon: 0, held: 0, gas: 0, toast: !!worn.toast, bowl: false, paw: !!worn.paw, print: !!worn.print },
      parts: parts.map((p) => ({ ...p, ang: rad(p.a), w: 0, cool: 0, used: false, kick: 0 })),
    };
    let lastBonk = -1, stride = 0, holder = null;
    const say = (type, v) => S.events.push({ type, v, t: S.t });

    function bonk(speed) {
      if (S.t - lastBonk < 0.15) return;
      lastBonk = S.t; S.bonks++; S.duck.dir *= -1; say('bonk', speed);
    }
    // Push the duck out of a surface, then bounce it. sv: how fast the surface itself moves along its normal.
    function touch(h, bounce, sv = 0) {
      const d = S.duck;
      d.x += h.nx * h.depth; d.y += h.ny * h.depth;
      const vn = d.vx * h.nx + d.vy * h.ny - sv;
      const walkable = h.ny < -0.6;
      if (!walkable && h.nx * d.dir < -0.6) {
        const sp = Math.abs(vn);
        d.vx = h.nx * Math.max(70, sp * 0.5); bonk(sp); return vn;
      }
      if (vn < 0) {
        const e = -vn > 260 ? bounce : 0;
        d.vx -= (1 + e) * vn * h.nx; d.vy -= (1 + e) * vn * h.ny;
        if (walkable && -vn > 260) { d.squash = Math.min(1, -vn / 900); say('land', -vn); }
      }
      if (walkable) { d.ground = true; d.nx = h.nx; d.ny = h.ny; }
      return vn;
    }

    S.step = function () {
      if (S.status !== 'run') return;
      const d = S.duck; S.t += DT; S.spring -= DT;
      for (const p of S.parts) { p.cool -= DT; p.kick = Math.max(0, p.kick - DT * 3); }
      d.squash = Math.max(0, d.squash - DT * 4);

      if (d.held > 0) {
        d.held -= DT;
        const nx = sin(holder.ang), ny = -cos(holder.ang);
        d.x = holder.x + nx * (30 + R - 18); d.y = holder.y + ny * (30 + R - 18); d.vx = d.vy = 0;
        if (d.held <= 0) {
          d.vx = nx * 880 + d.dir * 60; d.vy = ny * 880; d.toast = true;
          holder.cool = 0.5; holder.kick = 1; say('toast');
        }
        return;
      }

      const was = d.ground;
      if (was) {
        const tx = -d.ny, ty = d.nx, vt = d.vx * tx + d.vy * ty;
        const dv = clamp(d.dir * WALK - vt, -1000 * DT, 1000 * DT);
        d.vx += dv * tx; d.vy += dv * ty;
        stride += Math.abs(vt) * DT;
        if (stride > 26) { stride = 0; S.steps++; say('step'); }
        d.air = 0;
      } else d.air += DT;

      if (d.balloon > 0) {
        d.balloon -= DT;
        d.vy += (-200 - d.vy) * 4 * DT; d.vx += (d.dir * 110 - d.vx) * 2 * DT;
        if (d.balloon <= 0 || d.y < 130) { d.balloon = 0; say('pop'); }
      } else d.vy += G * (d.bowl ? 0.5 : 1) * DT; // the fishbowl works like a space helmet
      if (d.gas > 0) { d.gas -= DT; d.vx += d.dir * 420 * DT; d.vy -= 500 * DT; }

      for (const p of S.parts) if (p.k === 'fan') {
        const ux = sin(p.ang), uy = -cos(p.ang), dx = d.x - p.x, dy = d.y - p.y;
        const f = dx * ux + dy * uy, side = Math.abs(-dx * uy + dy * ux);
        if (f > 0 && f < FAN.len && side < FAN.half + 12) {
          const push = Math.max(0, FAN.wind * (1 - f / FAN.len) + 60 - (d.vx * ux + d.vy * uy)) * FAN.pull * DT;
          d.vx += ux * push; d.vy += uy * push;
          if (p.cool <= 0) { say('whoosh'); p.cool = 0.6; }
        }
      }
      d.vx = clamp(d.vx, -900, 900); d.vy = clamp(d.vy, -1250, 1250);
      d.x += d.vx * DT; d.y += d.vy * DT; d.ground = false;

      // the room itself
      for (const L of [room.entry, room.exit]) {
        const h = boxHit(d.x, d.y, L.x + L.w / 2 + (L.x ? 60 : -60), L.y + 11, L.w / 2 + 60, 11, 0); if (h) touch(h, 0.15);
      }
      const c = room.cabinet, hc = boxHit(d.x, d.y, c.x + c.w / 2, c.y + c.h / 2, c.w / 2, c.h / 2, 0);
      if (hc) touch(hc, 0.15);
      if (d.y > room.floor - R) touch({ nx: 0, ny: -1, depth: d.y - room.floor + R }, 0.2);
      if (d.y < R) touch({ nx: 0, ny: 1, depth: R - d.y }, 0.3);
      if (d.x < R && S.t > 1.2) touch({ nx: 1, ny: 0, depth: R - d.x }, 0.4);
      const e = room.exit, inDoor = d.y + R < e.y + 6 && d.y - R > e.y - room.door - 6;
      if (d.x > W - R && !inDoor) touch({ nx: -1, ny: 0, depth: d.x - W + R }, 0.4);

      for (const p of S.parts) {
        if (p.k === 'balloon') {
          if (!p.used && len(d.x - p.x, d.y - 40 - p.y) < 62) { p.used = true; d.balloon = 2.3; say('grab'); }
          continue;
        }
        if (p.k === 'bowl') {
          if (!p.used && len(d.x + d.dir * 17 - p.x, d.y - 25 - p.y) < 56) { p.used = true; d.bowl = true; say('bowl'); }
          continue;
        }
        const half = KINDS[p.k].half, hh = { toaster: 30, fan: 10, boot: 26, cat: 24, cushion: 12 }[p.k] || 8;
        const h = boxHit(d.x, d.y, p.x, p.y, half, hh, p.ang);
        if (p.k === 'seesaw') {
          let load = 0;
          if (h) {
            const vn = touch(h, 0.1, h.top ? -p.w * h.s : 0);
            if (h.top) { load = h.s / half; if (vn < -200) p.w += load * Math.min(7, -vn * 0.008); }
          }
          p.w = (p.w + load * 9 * DT) * (1 - 0.8 * DT); p.ang += p.w * DT;
          const lim = rad(22);
          if (Math.abs(p.ang) > lim) { if (Math.abs(p.w) > 0.8) say('clack'); p.ang = Math.sign(p.ang) * lim; p.w = 0; }
          continue;
        }
        if (!h) continue;
        const bx = cos(p.ang), by = sin(p.ang);
        if (p.k === 'boot' && p.cool <= 0 && h.nx * bx + h.ny * by > 0.5) {
          d.x += h.nx * h.depth; d.y += h.ny * h.depth; d.vx = bx * 640; d.vy = by * 640 - 90; d.dir = Math.sign(bx); d.balloon = 0; d.print = true;
          p.cool = 0.7; p.kick = 1; say('boot');
        } else if (p.k === 'cat' && p.cool <= 0) {
          d.x += h.nx * h.depth; d.y += h.ny * h.depth; d.dir = Math.sign(bx); const mad = Math.min(1.2, 1 + 0.1 * (p.woken = (p.woken || 0) + 1) - 0.1); d.vx = d.dir * 330 * mad; d.vy = -640; d.balloon = 0; d.paw = true;
          p.cool = 1.4; p.kick = 1; say('cat', p.woken);
        } else if (p.k === 'cushion' && h.top && p.cool <= 0) {
          d.x += h.nx * h.depth; d.y += h.ny * h.depth; d.vx = d.dir * 190; d.vy = -330; d.gas = 0.55;
          p.cool = 1.2; p.kick = 1; d.squash = 0.6; say('toot');
        } else if (p.k === 'trampoline' && h.top) {
          d.x += h.nx * h.depth; d.y += h.ny * h.depth;
          const vn = d.vx * h.nx + d.vy * h.ny;
          if (vn < 0) {
            const out = clamp(-vn * 0.97, 640, 1120);
            d.vx += (out - vn) * h.nx; d.vy += (out - vn) * h.ny;
            p.kick = 1; d.squash = 0.8; say('boing', out);
            if (Math.abs(d.vx) > 60) d.dir = Math.sign(d.vx);
          }
        } else if (p.k === 'toaster' && h.top && p.cool <= 0 && Math.abs(h.s) < half - 4) {
          d.held = 0.6; holder = p; d.balloon = 0; say('tick');
        } else touch(h, 0.15);
      }

      if (d.x > W + R) { S.status = 'won'; say('won'); }
      else if (S.spring <= 0 && (d.ground || S.spring < -3)) { S.status = 'stopped'; say('stopped'); }
    };
    return S;
  }

  function run(parts) { const S = create(parts); while (S.status === 'run') S.step(); return S; }
  // Can this part go here? Clear of the shelves, the cabinet and the middle of other parts.
  function fits(p, others) {
    if (p.x < 50 || p.x > W - 50 || p.y < 90 || p.y > room.floor - 14) return false;
    const c = room.cabinet, blocks = [
      [room.entry.x, room.entry.y, room.entry.w, 22], [room.exit.x, room.exit.y, room.exit.w, 22], [c.x, c.y, c.w, c.h]];
    for (const [x, y, w, h] of blocks) if (p.x > x - 14 && p.x < x + w + 14 && p.y > y - 14 && p.y < y + h + 14) return false;
    return others.every((o) => o === p || len(o.x - p.x, o.y - p.y) > 50);
  }
  root.OneDuck = { fits, sin, cos, W, H, R, DT, SPRING, WALK, room, KINDS, FAN, create, run, rad };
})(typeof window === 'undefined' ? globalThis : window);
