import * as T from 'three';

export function randomStream(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const rand = randomStream(2112);
const values = Float32Array.from({ length: 65536 }, () => rand() * 2 - 1);
const lerp = (a, b, t) => a + (b - a) * t;
export function noise(x, y) {
  let i = Math.floor(x),
    j = Math.floor(y);
  const a = i & 255,
    b = (i + 1) & 255,
    c = (j & 255) << 8,
    d = ((j + 1) & 255) << 8;
  x -= i;
  y -= j;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  return lerp(lerp(values[c + a], values[c + b], x), lerp(values[d + a], values[d + b], x), y);
}
export function noiseMap() {
  const r = randomStream(347);
  const data = Uint8Array.from({ length: 512 * 512 }, () => r() * 256);
  const map = new T.DataTexture(data, 512, 512, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// The mesh runs from the near edge of each range toward its back.
// Depth is positive down the valley, and becomes -Z in the scene.
export function grid(x0, x1, d0, d1, nx, nd, fn, seed = 48) {
  const rng = randomStream(seed);
  const positions = [],
    indices = [],
    info = [];
  for (let j = 0; j <= nd; j++)
    for (let i = 0; i <= nx; i++) {
      let x = lerp(x0, x1, (i + (rng() - 0.5) * 0.66) / nx);
      let d = lerp(d0, d1, (j + (rng() - 0.5) * 0.66) / nd);
      let [h, a = 0, b = 0, c = 0] = fn(x, d);
      positions.push(x, h, -d);
      info.push(a, b, c);
      if (i && j) {
        const t = j * (nx + 1) + i,
          l = t - nx - 1;
        if (rng() > 0.5) indices.push(l - 1, l, t, l - 1, t, t - 1);
        else indices.push(l - 1, l, t - 1, l, t, t - 1);
      }
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('info', new T.Float32BufferAttribute(info, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Connected skyline profiles in local (across, elevation) coordinates.
// Each profile has a crest, shoulders, saddles and lower, branching spurs.
const profiles = [
  [
    [-400, 47],
    [-270, 64],
    [-215, 71],
    [-151, 58],
    [-116, 64],
    [-64, 72],
    [-37, 60],
    [-21, 51],
    [-9, 55],
    [-5, 52],
    [2, 52],
    [14, 44],
    [21, 42],
    [24, 39],
    [34, 41],
    [41, 36],
    [53, 32],
    [59, 36],
    [64, 35],
    [73, 41],
    [82, 48],
    [86, 47],
    [94, 57],
    [97, 58],
    [103, 54],
    [121, 70],
    [176, 82],
    [241, 58],
    [345, 68],
    [400, 55],
  ],
  [
    [-400, 71],
    [-306, 94],
    [-250, 78],
    [-232, 67],
    [-193, 72],
    [-188, 67],
    [-162, 63],
    [-132, 72],
    [-123, 79],
    [-116, 74],
    [-103, 86],
    [-87, 77],
    [-78, 72],
    [-60, 80],
    [-53, 77],
    [-45, 62],
    [-35, 60],
    [-30, 52],
    [-20, 49],
    [-15, 50],
    [-7, 46],
    [4, 38],
    [8, 39],
    [17, 33],
    [21, 33],
    [36, 24],
    [54, 20],
    [60, 22],
    [77, 29],
    [91, 43],
    [101, 44],
    [117, 63],
    [121, 68],
    [126, 64],
    [130, 65],
    [142, 54],
    [166, 69],
    [178, 77],
    [213, 60],
    [245, 81],
    [330, 66],
    [400, 41],
  ],
  [
    [-400, 57],
    [-316, 64],
    [-266, 77],
    [-232, 56],
    [-222, 68],
    [-207, 63],
    [-191, 69],
    [-179, 75],
    [-172, 76],
    [-164, 69],
    [-158, 71],
    [-147, 66],
    [-133, 75],
    [-123, 72],
    [-114, 81],
    [-106, 79],
    [-99, 88],
    [-96, 94],
    [-89, 96],
    [-84, 103],
    [-80, 112],
    [-76, 101],
    [-70, 92],
    [-65, 90],
    [-60, 94],
    [-54, 90],
    [-51, 85],
    [-44, 77],
    [-35, 64],
    [-30, 60],
    [-26, 52],
    [-22, 50],
    [-19, 51],
    [-11, 43],
    [-6, 37],
    [5, 27],
    [21, 19],
    [37, 13],
    [60, 14],
    [73, 21],
    [86, 31],
    [93, 36],
    [98, 42],
    [104, 43],
    [115, 53],
    [124, 58],
    [127, 57],
    [133, 65],
    [139, 69],
    [144, 66],
    [148, 71],
    [158, 72],
    [169, 84],
    [178, 87],
    [184, 81],
    [189, 83],
    [198, 76],
    [219, 71],
    [258, 58],
    [320, 69],
    [400, 51],
  ],
];
const spurs = [
  [-173, -26, 14],
  [-125, -22, 15],
  [-113, -40, 20],
  [-95, -36, 17],
  [-81, -18, 23],
  [-72, 18, 17],
  [-55, -10, 18],
  [-38, 22, 10],
  [-15, 18, 7],
  [102, -6, 10],
  [133, -22, 16],
  [144, 12, 12],
  [161, -19, 13],
  [179, -12, 22],
  [212, -13, 14],
];
const clamp = (t) => Math.max(0, Math.min(1, t));
function interpolate(profile, x) {
  let i = 1;
  while (i < profile.length - 1 && x > profile[i][0]) i++;
  const [x0, y0] = profile[i - 1],
    [x1, y1] = profile[i];
  return lerp(y0, y1, clamp((x - x0) / (x1 - x0)));
}

function carve(profile, x, d, tier) {
  const crest = 272 + 11 * noise(0.023 * x, 31 + tier) + 4 * noise(0.057 * x, 6 + tier);
  const t = clamp((crest - d) / 115);
  const q = x - Math.tanh(x / 34) * 13 * t + 4 * t * noise(0.043 * x, 7);
  const top = interpolate(profile, q);
  const smoothed = (interpolate(profile, q - 15) + top + interpolate(profile, q + 15)) / 3;
  const height = lerp(top, smoothed, clamp(t * 2.9));
  let rib = 0;
  for (const [start, dx, amp] of spurs) {
    const path = start + dx * t + Math.sin(t * 10 + start) * 1.55;
    rib = Math.max(rib, amp * (1 - Math.abs(x - path) / (5 + 24 * t)));
  }
  // A broken headwall, an abrupt shelf, then elongated scree fans.
  let y = height * (1 - t) ** 1.55 + Math.sin(Math.PI * t ** 0.77) * rib - Math.max(0, d - crest) * 1.76;
  const a = (x + noise(x * 0.08, d * 0.072) * 0.67 + 4.3 * noise(x * 0.025, d * 0.032)) * 0.077;
  const b = (d + x * 0.12) * 0.023;
  let rock = 0,
    amp = 8.1,
    u = a,
    v = b;
  for (let i = 0; i < 5; i++) {
    rock += amp * (0.35 - Math.abs(noise(u, v)));
    const z = u * 2.03 - v * 0.36;
    v = v * 2.14 + u * 0.46;
    u = z;
    amp *= 0.49;
  }
  const fractures = rock * 1.14 + noise(a, b) * 2.2 + noise(x * 0.034, d * 0.029) * 2.3;
  const step = y * 0.31 + x * 0.052 + noise(a * 0.35, b * 0.6) * 0.6;
  y += clamp(y / 26) * (fractures + 1.02 * Math.sin(step) + 0.46 * Math.sin(step * 2.3));
  return [y - 2, tier, 0, 0];
}

// Sample neighbouring heights in eight directions at three distances.
// Concave faces receive less skylight. A separate horizon angle represents
// the ridges between each vertex and the setting sun.
function terrainLight(mesh, nx, nd) {
  const points = mesh.attributes.position.array,
    info = mesh.attributes.info.array;
  const stride = nx + 1,
    sx = 710 / nx,
    sd = 143 / nd;
  const offsets = [];
  for (const r of [2.5, 7, 16])
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * k) / 4;
      const di = Math.round((r * Math.cos(a)) / sx),
        dj = Math.round((r * Math.sin(a)) / sd);
      if (!di && !dj) continue;
      offsets.push([di, dj, 1 / Math.hypot(di * sx, dj * sd)]);
    }
  const rays = [];
  for (let r = 1.7; r <= 65; r *= 1.36) {
    const di = Math.max(1, Math.round(r / sx)),
      dj = Math.round((0.31 * r) / sd);
    rays.push([di, dj, 1 / Math.hypot(di * sx, dj * sd)]);
  }
  for (let j = 0; j <= nd; j++)
    for (let i = 0; i <= nx; i++) {
      const ix = 3 * (i + stride * j),
        h = points[ix + 1];
      if (h <= 0) continue;
      let cavity = 0,
        horizon = -0.6;
      for (const [dx, dz, scale] of offsets) {
        if (i + dx < 0 || i + dx > nx || j + dz < 0 || j + dz > nd) continue;
        const slope = (points[ix + 3 * (dx + dz * stride) + 1] - h) * scale;
        cavity += slope / Math.sqrt(1 + slope * slope);
      }
      for (const [dx, dz, scale] of rays) {
        if (i + dx > nx || j + dz > nd) break;
        horizon = Math.max(horizon, (points[ix + 3 * (dx + dz * stride) + 1] - h) * scale);
      }
      info[ix + 1] = clamp(0.72 - 0.095 * cavity);
      info[ix + 2] = Math.min(1.65, horizon);
    }
}

export function ranges(scene, material) {
  profiles.forEach((profile, tier) => {
    const nx = [99, 128, 178][tier];
    const nd = [19, 24, 37][tier];
    const geo = grid(-355, 355, 149, 292, nx, nd, (x, d) => carve(profile, x, d, tier), tier + 43);
    terrainLight(geo, nx, nd);
    const m = new T.Mesh(geo, material);
    const scale = [2.67, 1.66, 1][tier];
    m.scale.setScalar(scale);
    m.position.y = 8 * (1 - scale);
    scene.add(m);
  });
}
