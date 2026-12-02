// Doubanjiang jar, 13.5 cm (photo sheet 5, magenta key, front=col0 back=col2). Run: node props/doubanjiang/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('doubanjiang', await buildPhotoProp({
  name: 'doubanjiang_jar', out: here + '../../assets/doubanjiang-jar.glb', dir: here, src: here + '../sheet5.jpg', key: true,
  frontCell: { x: 8, y: 520, w: 240, h: 240 }, topCell: { x: 776, y: 520, w: 240, h: 240 }, backCell: { x: 520, y: 520, w: 240, h: 240 },
  length: 0.135, scale: 1, eps: 1.6,
}));
