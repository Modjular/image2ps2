// Yellow squash, 18.5 cm long, lying on its side (photo sheet 3, magenta key, front=col0 back=col2). Run: node props/squash/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('squash', await buildPhotoProp({
  name: 'yellow_squash', out: here + '../../assets/yellow-squash.glb', dir: here, src: here + '../sheet3.jpg', key: true,
  frontCell: { x: 8, y: 776, w: 240, h: 240 }, backCell: { x: 520, y: 776, w: 240, h: 240 },
  length: 0.185, scale: 1, eps: 1.8, wobble: true, post: layDown,
}));
