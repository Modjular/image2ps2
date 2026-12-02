// Compress a GLB downloaded from editor.html the same way exportGLB() does (meshopt + quantize + WebP).
// Usage: node tools/optimize.mjs in.glb assets/name.glb
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, weld, quantize, prune, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs/promises';

const [inp, out] = process.argv.slice(2);
if (!inp || !out) { console.error('usage: node tools/optimize.mjs in.glb out.glb'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
await doc.transform(
  dedup(), weld(),
  quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 }),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80 }),
);
await io.write(out, doc);
console.log(`${inp} (${(await fs.stat(inp)).size} B) -> ${out} (${(await fs.stat(out)).size} B)`);
