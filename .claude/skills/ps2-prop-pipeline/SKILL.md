---
name: "ps2-prop-pipeline"
description: "Turn concept art (plus an optional 512x512 UV atlas) into a static, three.js-ready PS2-era-style GLB prop using only Node, three.js and headless Chromium."
---

# PS2-style static prop pipeline

Make one static prop (no rig, no animation) that looks like it shipped on a PS2:
low triangle count, one 512x512 hand-painted atlas, smooth Gouraud shading, baked
lighting. Think Ratchet & Clank or Banjo-Kazooie, not flat-shaded 2010s low-poly.

Everything runs in Node + three.js inside headless Chromium. No Blender, no GPU,
no MCP server. The build script you write is the source of truth: the GLB is a
build output, and any change is an edit to the script plus a re-run.

## Inputs

- **Concept art** (required): one or more images of the prop. Front and 3/4 views help most.
- **UV atlas** (optional, 512x512). Work out which of these it is before you start:
  - *A painted atlas*: the person already painted the texture. Lay out your UVs to hit
    their regions; don't repaint it.
  - *A blank layout or grid*: a guide to where things go. Follow its regions, then paint.
  - *Nothing*: you choose the layout and paint the atlas yourself.
- **Name, real-world size, and use** (optional). Default to 1 unit = 1 metre, origin
  at the bottom centre, +Y up, front facing +Z.

If the atlas is ambiguous, pick the most likely reading, say which one you picked, and carry on.

## Outputs (one folder per prop)

```
<prop>/
  build.html      # geometry + UVs + painting + bake + export: the source of truth
  run.mjs         # serves build.html, drives Chromium, writes outputs
  spec.md         # the brief you wrote in step 1, with final stats
  <prop>.glb      # single mesh, single material, embedded 512x512 PNG, COLOR_0 = AO
  atlas.png       # the final texture
  uv-layout.png   # atlas with UV islands outlined, for the person to paint over
  preview.png     # 3 low-res views + atlas, next to the concept art
```

## Style rules (the "PS2 look")

1. **Budget.** Small props use 150 to 600 triangles, hero props 600 to 1,500. Use
   one mesh, one material and one 512x512 texture. Don't use normal maps,
   roughness maps or PBR detail.
2. **Put triangles into the silhouette.** Rounded profiles, bulges and chunky
   bevels on edges that catch light. Keep flat backs, bottoms and hidden faces cheap.
   A pot rim gets 3 or 4 profile points, and its flat underside gets 1.
3. **Exaggerate.** Push proportions about 15% beyond the concept: thicker rims,
   fatter handles, bigger knobs. On screen at 320x240 the details have to read.
4. **Use smooth normals** by default and keep the primitives' own normals. Split
   normals only where a hard crease is part of the design. Faceted shading is the
   2010s look we're avoiding.
5. **Paint the lighting into the texture.** Light comes from above. Highlights go
   on top-facing bands, the colour darkens toward the base, rims get a 1 to 3 px
   specular line, and crevices get dark paint. Use 4 to 8 palette colours, each
   with a light and a dark variant.
6. **Bake vertex AO into COLOR_0** to ground the forms. It multiplies the texture.
   Keep it soft, with a floor around 0.35 so nothing goes black.
7. **Spend texels wisely.** Mirror the U of symmetric parts (`u = 1 - |2u - 1|`),
   overlap identical parts such as two handles on one island, and give the
   "face" of the prop the most atlas area. Keep texel density roughly even
   across visible parts.
8. **Filtering.** Use bilinear with mipmaps (the PS2 did bilinear). Nearest is an
   opt-in "crunchy" variant, not the default.

## Toolchain

- Node 18 or newer, `npm i three` (pin a version, e.g. `three@0.187.0`)
- Playwright with Chromium. Launch with `--use-gl=angle --use-angle=swiftshader`
  so WebGL works without a GPU.
- Optional: `@gltf-transform/cli` for `inspect` and `validate`.

