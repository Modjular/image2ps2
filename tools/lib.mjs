// Shared helpers for the PS2-style prop builds (Node + three.js geometry, sharp atlas, gltf-transform export).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, weld, quantize, prune, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs/promises';

// ---------- atlas ----------
export class Atlas {
  constructor(w, h = w, alpha = false) { this.w = w; this.h = h; this.alpha = alpha; this.ops = []; }
  /** Crop sr (source px) of an image and resample it into dr (atlas px). */
  async crop(src, sr, dr, key = null) {   // key=[r,g,b]: replace key-coloured background + blended fringe with nearest object pixel
    let img = sharp(src).extract({ left: sr.x, top: sr.y, width: sr.w, height: sr.h });
    if (key) {
      const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const W = info.width, fg = (x, y) => { const i = (y * W + x) * 3, r = data[i], g = data[i + 1], b = data[i + 2];
        return Math.hypot(r - key[0], g - key[1], b - key[2]) > 190 && Math.min(r, b) - g < 35; };
      const R = 3, H = info.height, has = [];   // erode R px so blended (salmon/pink) edge pixels never get copied outward
      for (let y = 0; y < H; y++) {
        const raw = []; for (let x = 0; x < W; x++) raw.push(fg(x, y));
        const ok = raw.map((v, x) => { for (let k = -R; k <= R; k++) if (raw[x + k] === false) return false; return v; });
        has.push(ok.includes(true));
        if (!has[y]) continue;
        const row = Buffer.from(data.subarray(y * W * 3, (y + 1) * W * 3));
        for (let x = 0; x < W; x++) {
          if (ok[x]) continue;
          let d = 1; while ((x - d < 0 || !ok[x - d]) && (x + d >= W || !ok[x + d])) d++;
          const n = x - d >= 0 && ok[x - d] ? x - d : x + d;
          for (let c = 0; c < 3; c++) data[(y * W + x) * 3 + c] = row[n * 3 + c];
        }
      }
      for (let y = 0; y < H; y++) {   // rows with no clean pixels (thin tips): copy the nearest clean row
        if (has[y]) continue;
        let d = 1; while ((y - d < 0 || !has[y - d]) && (y + d >= H || !has[y + d])) { d++; if (d > H) break; }
        const n = y - d >= 0 && has[y - d] ? y - d : y + d;
        if (n >= 0 && n < H) data.copy(data, y * W * 3, n * W * 3, (n + 1) * W * 3);
      }
      img = sharp(data, { raw: { width: W, height: info.height, channels: 3 } });
    }
    const input = await img
      .resize(dr.w, dr.h, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    this.ops.push({ input, left: dr.x, top: dr.y });
  }
  /** Paint an SVG snippet (sized to dr) into dr. */
  async svg(dr, inner) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${dr.w}" height="${dr.h}">${inner}</svg>`;
    this.ops.push({ input: await sharp(Buffer.from(s)).png().toBuffer(), left: dr.x, top: dr.y });
  }
  async raw(rgba, w, h, dr) {   // insert a raw RGBA buffer, resampled into dr
    const input = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).resize(dr.w, dr.h, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    this.ops.push({ input, left: dr.x, top: dr.y });
  }
  async png() {
    return sharp({ create: { width: this.w, height: this.h, channels: this.alpha ? 4 : 3, background: this.alpha ? { r: 0, g: 0, b: 0, alpha: 0 } : '#808080' } })
      .composite(this.ops).png().toBuffer();
  }
}

/** Atlas rect + (fu,fv) in 0..1 (fv=0 is the TOP of the rect) -> glTF uv (v down, flipY=false). 0.5px inset stops bleed. */
export function rectUV(r, S, fu, fv) {
  const i = 0.5;
  const sw = S.w ?? S, sh = S.h ?? S;   // S: number (square) or {w,h}
  return [(r.x + i + fu * (r.w - 2 * i)) / sw, (r.y + i + fv * (r.h - 2 * i)) / sh];
}

// ---------- geometry ----------
/**
 * Box whose faces are UV-mapped to atlas rects, with a soft "pillow" bulge along each face normal.
 * faces: { px, nx, py, ny, pz, nz } -> { rect, flip? }. Origin: bottom centre, front = +Z.
 */
