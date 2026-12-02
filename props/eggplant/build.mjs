// Chinese eggplant, lying on its side (stem to +X). Run: node props/eggplant/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('eggplant', await buildPhotoProp({
  name: 'chinese_eggplant', out: here + '../../assets/chinese-eggplant.glb', dir: here, src: here + '../sheet2.jpg',
  frontCell: { x: 4, y: 4, w: 248, h: 504 }, backCell: { x: 260, y: 4, w: 248, h: 504 },
  mpp: 0.30 / 448, scale: 0.6, eps: 2.2, wobble: true, patch: [[73, 91]],
  post: (g) => { g.rotateZ(-Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, 0); return g; },
}));
