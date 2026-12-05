// Cupboard props from text: FLUX (Deep Infra) front-view render on magenta -> props/<slug>/{concept.png,build.mjs} -> assets/<slug>.glb + manifest entry.
// Usage (repo root): NODE_USE_ENV_PROXY=1 node tools/gen.mjs [peas,coffee,...|all] [--redo]   Key is injected by the sandbox proxy; elsewhere set DEEPINFRA_TOKEN. ~$0.0056/image.
import sharp from 'sharp'; import fs from 'node:fs/promises'; import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname, MODEL = 'black-forest-labs/FLUX-2-klein-9b';
// group: [shape phrase, builder, builder opts, w x h]   (builder: L = lathe from silhouette, B = front box)
const G = {
  can: ['a tin can with a paper label', 'L', 'eps:3', 512, 768], tall: ['a tall cylindrical canister with a printed label', 'L', 'eps:3', 512, 768], soda: ['an aluminium soda can', 'L', 'eps:3', 512, 768],
  tea: ['a decorative round tea tin', 'L', 'eps:3', 512, 768], box: ['a cardboard food box, front face only', 'B', 'depth:0.33', 512, 768], bag: ['a paper bag, front view', 'B', 'depth:0.5,bulge:0.012', 512, 768],
  jar: ['a glass jar with a metal lid and a label', 'L', 'eps:3', 512, 768], bottle: ['a bottle with a label', 'L', 'eps:3', 512, 768], spice: ['a small glass spice jar with a shaker lid', 'L', 'eps:3', 512, 768],
  carton: ['a cardboard drinks carton', 'B', 'depth:0.9', 512, 768], tub: ['a lidded plastic tub', 'L', 'eps:3', 512, 768], fruit: ['a single whole', 'L', 'eps:3', 512, 768],
};
// group|name|extra prompt|height cm
const ITEMS = `can|Peas|green label, pea pod, text PEAS|10.5
can|Tomato soup|red label, tomato, text TOMATO SOUP|10.5
can|Sweetcorn|yellow label, corn cob, text SWEETCORN|10.5
can|Tuna|blue label, fish, text TUNA|4
can|Peaches|orange label, peach, text PEACHES|10.5
can|Beets|purple label, beetroot, text BEETS|10.5
tall|Coffee|brown label, coffee beans, text COFFEE|16
tall|Cocoa|dark brown label, cocoa pod, text COCOA|14
tall|Oats|blue and cream label, oat stalks, text OATS|20
tall|Rice|white and red label, rice grains, text RICE|18
soda|Cola|red can, white wave, text COLA|12.2
soda|Fizzy water|light blue can, bubbles, text FIZZY WATER|12.2
tea|Earl Grey tea|navy tin with gold ornament, text EARL GREY|11
tea|Green tea|green tin with leaf, text GREEN TEA|11
tea|Chai|orange and maroon tin, text CHAI|11
tea|Mint tea|mint green tin with mint leaves, text MINT TEA|11
box|Corn flakes|cereal box, yellow, bowl of corn flakes, text CORN FLAKES|30
box|Choco puffs|cereal box, brown, chocolate puffs, text CHOCO PUFFS|30
box|Crackers|red box, crackers, text CRACKERS|20
box|Spaghetti|blue pasta box, spaghetti, text SPAGHETTI|25
box|Penne|yellow pasta box, penne, text PENNE|22
bag|Flour|cream paper bag, wheat, text FLOUR|25
bag|Potatoes|brown sack, potatoes, text POTATOES|30
jar|Strawberry jam|red label, strawberry, text STRAWBERRY JAM, red jam|11
jar|Peanut butter|orange label, peanuts, text PEANUT BUTTER|13
jar|Honey|golden honey, bee on label, text HONEY|12
jar|Pickled beets|purple beets in jar, text PICKLED BEETS|14
jar|Mustard|yellow mustard in jar, text MUSTARD|10
jar|Salsa|red salsa in jar, chilli label, text SALSA|13
bottle|Olive oil|green glass, olive label, text OLIVE OIL|28
bottle|Vinegar|clear bottle with dark vinegar, text VINEGAR|24
bottle|Maple syrup|amber syrup bottle, maple leaf, text MAPLE SYRUP|17
bottle|Ketchup|red plastic squeeze bottle, text KETCHUP|20
bottle|Lime soda|green plastic bottle, limes, text LIME SODA|25
bottle|Cream|white bottle, text CREAM|14
bottle|Dish soap|yellow plastic bottle, bubbles, text DISH SOAP|22
spice|Cinnamon|brown spice, text CINNAMON|10
spice|Paprika|red spice, text PAPRIKA|10
spice|Oregano|green herb, text OREGANO|10
spice|Salt|white salt, text SALT|10
spice|Garlic paste|beige paste, garlic, text GARLIC PASTE|10
carton|Milk|white gable-top milk carton, blue stripe, text MILK|24
carton|Orange juice|orange juice carton, oranges, text ORANGE JUICE|24
carton|Egg box|grey-brown egg carton closed lid, text EGGS|7
tub|Berry yogurt|white tub, pink lid, berries, text BERRY YOGURT|7.5
tub|Plain yogurt|white tub, blue lid, text PLAIN YOGURT|7.5
tub|Leftover stew|clear tub with brown stew, white lid|9
tub|Butter|yellow butter tub, text BUTTER|6
tub|Cheese|orange cheese block in plastic wrap, text CHEESE|8
fruit|Apple|red apple with stem and leaf|8
fruit|Green apple|green apple with stem|8
fruit|Lemon|yellow lemon|6
fruit|Cabbage|green round cabbage|18`.split('\n').map((l) => l.split('|'));
const slug = (n) => 'cup_' + n.toLowerCase().replace(/\W+/g, '_');
const want = (process.argv[2] || '').split(',').filter((s) => s && s !== 'all' && !s.startsWith('--')).map((s) => slug(s)), redo = process.argv.includes('--redo');
const todo = ITEMS.filter(([, n]) => !want.length || want.includes(slug(n)) || process.argv[2] === 'all');
async function snap(buf) {   // flood-fill the border background to pure magenta so the pipeline's key works whatever tint the model chose
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, med = [0, 1, 2].map((c) => { const a = []; for (let i = 0; i < W; i++) a.push(data[i * 3 + c], data[((H - 1) * W + i) * 3 + c]); for (let j = 0; j < H; j++) a.push(data[j * W * 3 + c], data[(j * W + W - 1) * 3 + c]); return a.sort((x, y) => x - y)[a.length >> 1]; });
  const bg = (i) => Math.hypot(data[i * 3] - med[0], data[i * 3 + 1] - med[1], data[i * 3 + 2] - med[2]) < 90, seen = new Uint8Array(W * H), st = [];
  const push = (i) => { if (!seen[i] && bg(i)) { seen[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (st.length) { const i = st.pop(), x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W); }
  for (let i = 0; i < W * H; i++) if (seen[i]) { data[i * 3] = 255; data[i * 3 + 1] = 0; data[i * 3 + 2] = 255; }
  return sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
let total = 0;
const manifestPath = root + 'assets/manifest.json', manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
await Promise.all(Array.from({ length: 4 }, async () => {   // 4 workers
  for (let it; (it = todo.shift());) {
    const [g, name, extra, cm] = it, [shape, kind, opts, w, h] = G[g], s = slug(name), dir = `${root}props/${s}/`; await fs.mkdir(dir, { recursive: true });
    if (redo || !(await fs.stat(dir + 'concept.png').catch(() => 0))) {
      const prompt = `Product render of ${shape} of ${name.toLowerCase()}: ${extra}. Straight-on orthographic front view, centred, the whole object visible with a margin, no other objects, flat even lighting, no shadow, background is a perfectly flat solid pure magenta colour`;
      const r = await (await fetch(`https://api.deepinfra.com/v1/inference/${MODEL}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, width: w, height: h }) })).json();
      if (!r.images) { console.log('FAIL', name, JSON.stringify(r).slice(0, 200)); continue; }
      total += r.inference_status.cost; await fs.writeFile(dir + 'concept.png', await snap(Buffer.from(r.images[0].split(',')[1], 'base64')));
    }
    const o = (k) => /[LB]/.test(kind) ? opts : '', cell = `{ x: 4, y: 4, w: ${w - 8}, h: ${h - 8} }`;
    await fs.writeFile(dir + 'build.mjs', `// ${name} (${cm} cm), generated front view: node tools/gen.mjs ${name.toLowerCase()} --redo\nimport { ${kind === 'L' ? 'buildPhotoProp' : 'buildFrontBox'} } from '../../tools/lib.mjs';\nconst here = new URL('.', import.meta.url).pathname;\nconsole.log('${s}', await ${kind === 'L' ? 'buildPhotoProp' : 'buildFrontBox'}({\n  name: '${s}', out: here + '../../assets/${s}.glb', dir: here, src: here + 'concept.png', key: true, frontCell: ${cell},\n  length: ${cm / 100}, ${kind === 'L' ? 'scale: 0.4, ' : ''}${opts},\n}));\n`);
    try { await import(pathToFileURL(dir + 'build.mjs').href); } catch (e) { console.log('BUILD FAIL', name, e.message); continue; }
    if (!manifest.some((m) => m.prop === s)) manifest.push({ name, file: s + '.glb', prop: s });
  }
}));
await fs.writeFile(manifestPath, '[\n' + manifest.map((m) => '  ' + JSON.stringify(m).replace(/,"/g, ', "').replace(/":/g, '": ').replace('{"', '{"')).join(',\n') + '\n]\n');
console.log('spent $' + total.toFixed(4));