export function pillowBox({ W, H, D, seg = [4, 4, 2], bulge = 0, gable = 0, faces, S }) {
  const g = new THREE.BoxGeometry(W, H, D, ...seg);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const order = ['px', 'nx', 'py', 'ny', 'pz', 'nz']; // BoxGeometry group order
  const hw = W / 2, hh = H / 2, hd = D / 2;
  for (let gi = 0; gi < 6; gi++) {
    const grp = g.groups[gi], f = faces[order[gi]];
    const start = grp.start, count = grp.count;
    const seen = new Set();
    for (let k = start; k < start + count; k++) seen.add(g.index.getX(k));
    for (const i of seen) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let fu, fv;
      switch (order[gi]) {
        case 'pz': fu = (x + hw) / W; fv = 1 - (y + hh) / H; break;
        case 'nz': fu = 1 - (x + hw) / W; fv = 1 - (y + hh) / H; break;
        case 'px': fu = 1 - (z + hd) / D; fv = 1 - (y + hh) / H; break;
        case 'nx': fu = (z + hd) / D; fv = 1 - (y + hh) / H; break;
        case 'py': fu = (x + hw) / W; fv = (z + hd) / D; break;
        case 'ny': fu = (x + hw) / W; fv = 1 - (z + hd) / D; break;
      }
      if (f.flip) { fu = 1 - fu; fv = 1 - fv; }
      uv.setXY(i, ...rectUV(f.rect, S, fu, fv));
      // pillow: push along the face normal, zero at the face edges so the box stays closed
      const ax = Math.abs(x / hw), ay = Math.abs(y / hh), az = Math.abs(z / hd);
      let fall;
      if (order[gi][1] === 'z') fall = (1 - ax * ax) * (1 - ay * ay);
      else if (order[gi][1] === 'x') fall = (1 - az * az) * (1 - ay * ay);
      else fall = (1 - ax * ax) * (1 - az * az);
      const n = order[gi][1];
      const sign = order[gi][0] === 'p' ? 1 : -1;
      if (n === 'x') pos.setX(i, x + sign * bulge * fall);
      if (n === 'y') pos.setY(i, y + sign * bulge * fall);
      if (n === 'z') pos.setZ(i, z + sign * bulge * fall);
    }
  }
  if (gable) for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) + hh - (H - gable * H)) / (gable * H); if (t > 0) pos.setZ(i, pos.getZ(i) * (1 - Math.min(1, t))); }   // gable roof: top ring pinched to a ridge along X
  g.computeVertexNormals();
  g.translate(0, hh, 0);
  return g;
}

/** Lathe part (profile bottom->top, r first). uvFn(u, y) -> [u,v] in atlas uv. u is 0 at the back, 0.5 at the front. */
export function lathePart(points, segs, uvFn) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs, Math.PI, Math.PI * 2);
  g.normalizeNormals();
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...uvFn(uv.getX(i), pos.getY(i)));
  return g;
}

/** Flat disc facing up (+Y) or down, planar UVs into a (square-ish) atlas rect. */
export function disc(r, y, segs, up, uvFn) {
  const g = new THREE.CircleGeometry(r, segs);
  g.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
  g.translate(0, y, 0);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...uvFn(pos.getX(i), pos.getZ(i)));
  return g;
}

export function mergeParts(parts) {
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return mergeGeometries(parts, false);
}

// ---------- vertex AO + soft key light -> COLOR_0 ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function bakeAO(geo, samples = 48) {
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3()).length();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  const ray = new THREE.Raycaster(); ray.near = 0.004; ray.far = size / 3;   // near: ignore hits within ~4mm (a lid disc just above a rim vertex must not darken it)
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
  const col = new Float32Array(n * 3), cache = new Map(), rand = rng(1234);
  const light = new THREE.Vector3(0.4, 1, 0.3).normalize();
  for (let i = 0; i < n; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i), nn = new THREE.Vector3().fromBufferAttribute(nor, i).normalize();
    const key = [p, nn].map(v => v.toArray().map(c => c.toFixed(4)).join(',')).join('|');
    let c = cache.get(key);
    if (c === undefined) {
      const t = Math.abs(nn.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const b1 = new THREE.Vector3().crossVectors(nn, t).normalize(), b2 = new THREE.Vector3().crossVectors(nn, b1);
      let hits = 0;
      for (let s = 0; s < samples; s++) {
        const r1 = rand(), r2 = rand(), r = Math.sqrt(r1), phi = 2 * Math.PI * r2;
        const d = b1.clone().multiplyScalar(r * Math.cos(phi)).addScaledVector(b2, r * Math.sin(phi)).addScaledVector(nn, Math.sqrt(1 - r1));
        ray.set(p.clone().addScaledVector(nn, 0.003), d);
        if (ray.intersectObject(mesh, false).length) hits++;
      }
      const ao = 1 - hits / samples;
      const k = 0.55 + 0.45 * Math.max(0, nn.dot(light));
      c = Math.min(1, (0.35 + 0.65 * ao) * (0.8 + 0.2 * k));
      cache.set(key, c);
    }
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// ---------- export + slim pass ----------
export async function exportGLB({ name, geo, atlasPng, out, alpha = false, quality = 80 }) {
  const doc = new Document();
  const buf = doc.createBuffer();
  const mk = (type, arr, a) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const idx = geo.index ? Uint16Array.from(geo.index.array) : null;
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', mk('VEC3', new Float32Array(geo.attributes.position.array)))
    .setAttribute('NORMAL', mk('VEC3', new Float32Array(geo.attributes.normal.array)))
    .setAttribute('TEXCOORD_0', mk('VEC2', new Float32Array(geo.attributes.uv.array)))
    .setAttribute('COLOR_0', mk('VEC3', new Float32Array(geo.attributes.color.array)))
    .setIndices(mk('SCALAR', idx));
  const tex = doc.createTexture(name + '_atlas').setImage(new Uint8Array(atlasPng)).setMimeType('image/png');
  const mat = doc.createMaterial(name).setBaseColorTexture(tex).setRoughnessFactor(0.8).setMetallicFactor(0);
  if (alpha) mat.setAlphaMode('MASK').setAlphaCutoff(0.5);   // cut-out cards
  prim.setMaterial(mat);
  const mesh = doc.createMesh(name).addPrimitive(prim);
  const node = doc.createNode(name).setMesh(mesh);
  doc.createScene('AuxScene').addChild(node);

  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  await doc.transform(
    dedup(), weld(),
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality }),
  );
  await io.write(out, doc);
  const size = (await fs.stat(out)).size;
  const tris = idx.length / 3;
  return { tris, verts: geo.attributes.position.count, bytes: size };
}

