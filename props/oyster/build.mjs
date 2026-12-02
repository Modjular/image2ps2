// Oyster sauce bottle. Run: node props/oyster/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('oyster', await buildPhotoProp({
  name: 'oyster_sauce', out: here + '../../assets/oyster-sauce.glb', dir: here, src: here + '../sheet2.jpg',
  frontCell: { x: 4, y: 516, w: 248, h: 504 }, backCell: { x: 260, y: 516, w: 248, h: 504 },
  mpp: 0.21 / 451, scale: 1, eps: 2,
}));
