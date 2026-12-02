// Green tea tin (Longjing, 125g). Run: node props/greentea/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('greentea', await buildPhotoProp({
  name: 'green_tea_tin', out: here + '../../assets/green-tea-tin.glb', dir: here, src: here + '../sheet2.jpg',
  frontCell: { x: 516, y: 4, w: 248, h: 504 }, backCell: { x: 772, y: 4, w: 248, h: 504 },
  mpp: 0.11 / 305, scale: 1, eps: 2, segs: 10,
}));
