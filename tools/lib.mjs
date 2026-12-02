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
  constructor(size) { this.size = size; this.ops = []; }
  /** Crop sr (source px) of an image and resample it into dr (atlas px). */
  async crop(src, sr, dr) {
    const input = await sharp(src)
      .extract({ left: sr.x, top: sr.y, width: sr.w, height: sr.h })
      .resize(dr.w, dr.h, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    this.ops.push({ input, left: dr.x, top: dr.y });
  }
  /** Paint an SVG snippet (sized to dr) into dr. */
  async svg(dr, inner) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${dr.w}" height="${dr.h}">${inner}</svg>`;
    this.ops.push({ input: await sharp(Buffer.from(s)).png().toBuffer(), left: dr.x, top: dr.y });
  }
  async png() {
    return sharp({ create: { width: this.size, height: this.size, channels: 3, background: '#808080' } })
      .composite(this.ops).png().toBuffer();
  }
}

/** Atlas rect + (fu,fv) in 0..1 (fv=0 is the TOP of the rect) -> glTF uv (v down, flipY=false). 0.5px inset stops bleed. */
export function rectUV(r, S, fu, fv) {
  const i = 0.5;
  return [(r.x + i + fu * (r.w - 2 * i)) / S, (r.y + i + fv * (r.h - 2 * i)) / S];
}

// ---------- geometry ----------
/**
 * Box whose faces are UV-mapped to atlas rects, with a soft "pillow" bulge along each face normal.
 * faces: { px, nx, py, ny, pz, nz } -> { rect, flip? }. Origin: bottom centre, front = +Z.
 */
export function pillowBox({ W, H, D, seg = [4, 4, 2], bulge = 0, faces, S }) {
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
  g.computeVertexNormals();
  g.translate(0, hh, 0);
  return g;
}

/** Lathe part (profile bottom->top, r first). uvFn(u, y) -> [u,v] in atlas uv. u is 0 at the back, 0.5 at the front. */
export function lathePart(points, segs, uvFn) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs, Math.PI, Math.PI * 2);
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
  const ray = new THREE.Raycaster(); ray.near = 0; ray.far = size / 3;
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
export async function exportGLB({ name, geo, atlasPng, out }) {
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
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80 }),
  );
  await io.write(out, doc);
  const size = (await fs.stat(out)).size;
  const tris = idx.length / 3;
  return { tris, verts: geo.attributes.position.count, bytes: size };
}
