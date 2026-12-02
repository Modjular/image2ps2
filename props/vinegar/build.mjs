// Black vinegar bottle, 25.5 cm (photo sheet 5, magenta key, front=col0 back=col2). Run: node props/vinegar/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('vinegar', await buildPhotoProp({
  name: 'black_vinegar', out: here + '../../assets/black-vinegar.glb', dir: here, src: here + '../sheet5.jpg', key: true,
  frontCell: { x: 8, y: 8, w: 240, h: 240 }, topCell: { x: 776, y: 8, w: 240, h: 240 }, backCell: { x: 520, y: 8, w: 240, h: 240 },
  length: 0.255, scale: 1, eps: 1.6,
}));
