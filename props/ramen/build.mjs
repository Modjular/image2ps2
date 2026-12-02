// Ramen multipack bag. Run from repo root: node props/ramen/build.mjs
import { Atlas, pillowBox, mergeParts, bakeAO, exportGLB } from '../../tools/lib.mjs';
import fs from 'node:fs/promises';

const S = 256, src = new URL('./concept.jpg', import.meta.url).pathname;
const R = {                       // atlas rects (px)
  front: { x: 0, y: 0, w: 160, h: 124 },
  side: { x: 164, y: 0, w: 88, h: 124 },
  top: { x: 0, y: 128, w: 200, h: 56 },
  bottom: { x: 0, y: 188, w: 200, h: 56 },
  plain: { x: 208, y: 128, w: 16, h: 16 },
};
const atlas = new Atlas(S);
await atlas.crop(src, { x: 90, y: 268, w: 560, h: 432 }, R.front);       // bag front
await atlas.crop(src, { x: 662, y: 270, w: 300, h: 428 }, R.side);       // nutrition panel -> right side
await atlas.crop(src, { x: 135, y: 135, w: 470, h: 127 }, R.top);        // handle flap -> top
// the handle cut-out shows the dieline grid: paint it as a dark hole with a rim line
await atlas.svg({ x: 0, y: 128, w: 200, h: 56 }, `<ellipse cx="101" cy="25" rx="34" ry="11" fill="#1a0507" stroke="#3a0c10" stroke-width="1.5"/>`);
await atlas.crop(src, { x: 140, y: 712, w: 460, h: 170 }, R.bottom);     // bottom flap
await atlas.crop(src, { x: 250, y: 725, w: 40, h: 35 }, R.plain);        // plain dark red for back/left
const atlasPng = await atlas.png();
await fs.writeFile(new URL('./atlas.png', import.meta.url).pathname, atlasPng);

const W = 0.28, H = 0.216, D = 0.151;
let geo = pillowBox({
  W, H, D, seg: [4, 4, 3], bulge: 0.022, S,
  faces: {
    pz: { rect: R.front }, nz: { rect: R.plain }, px: { rect: R.side }, nx: { rect: R.plain },
    py: { rect: R.top }, ny: { rect: R.bottom },
  },
});
geo = mergeParts([geo]);
bakeAO(geo);
const r = await exportGLB({ name: 'ramen_bag', geo, atlasPng, out: new URL('../../assets/ramen-bag.glb', import.meta.url).pathname });
console.log('ramen', r);
