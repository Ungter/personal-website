# The atelier

Every picture on the site is painted here and shipped as vector brushwork.

1. **Study.** Model the subject in `studio.js` (three.js, real lathe/tube/extrude geometry, worn materials) or sketch it in 2D. `expose()` lights it from 88 directions, so shadows and occlusion are soft and real.
2. **Grade.** `grade()` pulls the render into the house palette.
3. **Paint.** `painter.js` repaints the study with strokes that follow the form, broad to fine. Each stroke is several bristles that disagree slightly about colour. Output is SVG paths in `art/plates`, sharp at any size.
4. **Pack.** `pack.mjs` stores the same strokes as a small gzipped byte stream in `public/ink`; `lib/ink` replays them in a worker at the size each element is laid out.

```
node scripts/atelier/paint.mjs scale-stand --study   # one plate, plus the lit study as PNG
node scripts/atelier/paint.mjs "card-*"              # a family
node scripts/atelier/sheet.mjs out.png 3 520 scale-stand:#14205c book:#eceae6   # contact sheet: columns, cell height, plate:background
node scripts/atelier/pack.mjs                        # pack every plate for the page
```

A plate file in `plates/` default-exports `{ "plate-name"() { return { svg, study, count } } }`. `plates/scales.js` is the worked example for objects, `plates/sky.js` for painted fields.

## Units

Models are built in plate units: x right, **y down**, z toward the viewer, matching the plate's `w`×`h`. The page positions plates by those numbers, so keep the size and any anchor points given for a plate exactly. `expose()` returns a study `res` times larger (default 1.7); `plate(w, h, res, body)` keeps the declared size.

## What good looks like

- **Painted, not rendered.** Visible strokes that turn with the form; broken colour (violet, teal, ochre, blush flecks) inside every passage; scumbled, slightly ragged edges. Never a smooth ramp, never one flat colour.
- **Metal** is dark with hard, irregular lights: near-black and midnight in the hollows, cold blue-grey in the turn, bone at the peak, and a warm ochre bounce along the lower edge. Silver leads; gold is rationed.
- **Palette** is midnight, ultramarine, bone, ochre, with violet, teal and blush only as broken colour. No bright red, no candy colours, no yellow-gold gradients.
- **Dense.** Real objects have mouldings, beading, rivets, chasing, engraving, wear, things in front of things. Aim for four or five scales of detail, from silhouette down to scratches. If a shape could be described as "a rectangle", it is not finished.
- **Organic.** Hand-cut irregularity: vary spacing, size and angle slightly; no perfectly repeated or perfectly straight runs. Silhouettes should be interesting on their own.
- **Collage.** Cards and panels layer cut paper, painted scenes, thin ruled gold lines, ink silhouettes and grit.

## Budget

Bytes are bristles: about 35 bytes each. Small plates ≤ 90 KB, objects ≤ 260 KB, large scenes ≤ 600 KB. Cut the count by raising `tol` on the fine coats or `gap`, not by dropping the broad ones. `detail(x, y)` scales tolerance per place, so spend strokes on the focal point.
