<h1 align="center">Alpine Light</h1>

<p align="center">
  A sunset you can rewind. &nbsp; <strong><a href="https://comountainclimber.github.io/alpine-light/">Try&nbsp;it&nbsp;live&nbsp;↗</a></strong>
</p>

<p align="center">
<a href="https://comountainclimber.github.io/alpine-light/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/sunset.webp">
    <img src="docs/alpine-light.webp" width="100%" alt="A time-lapse of sunlight sliding off the peaks as the moon rises over a lake and a warmly lit cabin.">
  </picture>
</a>
</p>

**Scroll or swipe** until the last patch of sunlight sits on the summit. Drag the timeline back to catch it again, or tap the moon to see the same ridge under the stars.

Keep an eye on the water just left of center. A trout jumps when you scroll during daylight.

<p align="center">
  <kbd>Space</kbd>&nbsp;Play/pause &emsp;
  <kbd>←</kbd>&nbsp;<kbd>→</kbd>&nbsp;Adjust&nbsp;time &emsp;
  <kbd>Home / End</kbd>&nbsp;Start/finish &emsp;
  <kbd>F</kbd>&nbsp;Fullscreen
</p>

## How the 3D models are built

![The same summit rendered as a wireframe, in golden sunlight, and in blue moonlight.](docs/ridgeline.webp)

All three panels show **the same 3D mesh**. Follow a triangle from the wireframe on the left through sunset and moonlight. Its corners stay put as the light changes.

We defined the shapes in JavaScript, right down to the angle of the cabin roof. When the page loads, **Three.js** builds the models in your browser. Procedural modeling fills in finer details like rock fractures and the spacing of branches. Fixed seeds keep those details consistent from one visit to the next.

- **[The mountains](src/terrain.js)** start with three lists of coordinates that set the peaks and saddles along each ridgeline. The code extends the slopes down from each crest, carves gullies between spurs, and joins the points into **23,078 triangles** across the three ranges.
- **[The forest](src/valley.js)** uses three versions of a fir, from four tiers of branches to nineteen. Trees share geometry, with each one tilted, rotated, and scaled to fit the hillside.
- **[The cabin](src/valley.js#L260)** comes together beam by beam, from the stacked timber walls to the pitched roof and the frames around the glowing windows.
- **[The trout](src/fish.js)** has a body built from eight rings, plus fins and a forked tail that flexes during the jump. Each [bird](src/birds.js) flaps a mirrored pair of six-triangle wings.

### How the light moves

**WebGL 2** renders the scene in real time as you scroll.

- **[The light](src/light.js)** hits each triangle at a different angle. As the sun drops, the valley falls into shadow while the snow on the highest faces still glows.
- **[The lake](src/main.js)** gets its reflection from a second camera below the waterline. A shader ripples the reflected trees and cabin lights, adding rings where the trout lands.

## Run it locally

Download [`index.html`](https://github.com/comountainclimber/alpine-light/raw/refs/heads/main/index.html) and open it in a WebGL 2 browser. It works offline.

The [build](build.mjs) packs Three.js, the model definitions, shaders, and styles into **one 521 KB HTML file**. GitHub Pages serves it in **about 140 KB** with gzip. The browser builds the geometry and textures locally, so there are no separate model or texture files to download.

<details>
<summary><strong>Build, test and publish</strong></summary>

Use Node.js 22 or later and Google Chrome.

```sh
npm ci
npm run build
npm test
npm start
```

Open [the local preview](http://127.0.0.1:4178/). The Playwright tests save desktop and mobile screenshots in `test-output/`. To check the live site, run `npm test -- https://comountainclimber.github.io/alpine-light/`.

GitHub Pages serves the root of `main`. After editing `src/`, rebuild and commit `index.html` alongside the source changes.

</details>
