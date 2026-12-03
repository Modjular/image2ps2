// Soy sauce bottle (22 cm) (photo sheet 6: cols Front|Back|Side|Top, magenta key). Run: node props/soy2/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('soy2', await buildPhotoProp({
  name: 'soy_sauce_2', out: here + '../../assets/soy-sauce-2.glb', dir: here, src: here + '../sheet6.jpg', key: true,
  frontCell: { x: 92, y: 316, w: 176, h: 278 }, backCell: { x: 281, y: 316, w: 174, h: 278 }, topCell: { x: 684, y: 316, w: 206, h: 278 },
  length: 0.22, scale: 1, eps: 1.6,
}));
