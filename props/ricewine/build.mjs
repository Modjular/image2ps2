// Shaoxing rice wine bottle. Run: node props/ricewine/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('ricewine', await buildPhotoProp({
  name: 'rice_wine', out: here + '../../assets/rice-wine.glb', dir: here, src: here + '../sheet2.jpg',
  frontCell: { x: 516, y: 516, w: 248, h: 504 }, backCell: { x: 772, y: 516, w: 248, h: 504 },
  mpp: 0.29 / 455, scale: 1, eps: 2, patch: [[602, 647]],   // clear-glass neck has no edges to detect
}));
