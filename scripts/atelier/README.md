# The atelier

Every picture on the site is painted here and shipped as vector brushwork.

1. **Study.** Model the subject in `studio.js` (three.js, real lathe/tube/extrude geometry, worn materials) or sketch it in 2D. `expose()` lights it from 88 directions, so shadows and occlusion are soft and real.
2. **Grade.** `grade()` pulls the render into the house palette.
3. **Paint.** `painter.js` repaints the study with strokes that follow the form, broad to fine. Each stroke is several bristles that disagree slightly about colour. Output is SVG paths in `art/plates`, sharp at any size.
4. **Pack.** `pack.mjs` stores the same strokes as a small gzipped byte stream in `public/ink`; `lib/ink` replays them in a worker at the size each element is laid out.

```
node scripts/atelier/paint.mjs scale-stand --study   # one plate, plus the lit study as PNG
node scripts/atelier/paint.mjs "card-*"              # a family
node scripts/atelier/sheet.mjs out.png 3 520 scale-stand:#14205c book:#eceae6@4,0.3,0.6   # contact sheet: columns, cell height, plate:background@zoom,x,y
node scripts/atelier/pack.mjs scale-stand book       # pack these plates for the page (all of them without a name)
```

A plate file in `plates/` default-exports `{ "plate-name"() { return { svg, study, count } } }`. `plates/scales.js` is the worked example for objects, `plates/sky.js` for painted fields.

## The brush

`paint(img, { brush: true, … })` paints with real strokes: pressed on, dragged, lifted off, with a wandering width, a blunt start and hairs that part at the end. The shape is `lib/ink/brush.js`; it is worked out from where a stroke starts and ends, so a plate stores only a line and a width, and the painter, the contact sheet and the page all draw the same hairs. The group carries `data-brush="1"`, which `pack.mjs` turns into a flag. Any hand-written `<g data-brush="1" …>` of plain `<path stroke stroke-width d="M… l…"/>` lines is brushed the same way.

- Strokes cover less than a round-ended line of the same width: use smaller gaps on the broad coats (0.5 to 0.7) and longer strokes (`len` from 4 up), or the tails never show.
- `bristles` is one body plus streaks inside it. 4 to 6 on broad coats, 2 to 3 in the middle, 1 on the finest.
- Fewer, larger strokes read as paint. Raise `tol` and `gap` on the fine coats before dropping broad ones; every stroke costs the visitor drawing time.
- For forms the hand already knows, lay the strokes yourself: `plates/helpers/pulls.js` for turned and cut things, `helpers/ribbon.js` for long curls, `window-hand.js` for forged metal and leaves.
- A mask or a complex clip is applied to every stroke and is slow. Clip each letter on its own, or give the clipped group `opacity=".999"` so it is clipped once.
- Order matters: a stroke's streaks lie on it and the next stroke covers both. Helpers that regroup paths by colour must leave `data-brush` groups in order.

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
