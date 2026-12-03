// Lao Gan Ma chili crisp jar, 12 cm (photo sheet 7: cols Front|Side|Back|Top, magenta key). Run: node props/chilicrisp/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('chilicrisp', await buildPhotoProp({
  name: 'chili_crisp', out: here + '../../assets/chili-crisp.glb', dir: here, src: here + '../sheet7.jpg', key: true,
  frontCell: { x: 4, y: 304, w: 214, h: 290 }, backCell: { x: 454, y: 304, w: 214, h: 290 }, topCell: { x: 678, y: 304, w: 214, h: 290 },
  length: 0.12, scale: 1, eps: 1.6,
}));
