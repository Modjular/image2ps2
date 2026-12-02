// Fermented bean curd jar, 12 cm (photo sheet 5, magenta key, front=col0 back=col2). Run: node props/beancurd/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('beancurd', await buildPhotoProp({
  name: 'bean_curd_jar', out: here + '../../assets/bean-curd-jar.glb', dir: here, src: here + '../sheet5.jpg', key: true,
  frontCell: { x: 8, y: 264, w: 240, h: 240 }, topCell: { x: 776, y: 264, w: 240, h: 240 }, backCell: { x: 520, y: 264, w: 240, h: 240 },
  length: 0.12, scale: 1, eps: 1.6,
}));