// ---------- photo-driven lathes (front + back product photos on a plain background) ----------
/** Per-row left/right extents of the object in a photo cell (cell = {x,y,w,h} in source px). Returns absolute source px. */
async function silhouetteColor(src, cell, { thr = 34, margin = 6 } = {}) {
  const { data, info } = await sharp(src).extract({ left: cell.x, top: cell.y, width: cell.w, height: cell.h })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, rows = [];
  const px = (x, y, c) => data[(y * W + x) * 3 + c];
  for (let y = 0; y < info.height; y++) {
    const bg = [0, 1, 2].map((c) => { let s = 0; for (let k = 0; k < 6; k++) s += px(margin + k, y, c) + px(W - 1 - margin - k, y, c); return s / 12; });
    let best = null, run = null, gap = 0;
    for (let x = margin + 6; x < W - margin - 6; x++) {
      const d = Math.hypot(px(x, y, 0) - bg[0], px(x, y, 1) - bg[1], px(x, y, 2) - bg[2]);
      if (d > thr) { if (!run) run = { l: x, r: x }; run.r = x; gap = 0; }
      else if (run && ++gap > 5) { if (!best || run.r - run.l > best.r - best.l) best = run; run = null; gap = 0; }
    }
    if (run && (!best || run.r - run.l > best.r - best.l)) best = run;
    rows.push(best && best.r - best.l >= 3 ? { l: best.l + cell.x, r: best.r + cell.x } : null);
  }
  const ys = rows.map((r, i) => (r ? i : -1)).filter((i) => i >= 0);
  const top = ys[0], bot = ys[ys.length - 1], out = [];
  for (let y = top; y <= bot; y++) out.push({ y: y + cell.y, ...(rows[y] || out[out.length - 1]) });
  const med = (a, i, k) => { const w = a.slice(Math.max(0, i - k), i + k + 1).sort((p, q) => p - q); return w[w.length >> 1]; };
  const ls = out.map((o) => o.l), rs = out.map((o) => o.r);
  return out.map((o, i) => ({ y: o.y, l: med(ls, i, 2), r: med(rs, i, 2) }));
}

/** Ramer-Douglas-Peucker on indices 0..n-1; err(i, a, b) = deviation of point i from the a-b chord. Returns kept indices. */
export function rdp(n, err, eps) {
  const keep = new Set([0, n - 1]);
  (function rec(a, b) {
    let m = -1, md = eps;
    for (let i = a + 1; i < b; i++) { const d = err(i, a, b); if (d > md) { md = d; m = i; } }
    if (m >= 0) { keep.add(m); rec(a, m); rec(m, b); }
  })(0, n - 1);
  return [...keep].sort((p, q) => p - q);
}

/**
 * Lathe whose outline, centre-line and texture all come from front/back photos.
 * front/back: silhouette() rows. Atlas rects frontRect/backRect receive the cropped photos.
 * mpp = metres per source px. Axis is vertical, front photo faces +Z, origin at the bottom centre.
 */
