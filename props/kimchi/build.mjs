// Kimchi jar, 14 cm (photo sheet 8: labelled grid, cols Front|Back|Side|Top, magenta key). Run: node props/kimchi/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('kimchi', await buildPhotoProp({
  name: 'kimchi_jar', out: here + '../../assets/kimchi-jar.glb', dir: here, src: here + '../sheet8.jpg', key: true,
  frontCell: { x: 202, y: 654, w: 160, h: 268 }, backCell: { x: 378, y: 654, w: 160, h: 268 }, topCell: { x: 730, y: 654, w: 160, h: 268 },
  length: 0.14, scale: 1, eps: 1.6,
}));
