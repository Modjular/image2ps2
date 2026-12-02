// Napa cabbage, 30 cm (photo sheet 4, magenta key, front=col0 back=col2). Run: node props/napa/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('napa', await buildPhotoProp({
  name: 'napa_cabbage', out: here + '../../assets/napa-cabbage.glb', dir: here, src: here + '../sheet4.jpg', key: true,
  frontCell: { x: 8, y: 264, w: 240, h: 240 }, backCell: { x: 520, y: 264, w: 240, h: 240 },
  length: 0.30, scale: 1, eps: 1.8, zScale: 0.85,
}));
