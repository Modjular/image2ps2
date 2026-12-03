// Coconut milk can, 10 cm (photo sheet 6: cols Front|Back|Side|Top, magenta key). Run: node props/coconutmilk/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('coconutmilk', await buildPhotoProp({
  name: 'coconut_milk', out: here + '../../assets/coconut-milk.glb', dir: here, src: here + '../sheet6.jpg', key: true,
  frontCell: { x: 92, y: 907, w: 176, h: 288 }, backCell: { x: 281, y: 907, w: 174, h: 288 }, topCell: { x: 684, y: 907, w: 206, h: 288 },
  length: 0.1, scale: 1, eps: 1.6,
}));
