// Soy sauce bottle, 25.5 cm (photo sheet 4, magenta key, front=col0 back=col2). Run: node props/soysauce/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('soysauce', await buildPhotoProp({
  name: 'soy_sauce', out: here + '../../assets/soy-sauce.glb', dir: here, src: here + '../sheet4.jpg', key: true,
  frontCell: { x: 8, y: 786, w: 240, h: 228 }, topCell: { x: 776, y: 786, w: 240, h: 228 }, backCell: { x: 520, y: 786, w: 240, h: 228 },
  length: 0.255, scale: 1, eps: 1.8,
}));