export function photoLathe({ front, back, frontRect, backRect, S, mpp, eps = 1.5, segs = 8, shrink = 1.5, wobble = false, tip = true, capTop = false, sideRows = null }) {
  const ext = (rows) => ({ top: rows[0].y, bot: rows[rows.length - 1].y,
    lo: Math.min(...rows.map((r) => r.l)), hi: Math.max(...rows.map((r) => r.r)) });
  const F = ext(front), B = ext(back);
  const cx = (r) => (r.l + r.r) / 2, hw = (r) => Math.max(0.5, (r.r - r.l) / 2 - shrink);
  const cx0 = wobble ? (F.lo + F.hi) / 2 : null, cx0f = (F.lo + F.hi) / 2, cx0b = (B.lo + B.hi) / 2;
  const keep = rdp(front.length, (i, a, b) => {
    const t = (i - a) / (b - a);
    const dw = Math.abs(hw(front[i]) - (hw(front[a]) * (1 - t) + hw(front[b]) * t));
    const dc = wobble ? Math.abs(cx(front[i]) - (cx(front[a]) * (1 - t) + cx(front[b]) * t)) : 0;
    return Math.max(dw, dc);
  }, eps);
  // sideRows (silhouette of the side view): elliptical rings, half-depth taken from the side outline at the same relative height
  let rzOf = null;
  if (sideRows) {
    const SE = ext(sideRows), k = (F.bot - F.top) / (SE.bot - SE.top);
    rzOf = (y) => { const f = (y - F.top) / (F.bot - F.top), n = sideRows.length - 1, s = sideRows[Math.min(n, Math.max(0, Math.round(f * n)))];
      return Math.max(0.5, ((s.r - s.l) / 2 - shrink) * k); };
  }
  const rows = keep.map((i) => ({ y: front[i].y, r: hw(front[i]), c: wobble ? cx(front[i]) : cx0f, z: rzOf ? rzOf(front[i].y) : null }));
  if (tip) {   // photo rows run top->bottom: unshift = top tip (skipped when a flat lid disc closes the top), push = bottom tip
    if (!capTop) rows.unshift({ y: rows[0].y - 0.5, r: 0.01, c: rows[0].c, z: rzOf ? 0.01 : null });
    rows.push({ y: rows[rows.length - 1].y + 0.5, r: 0.01, c: rows[rows.length - 1].c, z: rzOf ? 0.01 : null }); }
  // profile is bottom->top, so reverse (photo y grows downward)
  rows.reverse();
  const bottomY = rows[0].y, scaleB = (B.bot - B.top) / (F.bot - F.top);
  const crop = (E, rect) => ({ x: E.lo - 1, y: E.top, w: E.hi - E.lo + 3, h: E.bot - E.top + 1, rect });
  const cf = crop(F, frontRect), cb = crop(B, backRect);
  const half = (isFront) => {
    const pts = rows.map((r) => new THREE.Vector2(r.r * mpp, (bottomY - r.y) * mpp));
    const g = new THREE.LatheGeometry(pts, segs, isFront ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    g.normalizeNormals();   // three leaves the last ring's normal un-normalized (~1e-3): it quantizes to 0 = black
    const pos = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal;
    const ring = rows.length;
    for (let i = 0; i < pos.count; i++) {
      const j = i % ring, off = (rows[j].c - cx0f) * mpp;   // centre-line offset (eggplant bend)
      pos.setX(i, pos.getX(i) + off);
      if (rows[j].z) {   // ellipse ring: squash z, and fix the horizontal normal (n ~ (x/a^2, z/b^2))
        const sc = rows[j].z / rows[j].r; pos.setZ(i, pos.getZ(i) * sc);
        const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i) / sc, l = Math.hypot(nx, ny, nz) || 1;
        nor.setXYZ(i, nx / l, ny / l, nz / l);
      }
      const x = pos.getX(i), y = pos.getY(i);
      const ypx = bottomY - y / mpp;
      let u, v;
      if (isFront) { u = (cx0f + x / mpp - cf.x) / cf.w; v = (ypx - cf.y) / cf.h; }
      else { u = (cx0b - scaleB * (x / mpp) - cb.x) / cb.w; v = (B.top + (ypx - F.top) * scaleB - cb.y) / cb.h; }
      uv.setXY(i, ...rectUV(isFront ? cf.rect : cb.rect, S, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))));
    }
    return g;
  };
  const top = rows[rows.length - 1];
  return { geo: mergeParts([half(true), half(false)]), cropF: cf, cropB: cb, topR: top.r * mpp, topY: (bottomY - top.y) * mpp };
}

/** Per-row object extents from horizontal edge gradients (robust to soft shadows and clear glass). Absolute source px. */
export async function silhouette(src, cell, { thr = 16, margin = 8, minW = 4 } = {}) {
  const { data, info } = await sharp(src).extract({ left: cell.x, top: cell.y, width: cell.w, height: cell.h })
    .greyscale().blur(1.2).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, rows = [];
  for (let y = 0; y < info.height; y++) {
    let l = -1, r = -1;
    for (let x = margin + 3; x < W - margin - 3; x++) {
      const g = Math.abs(data[y * W + x + 2] - data[y * W + x - 2]);
      if (g > thr) { if (l < 0) l = x; r = x; }
    }
    rows.push(l >= 0 && r - l >= minW ? { l: l + 2 + cell.x, r: r - 2 + cell.x } : null);
  }
  const ys = rows.map((r, i) => (r ? i : -1)).filter((i) => i >= 0);
  const out = [];
  for (let y = ys[0]; y <= ys[ys.length - 1]; y++) out.push({ y: y + cell.y, ...(rows[y] || out[out.length - 1]) });
  const med = (a, i, k) => { const w = a.slice(Math.max(0, i - k), i + k + 1).sort((p, q) => p - q); return w[w.length >> 1]; };
  const ls = out.map((o) => o.l), rs = out.map((o) => o.r);
  return out.map((o, i) => ({ y: o.y, l: med(ls, i, 3), r: med(rs, i, 3) }));
}

