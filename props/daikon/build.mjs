// Daikon radish, 30 cm, lying on its side (photo sheet 4, magenta key, front=col0 back=col2). Run: node props/daikon/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('daikon', await buildPhotoProp({
  name: 'daikon_radish', out: here + '../../assets/daikon-radish.glb', dir: here, src: here + '../sheet4.jpg', key: true,
  frontCell: { x: 8, y: 520, w: 240, h: 240 }, backCell: { x: 520, y: 520, w: 240, h: 240 },
  length: 0.30, scale: 1, eps: 1.8, wobble: true, post: layDown,
}));
