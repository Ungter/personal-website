// Written by scripts/atelier/pack.mjs. Plate sizes, for layout before the ink arrives.
export const SIZES = {
  "astrolabe": [
    1000,
    1000
  ],
  "balloon": [
    400,
    580
  ],
  "book-ink": [
    1400,
    860
  ],
  "book": [
    1400,
    860
  ],
  "card-cancer": [
    460,
    700
  ],
  "card-casino": [
    460,
    700
  ],
  "card-knot": [
    460,
    700
  ],
  "card-mainstreet": [
    460,
    700
  ],
  "card-sweeper": [
    460,
    700
  ],
  "carriage": [
    900,
    400
  ],
  "city-etch": [
    2600,
    380
  ],
  "city-far": [
    3000,
    420
  ],
  "city-near": [
    3200,
    560
  ],
  "cloud-a": [
    1100,
    300
  ],
  "cloud-b": [
    1100,
    300
  ],
  "cloud-pale": [
    1100,
    300
  ],
  "compass": [
    160,
    160
  ],
  "corner": [
    300,
    300
  ],
  "cylinder": [
    900,
    900
  ],
  "dial-share": [
    600,
    600
  ],
  "dial-track": [
    600,
    600
  ],
  "dial": [
    600,
    600
  ],
  "elevation": [
    800,
    520
  ],
  "fern": [
    520,
    760
  ],
  "gear-a": [
    400,
    400
  ],
  "gear-b": [
    400,
    400
  ],
  "gear-c": [
    400,
    400
  ],
  "ground-paper": [
    2280,
    1380
  ],
  "ground-prussian": [
    2300,
    1400
  ],
  "hand-hour": [
    100,
    340
  ],
  "hand-minute": [
    80,
    470
  ],
  "lace": [
    400,
    78
  ],
  "lantern": [
    280,
    420
  ],
  "lens": [
    640,
    640
  ],
  "loco": [
    1300,
    560
  ],
  "moon": [
    600,
    600
  ],
  "moth-body": [
    30,
    100
  ],
  "moth-wing": [
    100,
    116
  ],
  "name-a": [
    783,
    408
  ],
  "name-b": [
    979,
    408
  ],
  "needle": [
    160,
    160
  ],
  "pan-many": [
    360,
    556
  ],
  "pan-one": [
    360,
    556
  ],
  "panel-lapis": [
    360,
    900
  ],
  "panel-ochre": [
    360,
    1040
  ],
  "poppies": [
    620,
    1000
  ],
  "puff": [
    300,
    300
  ],
  "rod": [
    260,
    44
  ],
  "scale-beam": [
    1000,
    240
  ],
  "scale-stand": [
    700,
    930
  ],
  "seal": [
    300,
    300
  ],
  "sky-dusk": [
    2312,
    1412
  ],
  "sky-night": [
    2312,
    1412
  ],
  "spark": [
    120,
    120
  ],
  "swallow-down": [
    130,
    104
  ],
  "swallow-glide": [
    130,
    104
  ],
  "swallow-up": [
    130,
    104
  ],
  "swatch-bone": [
    420,
    100
  ],
  "swatch-gold": [
    420,
    100
  ],
  "swatch-ink": [
    420,
    100
  ],
  "t-gemma": [
    1287,
    264
  ],
  "t-grpo": [
    909,
    288
  ],
  "t-markey": [
    644,
    312
  ],
  "t-pluribus": [
    710,
    312
  ],
  "t-unlearning-a": [
    645,
    276
  ],
  "t-unlearning-b": [
    1165,
    276
  ],
  "tower": [
    620,
    1290
  ],
  "viaduct": [
    800,
    540
  ],
  "watch": [
    1000,
    1180
  ],
  "wheel-bogie": [
    300,
    300
  ],
  "wheel-drive": [
    300,
    300
  ],
  "wheel": [
    1800,
    1800
  ],
  "window-bars": [
    720,
    1080
  ],
  "window-frame": [
    720,
    1080
  ]
} as const;

export type PlateName = keyof typeof SIZES;

/** Changes with the paint. */
export const EDITION = "8d16ed82";