Build in a real browser page so `GLTFExporter`, `<canvas>` painting and WebGL
previews all work natively. ES modules don't load over `file://`, so `run.mjs`
starts a tiny static HTTP server, loads `build.html`, waits for `window.__done`,
then pulls the base64 GLB and atlas out of the page and writes them to disk.

## Procedure

### 1. Write the spec before you model

Look at the concept art and write `spec.md` with these items:
- the parts list (body, lid, handle x2, knob and so on), with which primitive builds each part
- 2D profiles for round parts, as point lists in metres
- the palette as hex codes, each with light and dark variants, sampled from the art
- the triangle budget per part and the total
- the atlas allocation: a rectangle in pixels per part, summing to 512x512 or less, with mirror and overlap flags
- the 2 or 3 "signature" details that make it read as this prop (a scalloped stripe, a dent, a sticker)

### 2. Block out with primitives

- `LatheGeometry` for anything round: pots, cups, bottles, knobs, bowls.
  The **profile must run bottom to top and outside first**, or the faces point
  inward and the part renders invisible from outside.
- `ExtrudeGeometry` with a low `curveSegments` and a small bevel for flat profiles:
  cleavers, spatulas, cutting boards, oven-mitt outlines.
- `BoxGeometry` and `CylinderGeometry` with few segments for blocks and posts.
- `TorusGeometry` with a partial `arc` for loop handles. Use
  `radialSegments` of 5 or 6 and `tubularSegments` of 6 to 8.
- Organic shapes such as bread, fish or a croissant: start from a low-segment
  sphere or lathe and push its vertices in JS (scale, noise, a pinch). Keep it simple.

Don't call `computeVertexNormals()` after `toNonIndexed()` or a merge. That
produces flat facets. Keep each primitive's normals.

### 3. UVs: one rectangle per part

Each primitive already has 0 to 1 UVs. Remap them into the part's atlas rectangle:

```js
const ATLAS = 512;
function toRect(geo, r, { mirrorU = false } = {}) {   // r = {x,y,w,h} in px, top-left origin
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i), v = uv.getY(i);
    if (mirrorU) u = 1 - Math.abs(2 * u - 1);
    uv.setXY(i, (r.x + u * r.w) / ATLAS, (r.y + (1 - v) * r.h) / ATLAS);
  }
  return geo;
}
```

Set `texture.flipY = false` so UV v=0 is the top of the canvas. That matches glTF
and `GLTFLoader`, so what you paint at the canvas top lands where you expect.

`LatheGeometry` sets v by **profile point index**, not by arc length. Row `i` of
the island sits at `v = i / (points - 1)`. Paint bands by point index, or space
the profile points evenly, or details will stretch.

**When the person supplies a painted atlas made of orthographic views**
(front, back, top and bottom panels, the usual hand-painted layout), don't
remap rectangles. Project instead:
- Make each part non-indexed, but keep its smooth normals.
- Choose a projection per triangle from its face normal: `ny > 0.55` uses the
  top view, `ny < -0.55` the bottom view, `nz >= 0` the front panel, and the
  rest the back panel, mirrored in X.
- Use top or bottom projection as `centre + (x, z) / R * r_px`, and planar
  projection as `centre_x + x / scale`, `bottom - y / scale`.
- Measure the islands first: crop the atlas, overlay a 20 px grid, and read off
  centres, radii, panel edges and feature heights (stripes, bands). Use those
  heights as the profile's y values.
- Shrink every projection a few px inside the island outline. Otherwise the
  painted edge lines and the grey background bleed onto the rims.
- Force a projection mode per part where the auto choice is wrong. A carry
  handle should be `top` only. A small cylinder should be wrapped onto its own
  side-view strip.
- Expect a smear where front meets back at the sides. That is inherent to
  planar projection and reads fine at PS2 resolution.
- If the upload is a composite (concept and atlas side by side), crop the atlas
  region with `drawImage(src, sx, sy, w, h, 0, 0, 512, 512)`.

