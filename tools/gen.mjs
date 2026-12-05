// Cupboard props from text: FLUX-2-klein (Deep Infra) front view -> edit endpoint for back (+ side/top for boxes) -> props/<slug>/ -> GLB + manifest.
// Usage (repo root): NODE_USE_ENV_PROXY=1 node tools/gen.mjs [peas,coffee,...|all] [--redo]   Key is injected by the sandbox proxy; elsewhere set DEEPINFRA_TOKEN.
// ~$0.0056/image. Style: grungy Chinese grocery in grandma's pantry. Prompts are Chinese, label names stay English (the model can't spell Chinese).
import sharp from 'sharp'; import fs from 'node:fs/promises'; import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname, MODEL = 'black-forest-labs/FLUX-2-klein-9b', FRONT = 'black-forest-labs/FLUX-2-pro', API = 'https://api.deepinfra.com/v1/';
const STYLE = '风格：老式中国杂货铺里的复古食品包装。干净完好的表面，无污渍无磨损无划痕；印有复古插画，红黄金色调；标签上的英文产品名用粗体大字清晰印刷，拼写完全正确，旁边配少量中文小字作装饰；一张贴歪的价格贴纸或小印章作装饰；包装完好无变形。容器里的内容物保持其真实自然的颜色';
const TAIL = '正交视角，居中，完整展示物体并留有边距，画面中没有其他物体，均匀平光，无阴影，背景为纯平的洋红色';
const SAME = '保持完全相同的颜色和外形，背景仍为纯平洋红色，无阴影，正交视角，居中，完整显示';
const VIEW = { back: `同一件商品，从正后方看的背面正视图：背面有小号配料文字、营养成分表和条形码，${SAME}`, side: `同一件商品，只显示它窄的那一个侧面，正对镜头的侧面正视图，侧面上有少量文字和图案，${SAME}`, top: `同一件商品，从正上方垂直向下俯视的顶视图，只看到顶面，${SAME}` };
// group: [shape (zh), builder L=lathe B=box, builder opts, views to generate]
const G = {
  can: ['一个不透明的金属马口铁罐头，纸标签包裹整个罐身', 'L', 'eps:5', ['back']], tall: ['一个高圆筒形硬纸金属罐，印刷标签', 'L', 'eps:5', ['back']], soda: ['一个铝制易拉罐汽水', 'L', 'eps:5', ['back']],
  tea: ['一个圆形装饰茶叶铁盒', 'L', 'eps:5', ['back']], box: ['一个棱角分明的硬纸板方盒（刚性长方体，不是袋子），正面朝前', 'B', 'depth:0.33', ['back', 'side', 'top']], bag: ['一个纸袋，正面朝前', 'B', 'depth:0.3,bulge:0.016,seg:[8,10,4]', ['back', 'side', 'top']],
  jar: ['一个带金属盖和标签的玻璃罐，罐身完全不透明，内容物把整个罐身填满，玻璃不透出背景，无透明反光', 'L', 'eps:5', ['back']], bottle: ['一个带标签的瓶子，瓶身完全不透明（像不透明塑料或深色瓶），不透出背景，无透明反光', 'L', 'eps:5', ['back']], spice: ['一个带撒盖的小调料罐，罐身不透明，不透出背景，无透明反光', 'L', 'eps:5', ['back']],
  carton: ['一个纸质饮料盒（屋顶形盒顶，棱角分明）', 'B', 'depth:1,gable:0.25', ['back', 'side', 'top']], tub: ['一个带盖的塑料盒', 'L', 'eps:5', ['back']], fruit: ['一个完整的', 'L', 'eps:5', ['back']],
};
// group|English label name|content/colours (zh)|height cm
const ITEMS = `can|Peas|绿色标签，豌豆荚插画|10.5
can|Tomato soup|红色标签，番茄插画|10.5
can|Sweetcorn|黄色标签，玉米棒插画|10.5
can|Tuna|蓝色标签，金枪鱼插画|4
can|Peaches|橙色标签，桃子插画|10.5
can|Beets|紫色标签，甜菜根插画|10.5
tall|Coffee|棕色标签，咖啡豆插画|16
tall|Cocoa|深棕色标签，可可豆荚插画|14
tall|Oats|蓝色和奶油色标签，燕麦穗插画|20
tall|Rice|白色和红色标签，稻米插画|18
soda|Cola|红色罐身，白色波浪，磨损处露出银色金属而不是粉色|12.2
soda|Fizzy water|浅蓝色罐身，气泡图案，磨损处露出银色金属|12.2
tea|Earl Grey tea|藏青色铁盒，金色花纹|11
tea|Green tea|绿色铁盒，茶叶图案|11
tea|Chai|橙色和栗色铁盒|11
tea|Mint tea|薄荷绿铁盒，薄荷叶图案|11
box|Corn flakes|黄色，一碗玉米片插画|30
box|Choco puffs|棕色，巧克力球插画|30
box|Crackers|红色，苏打饼干插画|20
box|Spaghetti|蓝色意面盒，意大利面插画|25
box|Penne|黄色意面盒，通心粉插画|22
bag|Flour|奶油色纸袋，小麦插画|25
bag|Potatoes|棕色麻袋纸袋，土豆插画|30
jar|Strawberry jam|红色草莓酱，草莓标签|11
jar|Peanut butter|橙色标签，花生插画，里面是浅棕色花生酱|13
jar|Honey|里面是金黄色的琥珀蜂蜜，蜜蜂标签|12
jar|Pickled beets|里面是紫红色腌甜菜，标签有甜菜插画|14
jar|Mustard|里面是黄色芥末酱|10
jar|Salsa|里面是红色莎莎酱，辣椒标签|13
bottle|Olive oil|绿色玻璃瓶，橄榄标签|28
bottle|Vinegar|透明瓶，里面是深色醋|24
bottle|Maple syrup|琥珀色糖浆瓶，枫叶标签|17
bottle|Ketchup|红色塑料挤压瓶|20
bottle|Lime soda|绿色塑料瓶，青柠标签|25
bottle|Cream|白色瓶子，奶油色标签|14
bottle|Dish soap|黄色塑料瓶，泡泡图案|22
spice|Cinnamon|里面是棕色肉桂粉|10
spice|Paprika|里面是红色辣椒粉|10
spice|Oregano|里面是绿色干香草|10
spice|Salt|里面是白色盐|10
spice|Garlic paste|里面是米色蒜蓉酱|10
carton|Milk|白色，蓝色条纹|24
carton|Orange juice|橙色，橙子插画|24
box|Egg box|灰褐色蛋盒，合上盖子|7
tub|Berry yogurt|白色盒子，粉色盖子，浆果插画|7.5
tub|Plain yogurt|白色盒子，蓝色盖子|7.5
tub|Leftover stew|透明盒子，里面是棕色炖菜，白色盖子|9
tub|Butter|黄色黄油盒|6
tub|Cheese|橙色奶酪块，塑料包装|8
fruit|Apple|红苹果，带茎和叶子|8
fruit|Green apple|青苹果，带茎|8
fruit|Lemon|黄色柠檬|6
fruit|Cabbage|绿色圆白菜|18`.split('\n').map((l) => l.split('|'));
const slug = (n) => 'cup_' + n.toLowerCase().replace(/\W+/g, '_');
const args = process.argv.slice(2), redo = args.includes('--redo'), sel = (args.find((a) => !a.startsWith('--')) || '').split(',').filter(Boolean);
const todo = ITEMS.filter(([, n]) => sel.includes('all') || sel.map(slug).includes(slug(n)));
async function snap(buf) {   // flood-fill the border background to pure magenta so the pipeline's key works whatever tint the model chose
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, med = [0, 1, 2].map((c) => { const a = []; for (let i = 0; i < W; i++) a.push(data[i * 3 + c], data[((H - 1) * W + i) * 3 + c]); for (let j = 0; j < H; j++) a.push(data[j * W * 3 + c], data[(j * W + W - 1) * 3 + c]); return a.sort((x, y) => x - y)[a.length >> 1]; });
  const bg = (i) => { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; return Math.hypot(r - med[0], g - med[1], b - med[2]) < 90 || (g < 0.55 * Math.min(r, b) && Math.abs(r - b) < 0.3 * Math.max(r, b)); },   // + darker magenta shadows
    seen = new Uint8Array(W * H), st = [];
  const push = (i) => { if (!seen[i] && bg(i)) { seen[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (st.length) { const i = st.pop(), x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W); }
  for (let i = 0; i < W * H; i++) if (seen[i]) { data[i * 3] = 255; data[i * 3 + 1] = 0; data[i * 3 + 2] = 255; }
  return sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
const stat = { cost: 0, edits: 0 };
const auth = process.env.DEEPINFRA_TOKEN ? { authorization: 'Bearer ' + process.env.DEEPINFRA_TOKEN } : {};
const retry = async (f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 1) throw e; } };
const t2i = (prompt) => retry(async () => { const j = await (await fetch(`${API}openai/images/generations`, { method: 'POST', headers: { 'content-type': 'application/json', ...auth }, body: JSON.stringify({ model: FRONT, prompt, size: '768x1024', response_format: 'b64_json', n: 1 }) })).json(); stat.cost += 0.03; return Buffer.from(j.data[0].b64_json, 'base64'); });
const edit = (img, prompt) => retry(async () => { const f = new FormData(); f.set('model', MODEL); f.set('prompt', prompt); f.set('image', new Blob([img], { type: 'image/png' }), 'a.png'); stat.edits++;
  const r = await (await fetch(`${API}openai/images/edits`, { method: 'POST', headers: auth, body: f })).json(); return Buffer.from(r.data[0].b64_json, 'base64'); });
const manifestPath = root + 'assets/manifest.json', manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
await Promise.all(Array.from({ length: 4 }, async () => {   // 4 workers
  for (let it; (it = todo.shift());) {
    const [g, name, extra, cm] = it, [shape, kind, opts, views] = G[g], s = slug(name), dir = `${root}props/${s}/`, label = g === 'fruit' ? '' : `，主标签大字“${name.toUpperCase()}”`;
    await fs.mkdir(dir, { recursive: true });
    try {
      if (redo || !(await fs.stat(dir + 'concept.png').catch(() => 0))) {
        await fs.writeFile(dir + 'concept.png', await snap(await t2i(`产品渲染图：${shape}，${extra}${label}。${g === 'fruit' ? '写实水果摊水果，自然完好' : STYLE}。正视图，${TAIL}`)));
        const front = await fs.readFile(dir + 'concept.png');
        for (const v of views) await fs.writeFile(dir + v + '.png', await snap(await edit(front, VIEW[v])));
      }
      const names = ['concept', ...views], tile = async (n) => sharp(await sharp(dir + n + '.png').trim({ background: '#ff00ff', threshold: 12 }).extend({ top: 6, bottom: 6, left: 6, right: 6, background: '#ff00ff' }).toBuffer()).resize(512, 768, { fit: 'contain', background: '#ff00ff' }).png().toBuffer();
      await sharp({ create: { width: 512 * names.length, height: 768, channels: 3, background: '#ff00ff' } }).composite(await Promise.all(names.map(async (n, i) => ({ input: await tile(n), left: i * 512, top: 0 })))).png().toFile(dir + 'sheet.png');
      const cell = (i) => `{ x: ${i * 512 + 4}, y: 4, w: 504, h: 760 }`, lib = kind === 'L' ? 'buildPhotoProp' : 'buildBox4';
      const args = kind === 'L' ? `frontCell: ${cell(0)}, backCell: ${cell(1)}, scale: 0.25, quality: 68,` : `cells: { ${names.map((n, i) => `${n === 'concept' ? 'front' : n}: ${cell(i)}`).join(', ')} }, texH: 160, quality: 70,`;
      await fs.writeFile(dir + 'build.mjs', `// ${name} (${cm} cm). Generated by tools/gen.mjs (${name.toLowerCase()} --redo): sheet.png = front|${views.join('|')} tiles on magenta.\nimport { ${lib} } from '../../tools/lib.mjs';\nconst here = new URL('.', import.meta.url).pathname;\nconsole.log('${s}', await ${lib}({\n  name: '${s}', out: here + '../../assets/${s}.glb', dir: here, src: here + 'sheet.png', key: true, ${args}\n  length: ${cm / 100}, ${opts},\n}));\n`);
      await import(pathToFileURL(dir + 'build.mjs').href);
      if (!manifest.some((m) => m.prop === s)) manifest.push({ name, file: s + '.glb', prop: s });
    } catch (e) { console.log('FAIL', name, e.message); }
  }
}));
await fs.writeFile(manifestPath, '[\n' + manifest.map((m) => '  ' + JSON.stringify(m).replace(/,"/g, ', "').replace(/":/g, '": ')).join(',\n') + '\n]\n');
console.log(`spent ~$${(stat.cost + stat.edits * 0.0056).toFixed(3)} (${stat.edits} edits estimated at $0.0056)`);
