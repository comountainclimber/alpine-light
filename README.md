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
  <kbd>Space</kbd>&nbsp;Play&nbsp;or&nbsp;pause &emsp;
  <kbd>←</kbd>&nbsp;<kbd>→</kbd>&nbsp;Step&nbsp;through&nbsp;time &emsp;
  <kbd>Home</kbd>&nbsp;<kbd>End</kbd>&nbsp;Jump&nbsp;to&nbsp;either&nbsp;end &emsp;
  <kbd>F</kbd>&nbsp;Fullscreen
</p>

## How the light moves

![The same summit rendered as a wireframe, in golden sunlight, and in blue moonlight.](docs/ridgeline.webp)

**Three.js and WebGL 2** render the scene in real time. JavaScript builds every mesh, down to the [birds’ wings](src/birds.js) and the [trout’s forked tail](src/fish.js). The [forest](src/valley.js) reuses a handful of pine shapes at different scales and angles.

- **[The ridges](src/terrain.js)** start as three sets of summit heights. The terrain generator carves gullies into the slopes and estimates how much sky each point can see.
- **[The light](src/light.js)** hits each triangle at a different angle. As the sun drops, the valley falls into shadow while the snow on the highest faces still glows.
- **[The lake](src/main.js)** gets its reflection from a second camera below the waterline. A shader ripples the reflected trees and cabin lights, adding rings where the trout lands.

## Run it locally

Download [`index.html`](https://github.com/comountainclimber/alpine-light/raw/refs/heads/main/index.html) and open it in a WebGL 2 browser. The entire scene fits in one file and works offline.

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
