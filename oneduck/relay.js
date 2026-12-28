// The relay: a chain of finished rooms packed into the end of a link, so passing the duck on needs
// no server. Only a-z and 2-7, because that is what survives being pasted into any chat app.
(function (root) {
  const { KINDS, ROOMS, fits, run, supply } = root.OneDuck;
  // The order of ORDER and of each part's angles is the link format. Add to the end, never reorder.
  // If physics.js changes how the duck moves, raise both versions: old rooms would no longer play back.
  // Version 1 is a trip through playrooms only, and is still written for those. Version 2 says which room each stop is.
  const PLAIN = 1, HOUSE = 2, KEEP = 8, ORDER = ['plank', 'seesaw', 'trampoline', 'fan', 'toaster', 'balloon', 'boot', 'cat', 'bowl', 'cushion'];
  const ABC = 'abcdefghijklmnopqrstuvwxyz234567', PREFIX = 'duck-', NAME = 18;
  const cleanName = (s) => [...String(s || '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('');
  const sum = (bits) => { let h = 2166136261; for (const b of bits) h = Math.imul(h ^ (b + 1), 16777619) >>> 0; return h & 0x7fff; };

  // rooms: [{ name, room, parts }], oldest first. total: every room the duck has crossed, even ones too old to carry.
  function encode({ total, rooms }) {
    const bits = [], put = (v, n) => { while (n--) bits.push((v >> n) & 1); };
    const keep = rooms.slice(-KEEP), house = keep.some((r) => r.room); put(house ? HOUSE : PLAIN, 4); put(Math.min(total, 1023), 10); put(keep.length, 4);
    for (const r of keep) {
      const bytes = new TextEncoder().encode(cleanName(r.name)); put(bytes.length, 7); for (const b of bytes) put(b, 8);
      if (house) put(r.room || 0, 6);
      put(r.parts.length, 4); for (const p of r.parts) { put(ORDER.indexOf(p.k), 4); put(p.x, 10); put(p.y, 10); put(KINDS[p.k].angles.indexOf(p.a), 3); }
    }
    put(sum(bits), 15); while (bits.length % 5) bits.push(0);
    let out = PREFIX; for (let i = 0; i < bits.length; i += 5) out += ABC[parseInt(bits.slice(i, i + 5).join(''), 2)]; return out;
  }

  // Links come from strangers, so nothing is trusted: every part must exist, fit and really get the duck across.
  // Returns null when there is no duck in the text, { error } when it is damaged, otherwise the chain.
  function decode(text) {
    const m = /duck-([a-z2-7]+)/i.exec(String(text || '')); if (!m) return null;
    if (m[1].length > 4000) return { error: 'damaged' };
    const bits = []; for (const c of m[1].toLowerCase()) { const v = ABC.indexOf(c); for (let n = 4; n >= 0; n--) bits.push((v >> n) & 1); }
    let i = 0; const get = (n) => { if (i + n > bits.length) throw 0; let v = 0; while (n--) v = v * 2 + bits[i++]; return v; };
    try {
      const version = get(4); if (version !== PLAIN && version !== HOUSE) return { error: 'version' };
      const total = get(10), n = get(4), rooms = []; if (!n || n > KEEP || total < n) throw 0;
      for (let r = 0; r < n; r++) {
        const bytes = new Uint8Array(get(7)); for (let b = 0; b < bytes.length; b++) bytes[b] = get(8);
        const name = cleanName(new TextDecoder().decode(bytes)), parts = [], used = {}, room = version === HOUSE ? get(6) : 0, plan = ROOMS[room]; if (!plan) return { error: 'version' };
        for (let c = get(4); c > 0; c--) {
          const k = ORDER[get(4)], x = get(10), y = get(10), a = k && KINDS[k].angles[get(3)];
          const p = { k, x, y, a }; if (a === undefined || (used[k] = (used[k] || 0) + 1) > supply(k, plan) || !fits(p, parts, plan)) throw 0; parts.push(p);
        }
        rooms.push({ name, room, parts });
      }
      const end = i; if (get(15) !== sum(bits.slice(0, end))) throw 0;
      // what the duck is wearing as it enters each room, and finally yours
      const worn = [{}]; for (const r of rooms) { const s = run(r.parts, ROOMS[r.room]); if (s.status !== 'won') throw 0; const w = worn.at(-1), d = s.duck; worn.push({ toast: w.toast || d.toast, paw: w.paw || d.paw, print: w.print || d.print, hadBowl: d.bowl }); }
      return { total, rooms, worn, id: m[1].toLowerCase() };
    } catch { return { error: 'damaged' }; }
  }
  root.Relay = { encode, decode, cleanName, KEEP, NAME };
})(typeof window === 'undefined' ? globalThis : window);
