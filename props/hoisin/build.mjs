// Hoisin sauce jar (glass body + wrap label + red lid). Run from repo root: node props/hoisin/build.mjs
import { Atlas, rectUV, lathePart, disc, mergeParts, bakeAO, exportGLB } from '../../tools/lib.mjs';
import fs from 'node:fs/promises';

const S = 256, src = new URL('./concept.jpg', import.meta.url).pathname;
const R = {
  label: { x: 0, y: 0, w: 256, h: 108 },
  cap: { x: 0, y: 112, w: 100, h: 100 },
  lidSide: { x: 104, y: 112, w: 128, h: 24 },
  glass: { x: 104, y: 140, w: 64, h: 64 },
};
const atlas = new Atlas(S);
await atlas.crop(src, { x: 42, y: 316, w: 938, h: 394 }, R.label);        // label strip wraps the full body
await atlas.crop(src, { x: 354, y: 716, w: 304, h: 304 }, R.cap);         // red lid top (disc centre 506,868 r~152)
await atlas.svg(R.lidSide, `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#d63a2e"/><stop offset=".15" stop-color="#b3201f"/>
  <stop offset="1" stop-color="#6a0f12"/></linearGradient></defs>
  <rect width="128" height="24" fill="url(#g)"/><rect y="3" width="128" height="1.5" fill="#d9a441"/>`);
await atlas.svg(R.glass, `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#dcecee"/><stop offset=".5" stop-color="#a9c6ca"/>
  <stop offset="1" stop-color="#6f9196"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/>`);
const atlasPng = await atlas.png();
await fs.writeFile(new URL('./atlas.png', import.meta.url).pathname, atlasPng);

const SEG = 20;
const Y = { base: 0.0, labelBot: 0.010, labelTop: 0.125, lidBot: 0.1355, lidTop: 0.1545 };
const glassUV = (y) => rectUV(R.glass, S, 0.5, 1 - y / 0.15);
const capUV = (x, z) => rectUV(R.cap, S, 0.5 + (x / 0.0415) * 0.475, 0.5 + (z / 0.0415) * 0.475);

const parts = [
  disc(0.040, Y.base, SEG, false, () => rectUV(R.glass, S, 0.5, 1)),                              // jar bottom
  lathePart([[0.040, 0], [0.0462, 0.006], [0.0462, Y.labelBot]], SEG, (u, y) => glassUV(y)),      // base rounding
  lathePart([[0.0462, Y.labelBot], [0.0462, Y.labelTop]], SEG,                                    // label wrap
    (u, y) => rectUV(R.label, S, u, 1 - (y - Y.labelBot) / (Y.labelTop - Y.labelBot))),
  lathePart([[0.0462, Y.labelTop], [0.0452, 0.1305], [0.0420, Y.lidBot + 0.001]], SEG, (u, y) => glassUV(y)), // shoulder + neck
  lathePart([[0.0435, Y.lidBot], [0.0435, Y.lidTop], [0.0420, Y.lidTop + 0.0015]], SEG,           // lid skirt
    (u, y) => rectUV(R.lidSide, S, u, 1 - (y - Y.lidBot) / (Y.lidTop + 0.0015 - Y.lidBot))),
  disc(0.0420, Y.lidTop + 0.0015, SEG, true, capUV),                                              // lid top
];
let geo = mergeParts(parts);
bakeAO(geo);
const r = await exportGLB({ name: 'hoisin_jar', geo, atlasPng, out: new URL('../../assets/hoisin-jar.glb', import.meta.url).pathname });
console.log('hoisin', r);
