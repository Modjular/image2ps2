// Chinese sausage (lap cheong) vacuum pack, 17.5 cm (photo sheet 7: cols Front|Side|Back|Top, magenta key). Run: node props/lapcheong/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('lapcheong', await buildPhotoProp({
  name: 'lap_cheong', out: here + '../../assets/lap-cheong.glb', dir: here, src: here + '../sheet7.jpg', key: true,
  frontCell: { x: 4, y: 4, w: 214, h: 290 }, sideCell: { x: 230, y: 4, w: 214, h: 290 }, backCell: { x: 454, y: 4, w: 214, h: 290 },
  length: 0.175, scale: 1, eps: 3,
}));
