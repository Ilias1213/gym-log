// Builds js/bodyshapes.js from the npm package react-native-body-highlighter (MIT).
// Use: node tools/build_bodyshapes.mjs <folder of the unpacked package>   (needs npm package svgpath next to it)
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const load = createRequire(import.meta.url), dir = resolve(process.argv[2]), svgpath = createRequire(`${dir}/`)('svgpath'), { bodyFront } = load(`${dir}/dist/assets/bodyFront.js`), { bodyBack } = load(`${dir}/dist/assets/bodyBack.js`);
const NAME = { chest: 'chest', abs: 'abdominals', obliques: 'abdominals', biceps: 'biceps', triceps: 'triceps', neck: 'neck', trapezius: 'traps', deltoids: 'shoulders', adductors: 'adductors', quadriceps: 'quadriceps', calves: 'calves', forearm: 'forearms', 'lower-back': 'lower back', hamstring: 'hamstrings' };
// Finer than the source: the big back piece is the lats, the small ones above it the middle back. The small piece above the glutes moves the leg outwards. Left and right are listed in a different order, so go by size.
const height = d => { const y = []; svgpath(d).abs().iterate((s, i, x0, y0) => { y.push(y0); }); return Math.max(...y) - Math.min(...y); };
const muscle = (slug, big) => (slug === 'upper-back' ? (big ? 'lats' : 'middle back') : slug === 'gluteal' ? (big ? 'glutes' : 'abductors') : slug === 'hair' ? 'hair' : NAME[slug] || 'base');
const short = d => svgpath(d).abs().round(1).rel().round(1).toString().replace(/^m/, 'M'); // absolute start, so pieces can be joined
const side = list => { const out = { base: '', hair: '' }; for (const p of list) for (const part of ['common', 'left', 'right']) { const l = p.path[part] || [], top = Math.max(...l.map(height)); l.forEach(d => { const m = muscle(p.slug, height(d) === top); out[m] = (out[m] || '') + short(d); }); } return out; };
writeFileSync(new URL('../js/bodyshapes.js', import.meta.url), `// Made by tools/build_bodyshapes.mjs. Shapes from react-native-body-highlighter, (c) 2022 ELABBASSI Hicham, MIT License (see LICENSES.md).\nexport const FRONT = ${JSON.stringify(side(bodyFront))};\nexport const BACK = ${JSON.stringify(side(bodyBack))};\n`);
