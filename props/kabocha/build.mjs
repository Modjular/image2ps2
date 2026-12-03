// Half kabocha, cling-wrapped, 24 cm across (photo sheet 7 row 4: cut face = top disc, dome from side/back views). Run: node props/kabocha/build.mjs
import { buildPhotoProp, silhouetteKey } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname, src = here + '../sheet7.jpg';
const frontCell = { x: 678, y: 904, w: 214, h: 288 };   // half dome seen from the side, cut face up
const s = await silhouetteKey(src, frontCell), wpx = Math.max(...s.map((r) => r.r - r.l));
console.log('kabocha', await buildPhotoProp({
  name: 'kabocha_half', out: here + '../../assets/kabocha-half.glb', dir: here, src, key: true,
  frontCell, backCell: { x: 454, y: 904, w: 214, h: 288 }, topCell: { x: 4, y: 904, w: 214, h: 288 },
  mpp: 0.24 / wpx, scale: 1, eps: 1.8,
}));
