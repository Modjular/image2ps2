// Chili sauce squeeze bottle, 20 cm (photo sheet 8: labelled grid, cols Front|Back|Side|Top, magenta key). Run: node props/chilisauce/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('chilisauce', await buildPhotoProp({
  name: 'chili_sauce', out: here + '../../assets/chili-sauce.glb', dir: here, src: here + '../sheet8.jpg', key: true,
  frontCell: { x: 202, y: 58, w: 160, h: 268 }, backCell: { x: 378, y: 58, w: 160, h: 268 }, topCell: { x: 730, y: 58, w: 160, h: 268 },
  length: 0.2, scale: 1, eps: 1.6,
}));