function patchRows(rows, y0, y1) {   // linearly bridge a dropout (e.g. clear glass) between rows y0-1 and y1+1
  const a = rows.find((r) => r.y === y0 - 1), b = rows.find((r) => r.y === y1 + 1);
  return rows.map((r) => { if (r.y < y0 || r.y > y1) return r; const t = (r.y - a.y) / (b.y - a.y);
    return { y: r.y, l: Math.round(a.l + (b.l - a.l) * t), r: Math.round(a.r + (b.r - a.r) * t) }; });
}

/**
 * One call = whole photo prop: silhouettes -> lathe -> atlas (front+back crops side by side) -> AO -> slim GLB.
 * frontCell/backCell: photo cells {x,y,w,h}. mpp: metres per photo px. scale: atlas px per photo px.
 * patch: [[y0,y1]] row ranges to bridge. wobble: follow the centre line (bent shapes). post(geo): final transform.
 */
export async function buildPhotoProp({ name, out, dir, src, frontCell, backCell, mpp, length, key = false, topCell = null, sideCell = null, zScale = 1, scale = 1, eps = 2, segs = 8, wobble = false, patch = [], post = (g) => g, domeTop = 0, alphaCut = false, quality = 80 }) {
  const sil = key ? silhouetteKey : silhouette;   // key: chroma-key (magenta) background instead of edge gradients
  let front = await sil(src, frontCell); const back = backCell ? await sil(src, backCell) : front;   // no backCell: back half reuses a clean strip of the front photo
  if (length) mpp = length / front.length;       // length = real height (m) of the front silhouette
  for (const [y0, y1] of patch) front = patchRows(front, y0, y1);
  let back_ = back;
  if (domeTop) {   // round off a flat-topped silhouette: elliptical taper over the top domeTop fraction of the height
    const dome = (rows) => { const D = Math.max(2, rows.length * domeTop);
      return rows.map((r, i) => { if (i >= D) return r; const t = 1 - i / D, f = Math.max(0.12, Math.sqrt(1 - t * t)), c = (r.l + r.r) / 2, h = ((r.r - r.l) / 2) * f;
        return { ...r, l: c - h, r: c + h }; }); };
    front = dome(front); back_ = dome(back);
  }
  if (topCell) {   // flat lid disc replaces the rounded top corners: trim rows narrower than 90% of the lid width
    const trim = (rows) => { const mx = Math.max(...rows.slice(0, 30).map((r) => r.r - r.l)); let i = 0;
      while (i < rows.length - 1 && rows[i].r - rows[i].l < 0.9 * mx) i++; return rows.slice(i); };
    front = trim(front); back_ = trim(back_);
  }
  const cropOf = (rows) => { const lo = Math.min(...rows.map((r) => r.l)), hi = Math.max(...rows.map((r) => r.r));
    return { x: lo - 1, y: rows[0].y, w: hi - lo + 3, h: rows[rows.length - 1].y - rows[0].y + 1 }; };
  const cf = cropOf(front), cb = cropOf(back_), rd = Math.round;
  const frontRect = { x: 0, y: 0, w: rd(cf.w * scale), h: rd(cf.h * scale) };
  const backRect = { x: frontRect.w + 2, y: 0, w: rd(cb.w * scale), h: rd(cb.h * scale) };
  let topBox = null, topRect = null;   // topCell: the top-view photo becomes a flat lid disc (no dome seams)
  if (topCell) {
    const t = await sil(src, topCell), lo = Math.min(...t.map((r) => r.l)), hi = Math.max(...t.map((r) => r.r));
    topBox = { x: lo, y: t[0].y, w: hi - lo + 1, h: t.length };
    const ts = rd(Math.max(topBox.w, topBox.h) * scale);
    topRect = { x: backRect.x + backRect.w + 2, y: 0, w: ts, h: ts };
  }
  const S = { w: topRect ? topRect.x + topRect.w : backRect.x + backRect.w, h: Math.max(frontRect.h, backRect.h, topRect ? topRect.h : 0) };
  const atlas = new Atlas(S.w, S.h, alphaCut);
  const K = key ? [255, 0, 255] : null;
  if (alphaCut) {   // real see-through gaps (ginger clefts): atlas alpha from the key, material = MASK
    for (const [c, r] of [[cf, frontRect], [cb, backRect]]) { const a = await keyCutout(src, c, false); await atlas.raw(a.rgba, a.w, a.h, r); }
  } else { await atlas.crop(src, cf, frontRect, K); await atlas.crop(src, backCell ? cb : { x: cf.x + rd(cf.w * 0.15), y: cf.y, w: 6, h: cf.h }, backRect, K); }
  if (topRect) await atlas.crop(src, topBox, topRect, K);
  const atlasPng = await atlas.png();
  await fs.writeFile(dir + '/atlas.png', atlasPng);
  const sideRows = sideCell ? await sil(src, sideCell) : null;   // side view -> elliptical cross-sections (bags)
  const lathe = photoLathe({ sideRows, front, back: back_, frontRect, backRect, S, mpp, eps, segs, wobble, capTop: !!topRect });
  let geo = lathe.geo;
  if (topRect) {
    const R = lathe.topR, k = 0.97;
    geo = mergeParts([geo, disc(R, lathe.topY, segs * 2, true, (x, z) => rectUV(topRect, S, 0.5 + (x / R) * 0.5 * k, 0.5 + (z / R) * 0.5 * k))]);
  }
  if (zScale !== 1) geo.scale(1, 1, zScale);      // flatten depth (front/side ratio, e.g. mango)
  geo = post(geo); bakeAO(geo);
  return { ...(await exportGLB({ name, geo, atlasPng, out, alpha: alphaCut, quality })), atlas: `${S.w}x${S.h}` };
}

