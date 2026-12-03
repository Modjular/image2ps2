// Jasmine rice bag, 40 cm: elliptical loft from front + side outlines (photo sheet 6: cols Front|Back|Side|Top, magenta key). Run: node props/ricebag/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('ricebag', await buildPhotoProp({
  name: 'rice_bag', out: here + '../../assets/rice-bag.glb', dir: here, src: here + '../sheet6.jpg', key: true,
  frontCell: { x: 92, y: 607, w: 176, h: 287 }, backCell: { x: 281, y: 607, w: 174, h: 287 }, sideCell: { x: 469, y: 607, w: 202, h: 287 },
  length: 0.4, scale: 1, eps: 1.6,
}));
