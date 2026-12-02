# image2ps2
# Input guide (what to feed the pipeline)

Pipeline skill: `.claude/skills/ps2-prop-pipeline/SKILL.md`. Agent notes and commands: `CLAUDE.md`.

## Round things (bottles, tins, jars)
- Front + back views, orthographic-style, object upright and centred. A side view is a big upgrade (sides are smeared otherwise).
- Plain flat background that contrasts with the object (white, mid-grey, green screen). No cast shadows: soft overhead light.
- Clear glass: shoot against a dark/coloured backdrop; on a light one there are no edges to detect.
- Same scale and margins in every view. One view per file, or a strict grid of equal cells.
- Give one real measurement ("21 cm tall"). Object at least 400 px tall per view.

## Boxy things (boxes, bags, cartons)
- Best: flat dieline/print layout plus real dimensions, with each panel labelled by face (front/back/left/right/top/bottom).
- Say which flaps are printed upside-down, and mark cut-outs (handles/holes) or show them as a flat colour, not a grid.
- No dieline: straight-on photo of each face on a plain background.

## Asymmetric things (eggplant, teapot)
- Add side and top views. A lathe only fits objects round about a straight axis.

## Always say
- Style (flat vs puffed), must-read details (e.g. "label legible"), target triangles and texture size (defaults: a few hundred tris, 256px).

If you fix only one thing: plain background, no shadows, one real measurement per object.
