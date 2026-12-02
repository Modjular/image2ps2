// Oyster sauce bottle, 26 cm (photo sheet 3, magenta key, front=col0 back=col2). Run: node props/oyster2/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('oyster2', await buildPhotoProp({
  name: 'oyster_sauce_2', out: here + '../../assets/oyster-sauce-2.glb', dir: here, src: here + '../sheet3.jpg', key: true,
  frontCell: { x: 8, y: 8, w: 240, h: 240 }, topCell: { x: 776, y: 8, w: 240, h: 240 }, backCell: { x: 520, y: 8, w: 240, h: 240 },
  length: 0.26, scale: 1, eps: 1.8,
}));
