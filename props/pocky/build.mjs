// Matcha biscuit-stick box (Pocky style), 15 cm tall (photo sheet 8 row 4: cols Front|Back|Side|Top, magenta key). Run: node props/pocky/build.mjs
import { Atlas, silhouetteKey, pillowBox, mergeParts, bakeAO, exportGLB } from '../../tools/lib.mjs';
import fs from 'node:fs/promises';
const here = new URL('.', import.meta.url).pathname, src = here + '../sheet8.jpg', K = [255, 0, 255];
const cells = ['front', 'back', 'side', 'top'].map((n, c) => [n, { x: [202, 378, 554, 730][c], y: 934, w: 160, h: 258 }]);
const box = {};   // tight bbox of each view, source px
for (const [n, c] of cells) {
  const s = await silhouetteKey(src, c), lo = Math.min(...s.map((r) => r.l));
  box[n] = { x: lo, y: s[0].y, w: Math.max(...s.map((r) => r.r)) - lo + 1, h: s.length };
}
const mpp = 0.15 / box.front.h;
const rect = { front: { x: 0, y: 0, w: box.front.w, h: box.front.h } };
rect.back = { x: rect.front.w + 2, y: 0, w: box.back.w, h: box.back.h };
rect.side = { x: rect.back.x + rect.back.w + 2, y: 0, w: Math.max(box.side.w, 8), h: box.side.h };
rect.top = { x: 0, y: Math.max(rect.front.h, rect.back.h) + 2, w: box.top.w, h: Math.max(box.top.h, 8) };
const S = { w: Math.max(rect.side.x + rect.side.w, rect.top.w), h: rect.top.y + rect.top.h };
const atlas = new Atlas(S.w, S.h);
for (const n of Object.keys(rect)) await atlas.crop(src, box[n], rect[n], K);
const atlasPng = await atlas.png(); await fs.writeFile(here + 'atlas.png', atlasPng);
const W = box.front.w * mpp, H = box.front.h * mpp, D = box.top.h * mpp;   // depth from the top view (the side view is a thin sliver)
let geo = pillowBox({ W, H, D, seg: [2, 2, 1], bulge: 0.002, S, faces: {
  pz: { rect: rect.front }, nz: { rect: rect.back }, px: { rect: rect.side }, nx: { rect: rect.side },
  py: { rect: rect.top }, ny: { rect: rect.top, flip: true } } });
geo = mergeParts([geo]); bakeAO(geo);
console.log('pocky', { W, H, D }, await exportGLB({ name: 'pocky_box', geo, atlasPng, out: here + '../../assets/pocky-box.glb' }), `${S.w}x${S.h}`);
