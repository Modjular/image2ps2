// Half kabocha, cling-wrapped, 24 cm across (photo sheet 7 row 4). Seamless: the exterior photo (col 3) is projected once over the whole dome,
// the cut face (col 1) is the front disc, the side photo (col 4) gives the dome profile. Run: node props/kabocha/build.mjs
import { buildDomeProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('kabocha', await buildDomeProp({
  name: 'kabocha_half', out: here + '../../assets/kabocha-half.glb', dir: here, src: here + '../sheet7.jpg',
  profileCell: { x: 678, y: 904, w: 214, h: 288 }, domeCell: { x: 454, y: 904, w: 214, h: 288 }, faceCell: { x: 4, y: 904, w: 214, h: 288 },
  width: 0.24,
}));
