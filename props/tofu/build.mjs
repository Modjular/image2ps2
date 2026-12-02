// Firm tofu box. Run from repo root: node props/tofu/build.mjs
import { Atlas, pillowBox, mergeParts, bakeAO, exportGLB } from '../../tools/lib.mjs';
import fs from 'node:fs/promises';

const S = 256, src = new URL('./concept.jpg', import.meta.url).pathname;
const R = {
  front: { x: 0, y: 0, w: 150, h: 133 },
  side: { x: 154, y: 0, w: 100, h: 129 },
  top: { x: 0, y: 136, w: 200, h: 51 },
  bottom: { x: 0, y: 190, w: 200, h: 51 },
  plain: { x: 208, y: 136, w: 16, h: 16 },
};
const atlas = new Atlas(S);
await atlas.crop(src, { x: 86, y: 250, w: 524, h: 464 }, R.front);
await atlas.crop(src, { x: 616, y: 252, w: 356, h: 460 }, R.side);   // nutrition panel -> right side
await atlas.crop(src, { x: 95, y: 118, w: 490, h: 124 }, R.top);
await atlas.crop(src, { x: 95, y: 722, w: 470, h: 130 }, R.bottom);
await atlas.svg(R.plain, `<rect width="16" height="16" fill="#ecdcb6"/>`);   // plain cream for the back/left faces
const atlasPng = await atlas.png();
await fs.writeFile(new URL('./atlas.png', import.meta.url).pathname, atlasPng);

const W = 0.20, H = 0.178, D = 0.08;
let geo = pillowBox({
  W, H, D, seg: [3, 3, 2], bulge: 0.006, S,
  faces: {
    pz: { rect: R.front }, nz: { rect: R.plain }, px: { rect: R.side }, nx: { rect: R.plain },
    py: { rect: R.top, flip: true },   // dieline flap is printed upside-down; flip so it reads from the front
    ny: { rect: R.bottom },
  },
});
geo = mergeParts([geo]);
bakeAO(geo);
const r = await exportGLB({ name: 'firm_tofu', geo, atlasPng, out: new URL('../../assets/firm-tofu.glb', import.meta.url).pathname });
console.log('tofu', r);
