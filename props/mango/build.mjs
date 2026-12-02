// Mango, 12.5 cm long, lying on its side (photo sheet 3, magenta key, front=col0 back=col2). Run: node props/mango/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('mango', await buildPhotoProp({
  name: 'mango', out: here + '../../assets/mango.glb', dir: here, src: here + '../sheet3.jpg', key: true,
  frontCell: { x: 8, y: 520, w: 240, h: 240 }, backCell: { x: 520, y: 520, w: 240, h: 240 },
  length: 0.125, scale: 1, eps: 1.8, wobble: true, zScale: 0.88, post: layDown,
}));