/** Silhouette of an object on a flat key-colour background (default magenta). Absolute source px. */
export async function silhouetteKey(src, cell, { key = [255, 0, 255], thr = 120, minW = 3 } = {}) {
  const { data, info } = await sharp(src).extract({ left: cell.x, top: cell.y, width: cell.w, height: cell.h })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, rows = [];
  const fg = (x, y) => { const i = (y * W + x) * 3; return Math.hypot(data[i] - key[0], data[i + 1] - key[1], data[i + 2] - key[2]) > thr && Math.min(data[i], data[i + 2]) - data[i + 1] < 70; };
  for (let y = 0; y < info.height; y++) {
    let l = -1, r = -1;
    for (let x = 1; x < W - 1; x++) if (fg(x, y) && fg(x + 1, y)) { l = x; break; }
    for (let x = W - 2; x > 0; x--) if (fg(x, y) && fg(x - 1, y)) { r = x; break; }
    rows.push(l >= 0 && r - l >= minW ? { l: l + cell.x, r: r + cell.x } : null);
  }
  const ys = rows.map((r, i) => (r ? i : -1)).filter((i) => i >= 0), out = [];
  for (let y = ys[0]; y <= ys[ys.length - 1]; y++) out.push({ y: y + cell.y, ...(rows[y] || out[out.length - 1]) });
  const med = (a, i, k) => { const w = a.slice(Math.max(0, i - k), i + k + 1).sort((p, q) => p - q); return w[w.length >> 1]; };
  const ls = out.map((o) => o.l), rs = out.map((o) => o.r);
  return out.map((o, i) => ({ y: o.y, l: med(ls, i, 2), r: med(rs, i, 2) }));
}

/** post() helper: lay an upright shape on its side (top -> +X) resting on the ground, centred in X. */
export function layDown(g) {
  g.rotateZ(-Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, 0); return g;
}

/** Cut an object out of a magenta-key photo cell. Returns tight RGBA (alpha 0/255, transparent texels carry nearby object colour). */
async function keyCutout(src, cell, trim = true) {
  const { data, info } = await sharp(src).extract({ left: cell.x, top: cell.y, width: cell.w, height: cell.h }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, op = new Uint8Array(W * H);
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.min(r, b) - g < 22) { op[y * W + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (!trim) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = (x) => op[(y + y0) * W + x + x0];
    for (let x = 0; x < w; x++) {
      let n = -1; for (let d = 0; d < 4 && n < 0; d++) { if (x - d >= 0 && row(x - d)) n = x - d; else if (x + d < w && row(x + d)) n = x + d; }
      const o = (y * w + x) * 4;
      if (n >= 0) { const i = ((y + y0) * W + n + x0) * 3; out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2]; out[o + 3] = row(x) ? 255 : 0; }
      else { out[o] = 70; out[o + 1] = 110; out[o + 2] = 50; out[o + 3] = 0; }
    }
  }
  return { rgba: out, w, h, x0: x0 + cell.x, y0: y0 + cell.y };
}

/**
 * Crossed alpha-cutout cards (scallions, herbs, grass): 2 cards x 2 faces from front/back/side photos on a key background.
 * length = real height (m) of the front cut-out. Cards are single-sided; side view is mirrored for -X.
 */
