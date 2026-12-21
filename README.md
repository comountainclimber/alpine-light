# Alpine Light

[Open the interactive landscape](https://comountainclimber.github.io/alpine-light/)

Scroll or swipe to carry the light across the mountain range. The moon switch changes the same scene from sunset to night and keeps your position on the timeline. Watch the left side of the lake for a jumping trout during daylight.

Drag the timeline for fine control, or press **Space** to play or pause. The arrow keys step through time, **Home** and **End** jump to either end, and **F** toggles fullscreen on supported browsers.

## How it works

- Three.js builds three ridgelines from elevation profiles. Procedural spurs and gullies break up the slopes. Each triangular face has its own lighting, with snow based on slope and elevation.
- A horizon estimate at each vertex lets lower slopes fall into shadow first. Shaders animate the sky, clouds, moonlight and stars.
- The trees use instanced geometry. The cabin, flock and trout are meshes generated in JavaScript.
- A second camera reflects the scene across the lake. A water shader distorts this view with waves and adds expanding rings when the fish jumps.

## Run locally

Open `index.html` in a WebGL 2 browser. The file includes the renderer, shaders and styles and works offline.

To work on the source, use Node.js 22 or later and Google Chrome.

```sh
npm ci
npm run build
npm test
npm start
```

The preview listens at [127.0.0.1:4178](http://127.0.0.1:4178/). Tests use Playwright and save screenshots in `test-output/`. To test a hosted copy, pass its URL as an argument to `npm test --`.

GitHub Pages serves the root of the main branch. Rebuild and commit `index.html` with changes to `src/`.
