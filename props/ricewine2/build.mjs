// Rice wine bottle, 27.5 cm (photo sheet 3, magenta key, front=col0 back=col2). Run: node props/ricewine2/build.mjs
import { buildPhotoProp, layDown } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('ricewine2', await buildPhotoProp({
  name: 'rice_wine_2', out: here + '../../assets/rice-wine-2.glb', dir: here, src: here + '../sheet3.jpg', key: true,
  frontCell: { x: 8, y: 264, w: 240, h: 240 }, topCell: { x: 776, y: 264, w: 240, h: 240 }, backCell: { x: 520, y: 264, w: 240, h: 240 },
  length: 0.275, scale: 1, eps: 1.8,
}));
