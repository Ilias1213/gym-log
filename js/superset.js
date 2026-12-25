// Supersets: an item with `link: true` is done back to back with the one after it.
// Works on both routine items and workout entries.
export function range(list, i) { let a = i, b = i; while (a > 0 && list[a - 1].link) a--; while (b < list.length - 1 && list[b].link) b++; return { a, b }; }
export function groups(list) { const out = []; for (let i = 0; i < list.length;) { const { b } = range(list, i), g = []; for (let k = i; k <= b; k++) g.push(k); out.push(g); i = b + 1; } return out; }
export const isLinked = (list, i) => { const { a, b } = range(list, i); return b > a; };
/** Move one step. Inside a superset the partners trade places; at its edge the whole superset moves. Returns the new index. */
export function move(list, i, d) {
  const g = range(list, i), j = i + d;
  if (j >= g.a && j <= g.b) { const x = list[i], y = list[j], lx = !!x.link, ly = !!y.link; list[i] = y; list[j] = x; y.link = lx; x.link = ly; return j; }
  if (d < 0 ? g.a === 0 : g.b === list.length - 1) return i;
  const n = range(list, d < 0 ? g.a - 1 : g.b + 1), size = n.b - n.a + 1, block = list.splice(g.a, g.b - g.a + 1);
  list.splice(d < 0 ? n.a : g.a + size, 0, ...block); return i + d * size;
}
export function remove(list, i) { if (!list[i].link && i > 0) list[i - 1].link = false; list.splice(i, 1); if (list.length) list.at(-1).link = false; }
const roundOf = (e, s) => e.sets.slice(0, s).filter(x => !x.warm).length;
/** Next set to do, starting from exercise `from`. Optional warm-ups are never waited for. In a superset: warm-ups first, then round by round. */
export function next(entries, from = 0) {
  if (!entries.length) return null;
  const all = groups(entries), k = Math.max(0, all.findIndex(g => g.includes(from)));
  for (let n = 0; n < all.length; n++) {
    let best = null;
    all[(k + n) % all.length].forEach((i, order) => {
      const s = entries[i].sets.findIndex(x => !x.done && !x.opt); if (s < 0) return;
      const key = entries[i].sets[s].warm ? order * 100 + s : 1e6 + roundOf(entries[i], s) * 100 + order;
      if (!best || key < best.key) best = { i, s, key };
    });
    if (best) return { i: best.i, s: best.s };
  }
  return null;
}
/** True when the partner's set in the same round comes next, so there is no rest in between. */
export function straightOn(entries, i, s, nx) { if (!nx || nx.i === i || entries[i].sets[s].warm || entries[nx.i].sets[nx.s].warm) return false; const { a, b } = range(entries, i); return nx.i >= a && nx.i <= b && roundOf(entries[nx.i], nx.s) === roundOf(entries[i], s); }
export const restOf = (entries, i) => entries[range(entries, i).b].rest;
