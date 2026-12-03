// Instant ramen cup, 11 cm (photo sheet 6: cols Front|Back|Side|Top, magenta key). Run: node props/ramencup/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('ramencup', await buildPhotoProp({
  name: 'ramen_cup', out: here + '../../assets/ramen-cup.glb', dir: here, src: here + '../sheet6.jpg', key: true,
  frontCell: { x: 92, y: 58, w: 176, h: 244 }, backCell: { x: 281, y: 58, w: 174, h: 244 }, topCell: { x: 684, y: 58, w: 206, h: 244 },
  length: 0.11, scale: 1, eps: 1.6,
}));