Strip every attribute except `position`, `normal` and `uv`, then
`mergeGeometries` into one geometry.

### 4. Paint the atlas on a 512x512 canvas

- Fill each island with vertical gradients (light at the top, dark at the base).
- Add the signature details as shapes: stripes, scallops, rivets, wood grain, labels.
- Add hand-painted texture with sparse speckle or noise. Keep it subtle.
- Add rim highlight lines, and dark lines where parts meet.
- If the concept art has flat graphic detail (a label, a face, a logo), you can
  `drawImage` a crop of the concept art straight into that island.
- If the person supplied a painted atlas, `drawImage` it at 0,0 and skip painting.
- Also render `uv-layout.png`: the atlas with each triangle's UVs stroked at
  1 px in a contrasting colour.

Use `colorSpace = SRGBColorSpace` on the texture.

### 5. Bake vertex AO and a soft key light

For each vertex, cast 32 to 64 random hemisphere rays (offset 3 mm along the
normal, `far` about 1/3 of the prop size) against the merged mesh with
`side: DoubleSide`. Then:

```
ao  = 1 - hits / samples
key = 0.55 + 0.45 * max(0, n · normalize(0.4, 1, 0.3))
c   = min(1, (0.35 + 0.65 * ao) * (0.8 + 0.2 * key))
```

Write the result as a grey `color` attribute. Cache by position and normal so
seam duplicates match. A brute-force `Raycaster` is fine under 2,000 triangles.

### 6. Export

Use a `MeshStandardMaterial({ map, vertexColors: true, roughness: 0.85, metalness: 0 })`
so the prop still reacts to scene lights. For fully baked, unlit scenes, use
`MeshBasicMaterial`, which exports as `KHR_materials_unlit`. Name the mesh after
the prop. Export with `GLTFExporter` and `{ binary: true }`. For a photo-like
or painted atlas, set `texture.userData.mimeType = 'image/jpeg'`. That cut one
GLB from 520 KB to 100 KB. Keep PNG for flat, graphic atlases. To return the buffer
to Node, convert it to base64 in 32 KB chunks.

### 7. Verify against the art, and iterate

Render three views (front 3/4, side, low back 3/4) at **320x240 each**, pixel
ratio 1 and no antialiasing, then upscale 2x with `image-rendering: pixelated`.
Put the atlas and the concept art beside them, screenshot to `preview.png`, and
**look at it**. Check each item:

- [ ] The silhouette matches the concept from all three views.
- [ ] No part is missing or invisible. An invisible part usually means inverted lathe winding.
- [ ] No faceting on surfaces that should be round.
- [ ] Every signature detail reads at 320x240.
- [ ] Nothing stretches or smears. If something does, fix the lathe point spacing or the rectangle aspect ratio.
- [ ] Parts touch where they should. Handles meet the wall and the lid sits on the rim.
- [ ] The triangle count is within budget, there is one material, and the texture is 512x512.
- [ ] The GLB has POSITION, NORMAL, TEXCOORD_0 and COLOR_0, plus one embedded PNG.

Fix and re-run. Stop after about 5 iterations and report what still differs from the concept.

### 8. Report

Give the triangle count, GLB size, atlas usage (the percentage of the 512x512
covered), anything you guessed, and `preview.png`. Offer `uv-layout.png` for a
paint-over pass. When the person returns a painted atlas, re-run with it.

### 9. Slim pass (target: under 20 KB per prop)

The raw export is 100 to 170 KB. **Geometry, not the atlas, is usually the
biggest cost.** `GLTFExporter` writes unindexed float32 data at about 44 bytes
per vertex, which was 50 to 83% of the files tested. Run a second pass in Node
with `@gltf-transform/core`, `@gltf-transform/functions`,
`@gltf-transform/extensions`, `meshoptimizer` and `sharp`:

1. Run `dedup()`, `weld()`, then
   `quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 })`,
   then `prune()`. That cuts vertex count about 3x and bytes per vertex about 2x.
2. Run `meshopt({ encoder: MeshoptEncoder, level: 'medium' })`, which shrinks
   geometry a further 30 to 40%.
3. Resample the atlas to 256 with lanczos and encode it as WebP at quality 75
   (`EXT_texture_webp`, set as required). Resampling to 128 is fine for
   plain-colour props, but it destroys small text and logos. Use step 10 for those.
4. Re-render the 3-view preview from the slim GLB with `GLTFLoader` and compare
   it with the original. If a signature detail is lost, go back to 256 or to
   the original encoding.

Tested results, raw then slim at 256: a stockpot of 764 triangles went from
170 KB to 13 KB, a rice cooker of 372 triangles from 102 KB to 14 KB, and a
utensil crock of 920 triangles from 146 KB to 19 KB. With Brotli on the wire,
the slim files are 8 to 11 KB.

If geometry is still over budget, cut segments first: lathe segments,
radialSegments, and the profile points on hidden faces.

### 10. Packed 128 atlas (when 128 is the target and the prop has text or logos)

Don't downsample everything evenly. Spend the texels where the detail is.

- **Squash uniform areas.** Bodies that are horizontal bands (stripes, steel
  bands) need height, not width. Give the body a 16x64 column cropped from a
  clean part of the panel, and map every body face's u into that column.
  Plain lids and bottoms get 16 to 48 px.
- **Make detail into decals.** Logos, buttons and labels each get a big
  island, at roughly the 512 build's density or better. Draw each on its own
  small patch of geometry, 3 to 4 mm proud of the surface, hugging the
  faceted body. Place a column at every facet corner and a row at every
  profile break, and use the same x and y projection as the source so the
  decal lines up. The decals add about 24 triangles.
- **Cut out decal backgrounds.** Make a texel transparent where its colour is
  within about 50 RGB of the body strip at the same source row. Give the
  material `alphaTest: 0.5`, which exports as alphaMode MASK. Without this, the
  photo's shading leaves a visible box around each decal.
- **Keep the atlas as PNG in the build** (alpha), then WebP in the slim pass.

Tested on the rice cooker: the logo and COOK text are legible at 128, while
an evenly downsampled 128 smeared them. The result is 396 triangles and
10.8 KB, 7 KB with Brotli.

## Loading it in three.js

```js
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // needed for slim GLBs
const gltf = await loader.loadAsync('props/stockpot.glb');
scene.add(gltf.scene);  // vertex colours + map already wired by the loader
```

For the full retro feel, render the whole scene at low resolution (e.g.
`renderer.setPixelRatio(0.5)` with CSS `image-rendering: pixelated`) and add
fog. That is a scene choice, not part of the asset.

## Gotchas this pipeline has already hit

- Inverted lathe winding makes a part disappear from outside. Reverse the profile point order.
- `computeVertexNormals()` on non-indexed or merged geometry gives a faceted, 2010s look.
- `flipY` mismatches flip the texture vertically. Keep `flipY = false` everywhere.
- `import` from `file://` is blocked. Serve the folder over HTTP.
- Headless WebGL needs `--use-gl=angle --use-angle=swiftshader`.
- An ESM `run.mjs` can't see a globally installed Playwright. Use `createRequire`
  with a resolved path, or install Playwright locally.

## When to reach for Blender (optional escape hatch)

Headless Blender (`pip install bpy`, about 430 MB, tied to one Python version)
is worth adding only when a prop needs things JS can't do cheaply:

- booleans, subdivide-then-decimate, or sculpt-like organic forms
- automatic unwrapping of irregular meshes (Smart UV Project)
- texture-space bakes (Cycles AO or lighting baked into the atlas) instead of vertex AO

If you use it, keep the same spec, atlas rules, verify step and outputs. Do the
work in a `bpy` script and export a GLB. You don't need a Blender MCP or a GUI.