export async function buildCardProp({ name, out, dir, src, frontCell, backCell, sideCell, length, scale = 1 }) {
  const F = await keyCutout(src, frontCell), B = await keyCutout(src, backCell), Sd = await keyCutout(src, sideCell);
  const mpp = length / F.h, rd = Math.round;
  const rf = { x: 0, y: 0, w: rd(F.w * scale), h: rd(F.h * scale) };
  const rb = { x: rf.w + 2, y: 0, w: rd(B.w * scale), h: rd(B.h * scale) };
  const rs = { x: rb.x + rb.w + 2, y: 0, w: rd(Sd.w * scale), h: rd(Sd.h * scale) };
  const S = { w: rs.x + rs.w, h: Math.max(rf.h, rb.h, rs.h) };
  const atlas = new Atlas(S.w, S.h, true);
  await atlas.raw(F.rgba, F.w, F.h, rf); await atlas.raw(B.rgba, B.w, B.h, rb); await atlas.raw(Sd.rgba, Sd.w, Sd.h, rs);
  const atlasPng = await atlas.png(); await fs.writeFile(dir + '/atlas.png', atlasPng);
  // [photo, rect, rotY, mirror] -> a quad facing +Z/-Z/+X/-X
  const card = (c, rect, rotY, mirror) => {
    const w = c.w * mpp, h = c.h * mpp, g = new THREE.PlaneGeometry(w, h);
    g.rotateY(rotY); g.translate(0, h / 2, 0);
    const p = g.attributes.position, uv = g.attributes.uv, a = Math.abs(Math.round(Math.sin(rotY)));   // a=1: card lies in the Z-Y plane
    for (let i = 0; i < uv.count; i++) {
      const t = a ? p.getZ(i) : p.getX(i);                      // coordinate along the card's width
      let fu = (t + w / 2) / w;
      if (rotY === Math.PI || rotY === Math.PI / 2) fu = 1 - fu; // viewed from -Z / +X, photo-left sits at larger t
      if (mirror) fu = 1 - fu;
      uv.setXY(i, ...rectUV(rect, S, fu, 1 - p.getY(i) / h));
    }
    g.translate(a ? Math.sign(Math.sin(rotY)) * 0.0004 : 0, 0, a ? 0 : Math.cos(rotY) * 0.0004);
    return g;
  };
  const geo = mergeParts([card(F, rf, 0, false), card(B, rb, Math.PI, false), card(Sd, rs, Math.PI / 2, false), card(Sd, rs, -Math.PI / 2, true)]);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.95), 3));
  return { ...(await exportGLB({ name, geo, atlasPng, out, alpha: true })), atlas: `${S.w}x${S.h}` };
}

/**
 * Half-sphere-ish solid (halved squash, bowl-up things): ONE photo of the outside seen along the axis is planar-projected over the whole
 * dome (no seams; `fit` shrinks the projection so the rim stays inside the photo's silhouette), a second photo of the flat cut face is a disc. profileCell = side view (cut face up) giving the dome profile.
 * Result: cut face towards +Z, standing on its rim. width = real rim diameter (m).
 */
export async function buildDomeProp({ name, out, dir, src, profileCell, domeCell, faceCell, width, segs = 16, eps = 1.6, scale = 1, fit = 0.86 }) {
  const prof = await silhouetteKey(src, profileCell);
  const wpx = Math.max(...prof.map((r) => r.r - r.l)), mpp = width / wpx, R = (width / 2) * 0.99;
  const half = (r) => (r.r - r.l) / 2;
  const keep = rdp(prof.length, (i, a, b) => { const t = (i - a) / (b - a); return Math.abs(half(prof[i]) - (half(prof[a]) * (1 - t) + half(prof[b]) * t)); }, eps);
  const H = (prof.length - 1) * mpp;
  const pts = keep.map((i) => [Math.min(R, Math.max(0.002, half(prof[i]) * mpp)), H - (prof[i].y - prof[0].y) * mpp]).reverse();   // bottom -> top
  pts.unshift([0.001, pts[0][1] - 0.001]);
  const box = async (cell) => { const s = await silhouetteKey(src, cell), lo = Math.min(...s.map((r) => r.l));
    return { x: lo, y: s[0].y, w: Math.max(...s.map((r) => r.r)) - lo + 1, h: s.length }; };
  const bd = await box(domeCell), bf = await box(faceCell), rd = Math.round;
  const rd_ = { x: 0, y: 0, w: rd(bd.w * scale), h: rd(bd.h * scale) };
  const rf = { x: rd_.w + 2, y: 0, w: rd(Math.max(bf.w, bf.h) * scale), h: rd(Math.max(bf.w, bf.h) * scale) };
  const S = { w: rf.x + rf.w, h: Math.max(rd_.h, rf.h) };
  const atlas = new Atlas(S.w, S.h), K = [255, 0, 255];
  await atlas.crop(src, bd, rd_, K); await atlas.crop(src, bf, rf, K);
  const atlasPng = await atlas.png(); await fs.writeFile(dir + '/atlas.png', atlasPng);
  const dome = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs * 2);
  dome.normalizeNormals();
  dome.rotateX(Math.PI / 2);          // axis -> Z, cut plane faces +Z; viewed from behind (-Z) it is the photo
  dome.translate(0, 0, -pts[pts.length - 1][1]);
  const p = dome.attributes.position, uv = dome.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...rectUV(rd_, S, 0.5 - (p.getX(i) / R) * 0.5 * fit, 0.5 - (p.getY(i) / R) * 0.5 * fit));
  const face = new THREE.CircleGeometry(R, segs * 2);   // faces +Z already
  const fp = face.attributes.position, fuv = face.attributes.uv, k = 0.97;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, ...rectUV(rf, S, 0.5 + (fp.getX(i) / R) * 0.5 * k, 0.5 - (fp.getY(i) / R) * 0.5 * k));
  let geo = mergeParts([dome, face]);
  geo.computeBoundingBox(); const b = geo.boundingBox;
  geo.translate(0, -b.min.y, -(b.min.z + b.max.z) / 2); bakeAO(geo);
  return { ...(await exportGLB({ name, geo, atlasPng, out })), atlas: `${S.w}x${S.h}` };
}

