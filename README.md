# Qianhe (Ted) Sha

Portfolio. Next.js, Motion, Lenis and a few beUI components.

```
npm install
npm run dev
```

- `lib/content.ts` holds the wheel projects and links; the five larger projects are in `components/scenes/`.
- `lib/journey.ts` is the itinerary: how long each scene holds and how long the camera travels between them.
- `app/globals.css` places every plate, in one unit (`--u`), with a portrait layout at the end.

## Art

Every picture is brushwork, painted by the scripts in `scripts/atelier` (see its README) and shipped as strokes, so it is drawn at the exact pixel size of the screen.

```
npm run art:paint -- name-a    # repaint plates into art/plates/*.svg (all of them without a name)
npm run art:pack               # pack them into public/ink for the page
```
