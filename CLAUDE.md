# image2ps2
Concept art/dielines -> tiny PS2-style GLBs, viewed in a mobile-first three.js gallery (`index.html`).
Skill: `.claude/skills/ps2-prop-pipeline` (style rules). We use a Node-only variant of it (no build.html).

## Layout
- `assets/*.glb` + `assets/manifest.json` (`{name,file,prop?}`; `prop` = folder in `props/`). Gallery needs a manifest entry per GLB.
- `props/<p>/` `concept.jpg`, `build.mjs` (source of truth), `atlas.png`, `preview.png`.
- `tools/lib.mjs` shared helpers; `tools/preview.mjs` screenshots.
- Serve root over HTTP (not file://). Gallery URL params: `?i=N` asset, `?az=deg` view.

## Commands (setup once: `cd tools && npm i`)
- `npm run build` (in tools/) or `node props/<p>/build.mjs` from root -> writes `assets/<name>.glb` (~15KB, 256px WebP, meshopt).
- `npm run preview` -> `props/*/preview.png` (3 views + atlas). LOOK at it. Needs playwright (found in /opt/node-tools).

## New prop
Copy a `props/*/build.mjs`, set crops/dims, add manifest entry with `prop`. lib.mjs API:
`Atlas(size).crop(src,srcRect,dstRect)/.svg(dstRect,svg)/.png()`, `rectUV(rect,S,fu,fv)` (fv=0 top),
`pillowBox({W,H,D,seg,bulge,faces:{px,nx,py,ny,pz,nz:{rect,flip?}},S})`,
`lathePart(pts[[r,y]] bottom->top,segs,(u,y)=>uv)` (u=.5 faces +Z), `disc(r,y,segs,up,(x,z)=>uv)`,
`mergeParts`, `bakeAO`, `exportGLB({name,geo,atlasPng,out})`.

Photo sheets (front+back product photos on plain bg): `buildPhotoProp({name,out,dir,src,frontCell,backCell,mpp,scale,eps,segs,wobble,patch,post})`
derives outline+centreline from edge gradients (`silhouette`), lathes it, packs both crops as atlas. ~10 lines: see `props/oyster/build.mjs`.
`props/sheet2.jpg` = 4x2 grid (cells 256px): eggplant, tea tin, oyster, rice wine, each front|back. `patch:[[y0,y1]]` bridges clear-glass dropouts.

Magenta-key sheets (`props/sheet3.jpg`, 4x4 cells, col0=front col2=back): pass `key:true, length:<real m of front silhouette height>`;
atlas crops are despilled automatically. `zScale` flattens depth (mango), `post:layDown` lays a shape on its side. Props: oyster2, ricewine2, mango, squash.

Thin/see-through things (scallions, herbs): `buildCardProp({name,out,dir,src,frontCell,backCell,sideCell,length})` = 4 crossed alpha-cutout quads
(alphaMode MASK, 8 tris). Sheet 4 (`props/sheet4.jpg`, same 4x4 layout, front|side|back|top): scallion (cards), napa, daikon, soysauce (lathes).
Watch gutters: cell crops must stay clear of the white grid lines (bottom row needs y inset ~14).

Sheet 5 (`props/sheet5.jpg`): vinegar, beancurd, doubanjiang (lathes), eggs (`props/eggs/build.mjs` = pillowBox from front/back/top photos).
`topCell` (top-view photo) adds a flat lid/cap disc to a lathe prop; used on all bottles/jars. `ONLY=a,b npm run preview` previews just those props.

Sheet 6 (`props/sheet6.jpg`, 896x1200, labelled grid; cols Front|Back|Side|Top; pink-tinted magenta bg): ramencup, soy2, coconutmilk (lathes+topCell), ricebag.
`sideCell` = side-view photo -> elliptical rings (bags, flat things). Cell rects there: cols x=[92,281,469,684] w=[176,174,202,206]; rows y=[58,316,607,907] h=[244,278,287,288].
Sheet 7 (`props/sheet7.jpg`, 896x1200, 4x4 magenta, cols Front|Side|Back|Top): lapcheong (sideCell pack), chilicrisp (lathe+topCell), ginger (lathe+sideCell), kabocha (`buildDomeProp`: seamless half squash, exterior photo projected once over the dome, cut-face disc, side photo = profile). Cells x=[4,230,454,678] w=214, rows y=[4,304,604,904] h=290.
Sheet 8 (`props/sheet8.jpg`, 896x1200, labelled grid w/ black lines, cols Front|Back|Side|Top): chilisauce, napa2, kimchi (lathes, topCell on bottle/jar), pocky (pillowBox: W/H from front, D from top view). Cells x=[202,378,554,730] w=160; rows y=[58,338,654,934] h=[268,304,268,258].
`buildPhotoProp` extras: `domeTop:0.2` rounds a flat-topped silhouette; `alphaCut:true` = MASK atlas so silhouette gaps stay see-through (ginger clefts); `post` can rotate. Skip `topCell` when a narrow nozzle tip matters (chilisauce): trim cuts it.
three's LatheGeometry leaves the last ring's normal un-normalized (=black after quantize): lib calls `normalizeNormals()`.

## Prop Editor (`editor.html`)
Standalone in-browser touch-up tool (same three.js CDN as the gallery; serve over HTTP). Loads any `assets/*.glb` (or drop/open one), edits, downloads a `.glb`.
Cheat sheet for humans: `editor-help.html` (keep in sync when adding tools).
Tabs: File (asset/export/budget), UV (select islands in atlas, move/rotate/scale/flip, nudge, planar/camera projection, pack; "move pixels too" re-samples the atlas via per-triangle affine remap), Mesh (vertex select, move/rotate/scale gizmo, mirror X/Z, soft select, smooth/push/delete/flip, normals, W/H/D, ground), AO (bake vertex AO via raycasts, hand-paint dark/light/smooth), Build (new prop from box/pillow box/cylinder/card, add parts with auto atlas space, pick faces by direction, fill selected faces with colour/image/text), Paint (atlas + on-model brush/blur/clone/fill/text, HSL/levels/posterize, replace colour, atlas resize), View.
Undo/redo, autosave to IndexedDB. Export = WebP atlas + plain geometry; shrink with `node tools/optimize.mjs in.glb assets/<name>.glb`, then add a manifest entry. Edited GLBs are not tied to `props/<p>/build.mjs`.

## Easy Prop Maker (`easy_prop_maker.html`)
Beginner wizard: pick family -> download 1024 template (layout from `templateLayout`, tiles: front/back label, lid top, decal A/B + generated glass/lid strips) -> upload sheet or pieces -> tweak (sliders, glass/plastic/metal/ceramic/matte baked into atlas, liquid level, lid, decals) -> export.
Families (`PRESETS[k].family`, default lathe; `SLOTDEFS`/`slotDefs()` = art tiles per family; `buildGeometry`/`paintAtlas`/`tileMeta`/controls dispatch on `fam()`):
- lathe: jar, bottle, can, tall bottle (label wrap, lid, glass/liquid). Body (`strip`) and lid side (`lidSide`) are generated unless the user supplies art (flat/grey tiles in an uploaded sheet count as empty); supplied body art disables the glass/liquid sliders.
- box: milk, juice, cereal, small box. `buildBox` = pillow-bulge faces (`addGrid`, numeric normals) + optional gable roof/fin. Tiles: front, back, side (used both sides, includes gable triangle), top/roof (top-down; roof = back slope on top half, front slope on bottom), decals on a chosen face.
- produce: round, egg/mango, long, root. `buildProduce` = lathe from `produceProfile` (peak/roundness/dimples), `depth` squashes z (pillow), front/back planar-projected art, optional stem lathe, drooping double-sided alpha-cutout leaf card (`keyOut` removes a plain background), sticker patch.
Shared: Colour adjust (hue/sat/light per-pixel on art tiles), stretch warning if size drifts >14% from the template aspect.
Placeholders (soon): plate, pot, square bottle. PS2 look = opaque, baked highlights, no alpha blend (decals may be alpha-masked).
Own quantised GLB writer (KHR_mesh_quantization + EXT_texture_webp, ~15KB, budget 16KB). "Save project" = json with art; "Fine-tune in full editor" hands off via IndexedDB (`editor.html?restore=1`).
Label keeps the template's aspect ratio (arc is derived from label height and radius). Code is duplicated with editor.html (AO bake, etc.), not yet a shared module.

## Photo to Prop (`photo_to_prop.html`)
Browser tool for the photo-sheet path (same ideas as `tools/lib.mjs`, ported to canvas): drop a sheet -> grid auto-detected (any dark/light lines; label strip + one big region gets split in 4) -> tap the object's row -> pick which column is front/back/side/top -> type real cm -> live 3D preview -> download .glb (own quantised writer, WebP atlas; "Fit to N KB" lowers texture/quality/detail).
Types: bottle/jar/can (lathe + optional flat lid from Top; skipped automatically if the top view is much narrower than the body, e.g. nozzles), bag/pack (lathe + Side photo ellipses), produce (round top, squash, follow bend), box (pillow box). Background key = auto from the cell border (any plain colour), Tolerance slider; "Show what the tool sees" overlays mask + outline. Collapsible "repo build script" prints matching `buildPhotoProp` args.
Not covered: seamless dome (`buildDomeProp`), card props, alpha cutouts. Export is not meshopt-slimmed: run `node tools/optimize.mjs`.

## Cupboard props from text (`tools/gen.mjs`)
`NODE_USE_ENV_PROXY=1 node tools/gen.mjs peas,coffee|all [--redo]`: item table in the file (group|English label name|zh content|cm). Chinese prompt, style = grungy Chinese grocery / grandma's pantry (STYLE const); label names stay English (model can't spell Chinese; zh text is decorative). FLUX-2-klein-9b (Deep Infra, ~$0.0056/img, key via proxy or DEEPINFRA_TOKEN): front via text-to-image, then back (+side, top for boxes/cartons/bags) via `/openai/images/edits` of the front (keeps palette). `snap()` floods the border bg to pure magenta (incl. darker shadows). Tiles -> `props/cup_<name>/sheet.png`, `build.mjs`: lathe `buildPhotoProp` (front+back cells) or `buildBox4` (4 faces). ~16-20KB each (scale .25/q68; raise for more detail). Pitfalls: red/pink worn paint reads as magenta key (tell the prompt worn spots show silver), "dents" make crumpled cans. Not done: cookware/utensils (flat extrusions); trash items dropped. 10-item pilot done (~$0.15); remaining 44 pending.

## Conventions
- 1 unit = 1m, origin bottom-centre, +Y up, front +Z, one mesh/material/atlas, COLOR_0 = AO.
- Dielines: hinge edge of a flap = edge touching its panel; flaps printed upside-down get `flip:true`.
  Panel narrower than front -> put on a side face; unused faces get a flat `plain` rect.
- Crop inside panel edges: dieline grid/outlines bleed otherwise. Cut-outs (handle holes) -> paint over with svg.
- Text stays readable at 256 only if big; else raise atlas size.
- Commit + push to the session branch; don't open PRs unless asked.