/** Box/carton/bag from ONE front photo (magenta key): front face = photo, side faces = a strip of its left edge, the rest = its average colour. */
export async function buildFrontBox({ name, out, dir, src, frontCell, length, depth = 0.35, bulge = 0.003, texH = 256 }) {
  const rows = await silhouetteKey(src, frontCell), lo = Math.min(...rows.map((r) => r.l)), bb = { x: lo, y: rows[0].y, w: Math.max(...rows.map((r) => r.r)) - lo + 1, h: rows.length };
  const mpp = length / bb.h, W = bb.w * mpp, sc = Math.min(1, texH / bb.h), fw = Math.round(bb.w * sc), fh = Math.round(bb.h * sc);
  const [r, g, b] = (await sharp(src).extract({ left: bb.x + (bb.w * 0.3 | 0), top: bb.y + (bb.h * 0.3 | 0), width: bb.w * 0.4 | 0 || 1, height: bb.h * 0.4 | 0 || 1 }).resize(1, 1).raw().toBuffer());
  const S = { w: fw + 22, h: fh }, rf = { x: 0, y: 0, w: fw, h: fh }, rs = { x: fw + 2, y: 0, w: 8, h: fh }, rp = { x: fw + 12, y: 0, w: 8, h: 8 };
  const atlas = new Atlas(S.w, S.h);
  await atlas.crop(src, bb, rf, [255, 0, 255]); await atlas.crop(src, { x: bb.x + 2, y: bb.y, w: Math.max(4, bb.w * 0.06 | 0), h: bb.h }, rs, [255, 0, 255]);
  await atlas.svg(rp, `<rect width="8" height="8" fill="rgb(${r},${g},${b})"/>`);
  const atlasPng = await atlas.png(); await fs.writeFile(dir + '/atlas.png', atlasPng);
  const P = { rect: rp }, geo = pillowBox({ W, H: length, D: W * depth, seg: [3, 3, 1], bulge, S, faces: { pz: { rect: rf }, nz: P, px: { rect: rs }, nx: { rect: rs }, py: P, ny: P } });
  bakeAO(geo);
  return { ...(await exportGLB({ name, geo, atlasPng, out })), atlas: `${S.w}x${S.h}` };
}

/** Box/carton/bag from separate magenta-key photos of each face (front/back/side/top, each in its own cell of `src`). Bottom + missing faces = average colour. */
export async function buildBox4({ name, out, dir, src, cells, length, depth = 0.35, bulge = 0.003, seg = [3, 3, 1], gable = 0, texH = 256, quality = 80 }) {
  const bb = {}; for (const [k, c] of Object.entries(cells)) { const rows = await silhouetteKey(src, c), lo = Math.min(...rows.map((r) => r.l)); bb[k] = { x: lo, y: rows[0].y, w: Math.max(...rows.map((r) => r.r)) - lo + 1, h: rows.length }; }
  const f = bb.front, mpp = length / f.h, W = f.w * mpp, sc = Math.min(1, texH / f.h), rd = Math.round;
  const [r, g, b] = await sharp(src).extract({ left: f.x + (f.w * 0.3 | 0), top: f.y + (f.h * 0.3 | 0), width: f.w * 0.4 | 0 || 1, height: f.h * 0.4 | 0 || 1 }).resize(1, 1).raw().toBuffer();
  const rect = {}; let x = 0, h = 0;
  for (const k of Object.keys(bb)) { rect[k] = { x, y: 0, w: Math.max(4, rd(bb[k].w * sc)), h: Math.max(4, rd(bb[k].h * sc)) }; x += rect[k].w + 2; h = Math.max(h, rect[k].h); }
  rect.plain = { x, y: 0, w: 8, h: 8 }; const S = { w: x + 8, h: Math.max(h, 8) }, atlas = new Atlas(S.w, S.h);
  for (const k of Object.keys(bb)) await atlas.crop(src, bb[k], rect[k], [255, 0, 255]);
  await atlas.svg(rect.plain, `<rect width="8" height="8" fill="rgb(${r},${g},${b})"/>`);
  const atlasPng = await atlas.png(); await fs.writeFile(dir + '/atlas.png', atlasPng);
  const R = (k, flip) => ({ rect: rect[k] || rect.plain, flip: flip && !!rect[k] });
  const geo = pillowBox({ W, H: length, D: W * depth, seg: gable ? [seg[0], Math.round(1 / gable), seg[2]] : seg, bulge, gable, S, faces: { pz: R('front'), nz: R('back'), px: R('side'), nx: R('side'), py: R('top'), ny: R('plain') } });
  bakeAO(geo);
  return { ...(await exportGLB({ name, geo, atlasPng, out, quality })), atlas: `${S.w}x${S.h}` };
}
