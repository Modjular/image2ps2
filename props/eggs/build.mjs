// Century egg carton (photo sheet 5 row 4: front|side|back|top), 18.5 cm long. Run: node props/eggs/build.mjs
import { Atlas, silhouetteKey, pillowBox, mergeParts, bakeAO, exportGLB } from '../../tools/lib.mjs';
import fs from 'node:fs/promises';
const here = new URL('.', import.meta.url).pathname, src = here + '../sheet5.jpg', K = [255, 0, 255];
const cells = ['front', 'side', 'back', 'top'].map((n, c) => [n, { x: c * 256 + 8, y: 3 * 256 + 14, w: 240, h: 228 }]);
const rd0 = Math.round, box = {};   // tight bbox of each view, source px
for (const [n, c] of cells) {
  const s = await silhouetteKey(src, c);
  box[n] = { x: Math.min(...s.map((r) => r.l)), y: s[0].y, w: Math.max(...s.map((r) => r.r)) - Math.min(...s.map((r) => r.l)) + 1, h: s.length };
}
// the side photo is mostly see-through plastic (magenta shows through): the side faces reuse a strip of the front photo's left edge
const sideW0 = box.side.w;
box.side = { x: box.front.x + 4, y: box.front.y, w: 10, h: box.front.h };
const mpp = 0.185 / box.front.w, sc = 0.8, rd = Math.round;
const R = (n, x, y) => ({ x, y, w: rd(box[n].w * sc), h: rd(box[n].h * sc) });
const rect = { front: R('front', 0, 0) };
rect.back = R('back', rect.front.w + 2, 0);
rect.top = R('top', 0, Math.max(rect.front.h, rect.back.h) + 2);
rect.side = R('side', rect.top.w + 2, rect.top.y);
const S = { w: Math.max(rect.back.x + rect.back.w, rect.side.x + rect.side.w), h: rect.top.y + Math.max(rect.top.h, rect.side.h) };
const atlas = new Atlas(S.w, S.h);
for (const n of Object.keys(rect)) await atlas.crop(src, box[n], rect[n], K);
const atlasPng = await atlas.png(); await fs.writeFile(here + 'atlas.png', atlasPng);
const W = box.front.w * mpp, H = box.front.h * mpp, D = ((sideW0 + box.top.h) / 2) * mpp;
let geo = pillowBox({ W, H, D, seg: [3, 2, 2], bulge: 0.004, S, faces: {
  pz: { rect: rect.front }, nz: { rect: rect.back }, px: { rect: rect.side }, nx: { rect: rect.side },
  py: { rect: rect.top }, ny: { rect: rect.top, flip: true } } });
geo = mergeParts([geo]); bakeAO(geo);
console.log('eggs', { W, H, D }, await exportGLB({ name: 'century_eggs', geo, atlasPng, out: here + '../../assets/century-eggs.glb' }), `${S.w}x${S.h}`);
