// Fails if a key, token or unexpected website ever lands in the repo.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const files = execSync('git ls-files -co --exclude-standard', { cwd: root }).toString().trim().split('\n').filter(f => /\.(js|mjs|json|html|css|md|yml|py|webmanifest)$|^\.env/.test(f));
test('no secrets in the repo', () => {
  const bad = [/sk-[a-z]*-?[A-Za-z0-9_-]{20,}/, /gh[pousr]_[A-Za-z0-9]{20,}/, /github_pat_\w{20,}/, /AIza[\w-]{30,}/, /AKIA[A-Z0-9]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /(api[_-]?key|secret|password|token)["']?\s*[:=]\s*["'][^"']{8,}["']/i];
  for (const f of files) { const t = readFileSync(root + f, 'utf8'); assert.ok(!/^\.env/.test(f), f); if (!f.includes('secrets.test')) for (const b of bad) assert.ok(!b.test(t), `${f} matches ${b}`); }
});
test('the page only talks to the two free databases', () => {
  const csp = readFileSync(root + 'index.html', 'utf8').match(/Content-Security-Policy" content="([^"]+)/)[1];
  assert.deepEqual([...new Set(csp.match(/https:\/\/[^\s;]+/g))].sort(), ['https://wger.de', 'https://www.ebi.ac.uk']);
  assert.ok(!/unsafe-(inline|eval)/.test(csp));
});
test('sw.js carries the current release fingerprint', () => { execSync('node tools/stamp.mjs --check', { cwd: root }); });
