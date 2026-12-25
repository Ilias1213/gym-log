import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as ss from '../js/superset.js';
const L = s => s.split(' ').map(x => ({ id: x[0], link: x.endsWith('+') })), S = l => l.map(x => x.id + (x.link ? '+' : '')).join(' ');
const E = (n, link, warm = 0) => ({ link, rest: n * 10, sets: [...Array.from({ length: warm }, () => ({ warm: true, done: false })), ...Array.from({ length: n }, () => ({ done: false }))] });
test('grouping, moving and removing keep supersets whole', () => {
  assert.deepEqual(ss.groups(L('a b+ c d+ e+ f')), [[0], [1, 2], [3, 4, 5]]); assert.deepEqual(ss.groups(L('a+')), [[0]]); assert.deepEqual(ss.groups([]), []);
  const mv = (s, i, d) => { const l = L(s), n = ss.move(l, i, d); return [S(l), n]; };
  assert.deepEqual(mv('a b c', 0, 1), ['b a c', 1]); assert.deepEqual(mv('a+ b c', 0, 1), ['b+ a c', 1]); assert.deepEqual(mv('a+ b c', 1, 1), ['c a+ b', 2]);
  assert.deepEqual(mv('a b+ c', 0, 1), ['b+ c a', 2]); assert.deepEqual(mv('a b+ c', 1, -1), ['b+ c a', 0]); assert.deepEqual(mv('a b+ c', 0, -1), ['a b+ c', 0]); assert.deepEqual(mv('a b+ c', 2, 1), ['a b+ c', 2]);
  const rm = (s, i) => { const l = L(s); ss.remove(l, i); return S(l); };
  assert.equal(rm('a+ b c', 1), 'a c'); assert.equal(rm('a+ b+ c', 1), 'a+ c'); assert.equal(rm('a+ b', 0), 'b'); assert.equal(rm('a+ b+ c', 2), 'a+ b');
  for (let n = 0; n < 500; n++) { const l = Array.from({ length: 6 }, (_, i) => ({ id: 'abcdef'[i], link: Math.random() < 0.4 })); l[5].link = false; const g = () => ss.groups(l).map(x => x.map(i => l[i].id).sort().join('')).sort().join(), before = g(); for (let q = 0; q < 8; q++) { ss.move(l, Math.floor(Math.random() * 6), Math.random() < 0.5 ? 1 : -1); assert.equal(g(), before); } }
});
test('sets go warm-ups first, then A and B round by round, resting after each round', () => {
  const e = [E(1), E(3, true, 1), E(2, false, 1), E(1)], order = [], rests = []; let at = 1, nx;
  while ((nx = ss.next(e, at)) && order.length < 20) { const { i, s } = nx; order.push(`${'xABy'[i]}${e[i].sets[s].warm ? 'w' : s}`); e[i].sets[s].done = true; at = i; rests.push(!ss.straightOn(e, i, s, ss.next(e, i))); }
  assert.equal(order.join(' '), 'Aw Bw A1 B1 A2 B2 A3 y0 x0'); assert.equal(rests.map(Number).join(''), '110101111'.slice(0, 9)); assert.equal(ss.restOf([E(3, true), E(2)], 0), 20); assert.equal(ss.next([], 0), null);
});
test('an optional warm-up is never waited for, your own is', () => {
  const e = [E(2, false, 1)]; assert.equal(ss.next(e, 0).s, 0); e[0].sets[0].opt = true; assert.equal(ss.next(e, 0).s, 1);
  e[0].sets[1].done = e[0].sets[2].done = true; assert.equal(ss.next(e, 0), null);
});
