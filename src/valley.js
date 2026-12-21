import * as T from 'three';
import { shader } from './light.js';
import { grid, noise, randomStream } from './terrain.js';

function landscapeMaterial() {
  return shader(
    `
    if(pos.y<-.03)discard;
    vec3 n=normalize(vNormal);
    float kind=vInfo.x, tone=vInfo.y;
    float shade=sat(dot(n,lightDir())*.85+.14);
    float direct=daylight()*shade;
    vec3 base=blend(vec3(.042,.046,.103),vec3(.025,.023,.064),vec3(.008,.016,.044));
    vec3 tint=blend(vec3(.255,.117,.10),vec3(.13,.061,.085),vec3(.034,.074,.125));
    vec3 color=base+direct*tint;
    if(kind<.5){
      // Ground
      color=base+tint*(.15+tone*.14+direct*.85);
    }else if(kind<1.5){
      // Pine boughs
      color=base*(.52+tone*.6)+tint*direct*(.12+.28*tone);
    }else if(kind<2.5){
      // Stone
      color=base*(.72+tone*.53)+tint*(.14+.82*direct);
    }else if(kind<3.5){
      // Timber
      color=base*.83+vec3(.51,.218,.083)*tone*(.24+.48*daylight()+.37*shade);
    }else if(kind<4.5){
      // Roof, metalwork, unlit wood
      color=base*(.66+tone*.56)+tint*(.06+.58*direct)*tone;
    }else if(kind<5.5){
      // Lit glazing
      float lamp=exp(-abs(pos.y-2.4)*.88);
      color=mix(vec3(.96,.337,.056),vec3(1.3,1.,.58),tone*.40+lamp*.71);
      color*=.75+.25*max(night,smoothstep(.02,.54,phase));
    }
    // Warm spill from the windows onto the railing, stones and shore.
    vec3 windowPos=vec3(24.7*widthScale-1.65,2.35,-57.65);
    float proximity=length((pos-windowPos)*vec3(1.,1.3,1.));
    color+=vec3(1.,.42,.09)*(.68+night*.74)*exp(-proximity*.6)*(.41+max(0.,n.y));
    float depth=max(0.,-pos.z-23.);
    float mist=(1.-exp(-depth*.006))*exp(-max(pos.y-1.,0.)*.027);
    vec3 fog=blend(vec3(.615,.322,.38),vec3(.41,.214,.347),vec3(.129,.238,.396));
    color=mix(color,fog,sat(mist*(.82+.24*exp(-pos.y*.32))));
    float haze=exp(-delta*4.2);
    color+=glow()*(.45*mist*haze+.23*smoothstep(58.,177.,depth))*mix(1.,.29,night);
    color+=glow()*exp(-pos.y*.64)*.14*smoothstep(63.,205.,depth)*mix(1.,.35,night);
    gl_FragColor=vec4(finish(color),1.);
  `,
    { side: T.DoubleSide },
  );
}

class Model {
  positions = [];
  data = [];
  tri(a, b, c, type, tone = 1) {
    this.positions.push(...a, ...b, ...c);
    for (let j = 0; j < 3; j++) this.data.push(type, tone, 0);
  }
  quad(a, b, c, d, type, tone) {
    this.tri(a, b, c, type, tone);
    this.tri(c, d, a, type, tone);
  }
  mesh(mat) {
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('info', new T.Float32BufferAttribute(this.data, 3));
    geom.computeVertexNormals();
    return new T.Mesh(geom, mat);
  }
}

function fir(detail, rng) {
  const tree = new Model();
  const radial = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  const bark = (i, y) => radial(0.011 * (1 - 0.86 * y), (i * Math.PI) / 3, y);
  for (let k = 0; k < 6; k++)
    tree.quad(bark(k, -0.04), bark(k, 0.98), bark(k + 1, 0.98), bark(k + 1, -0.04), 4, 0.58);
  // Overlapping crowns with individually tapered, drooping branches.
  let levels = [4, 10, 19][detail],
    branches = [5, 7, 9][detail];
  for (let j = 0; j < levels; j++) {
    let gap = 0.87 / levels;
    let h = 0.12 + j * gap;
    const r = 0.155 * (1 - h) ** 0.82 * (0.78 + rng() * 0.4);
    let apex = j === levels - 1 ? 1 : Math.min(0.988, h + gap * (detail ? 1.52 : 2.2) + 0.016);
    const phase = rng() * 6.28;
    for (let i = 0; i < branches; i++) {
      const angle = ((i + rng() * 0.35) * 6.283) / branches + phase;
      const radius = r * (0.56 + rng() * 0.83);
      let tone = rng() * 0.79 + 0.25;
      const tip = radial(radius, angle, h + (rng() - 0.29) * gap * 0.83);
      const a = radial(r * 0.52, angle - 3.45 / branches, h + gap * 0.45);
      const b = radial(r * 0.49, angle + 3.45 / branches, h + gap * 0.32);
      const crown = [0, apex, 0];
      tree.tri(crown, a, tip, 1, tone);
      tree.tri(crown, tip, b, 1, tone * 0.79);
      if (detail > 0) {
        tree.tri([0, h, 0], tip, a, 1, 0.33);
        tree.tri([0, h, 0], b, tip, 1, 0.42);
      }
      if (detail === 2) {
        for (let k = 0; k < 5; k++) {
          let t = 0.42 + 0.14 * k;
          let y = h + 0.058 * (1 - t);
          let length = 0.047 * (1 - h * 0.75) * (0.6 + rng() * 0.8);
          let off = (k % 2 ? 1 : -1) * length;
          let end = radial(radius * t + length * 0.53, angle + off / (r + 0.01), y - length * 1.08);
          tree.tri(
            radial(radius * t * 0.76, angle, y + 0.016),
            end,
            radial(radius * t, angle, y - 0.013),
            1,
            tone * 0.77,
          );
          tree.tri(
            radial(radius * t * 0.8, angle, y),
            end,
            radial(radius * t, angle + 0.18, y + 0.004),
            1,
            tone,
          );
        }
      }
    }
  }
  return tree;
}

function plant(scene, plants, mat, rng) {
  for (let level = 0; level < 3; level++) {
    if (!plants[level].length) continue;
    const firTree = fir(level, rng).mesh(mat);
    const batch = new T.InstancedMesh(firTree.geometry, mat, plants[level].length);
    const obj = new T.Object3D();
    plants[level].forEach(([x, y, z, h], i) => {
      obj.position.set(x, y, z);
      obj.rotation.set((rng() - 0.5) * 0.094, rng() * 6.283, (rng() - 0.5) * 0.09);
      const r = h * (rng() * 0.42 + 0.85);
      obj.scale.set(r, h, r);
      obj.updateMatrix();
      batch.setMatrixAt(i, obj.matrix);
    });
    scene.add(batch);
  }
}

// Position each forested ridge by its shoreline and its elevation at the edge.
const banks = [
  [1, 169, -1.45, 4.4, 16, 1750, 2.1],
  [-1, 140, -0.17, 30, 21, 1990, 2.5],
  [1, 123, 0.08, 29, 26, 1700, 3.1],
  [-1, 104, 0.015, 25, 22, 1360, 3.7],
  [1, 79, 0.226, 19, 23, 610, 5.3],
  [-1, 57, 0.27, 12, 18, 410, 6.2],
  [1, 53, 0.3, 7.2, 13, 190, 5.6],
  [-1, 29, 0.43, 5.4, 12, 80, 6.8],
  [1, 20, 0.52, 3.2, 10, 25, 4.8],
  [-1, 17, 0.38, 3.5, 9, 23, 5.8],
];

export function valley(scene, s) {
  const mat = landscapeMaterial();
  const rng = randomStream(379);
  const plants = [[], [], []];
  const outcrops = [];
  const cabinX = 24.7 * s,
    cabinD = 60;
  banks.forEach(([side, depth, start, rise, span, count, size], k) => {
    const length = depth * (1.37 - start) * s;
    const offset = start * depth * s;
    const near = k > 6;
    function land(x, d) {
      const local = (x * side - offset) / s;
      const t = local / depth;
      const a = (d - depth - span * 0.67) / span;
      const n = noise((x * 6) / depth, d * 0.13) * 0.17 + noise((x * 18) / depth, d * 0.29) * 0.076;
      const level = 0.065 + Math.max(0, t) * (0.86 + 0.075 * Math.cos(x * 0.095)) + n * (near ? 1 : 0.59);
      let h = rise * (level - 0.72 * a * a) - 0.32;
      h = Math.min(h, local * 0.36 + 0.1 + n * 3);
      if (t < -0.01) h = Math.min(-0.25, h);
      if (k === 6) {
        const dist = Math.hypot((x - cabinX) * 1.05, d - cabinD);
        const f = Math.max(0, Math.min(1, (dist - 4) * 0.36));
        h = h * f + (1.08 + noise(x, d) * 0.09) * (1 - f);
      }
      return h;
    }
    let xA = side * (offset - 3),
      xB = side * (offset + length);
    const min = depth - span * 1.1,
      max = depth + span * 2.36;
    const g = grid(
      Math.min(xA, xB),
      Math.max(xA, xB),
      min,
      max,
      near ? 64 : 124,
      near ? 38 : 48,
      (x, d) => [land(x, d), 0, noise(x, d)],
      k + 10,
    );
    scene.add(new T.Mesh(g, mat));
    for (let j = 0; j < count; j++) {
      const x = side * (offset + length * rng() * 0.88);
      const d = depth + span * (rng() * 1.78 - 0.23);
      const h = land(x, d);
      if (h < 0 || Math.abs(x) > d * 1.09 * s) continue;
      if (k === 6 && Math.abs(x - cabinX) < 5.7 && d < 64) continue;
      if (k === 9 || k === 8) continue;
      const height = size * (0.42 + 0.86 * rng()) * (0.72 + 0.28 * s);
      plants[near ? 1 : 0].push([x, h - 0.19, -d, height]);
    }
    if (k > 4) {
      for (let j = 0; j < 113; j++) {
        const x = side * (offset + length * rng() * 0.69);
        const d = depth + span * (rng() * 1.28 - 0.55);
        const h = land(x, d);
        if (h > 1.3 || h < -1 || Math.abs(x) > d * s) continue;
        if (k === 6 && Math.abs(x - cabinX) < 3.5 && Math.abs(d - cabinD) < 4.3) continue;
        const r = (0.19 + rng() ** 2 * (near ? 1.54 : 1.17)) * (0.55 + 0.45 * s);
        outcrops.push([x, h - 0.15, -d, r]);
      }
    }
  });
  for (const [x, y, d, h] of [
    [-14.6, 1, 23, 11.5],
    [-12.2, 0.5, 25, 8.8],
    [-16.1, 0.4, 24.2, 14.2],
    [-17.6, 0.2, 29, 10.2],
    [14.32, 0.1, 22, 9.8],
    [17.9, 0, 23, 12.2],
    [14.4, 0.4, 24.7, 6.7],
    [20, 0.9, 28, 8.2],
    [33.5, 0.5, 56, 9.2],
    [30.8, 0.4, 54, 7.7],
    [18.8, 0.23, 60, 6.8],
    [17.1, 0.1, 61, 4.1],
  ])
    plants[2].push([x * s, y, -d, h * (0.72 + 0.28 * s)]);
  plant(scene, plants, mat, rng);
  const rock = new T.DodecahedronGeometry(1);
  const stones = new Model(),
    p = rock.attributes.position;
  for (let [x, y, z, r] of outcrops) {
    const m = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rng(), rng() * 5, rng() * 0.45)),
      new T.Vector3(r * 1.34, r * 0.62, r * 0.8),
    );
    const pt = (i) => new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(m).toArray();
    let v = rng();
    for (let i = 0; i < p.count; i += 3) stones.tri(pt(i), pt(i + 1), pt(i + 2), 2, v);
  }
  scene.add(stones.mesh(mat));
  chalet(scene, mat, cabinX, 1, -cabinD, Math.min(0.89, s * 1.3));
}

function chalet(scene, mat, x, y, z, scale) {
  const house = new Model();
  function beam(x, y, z, w, h, d, kind, tone, angle = 0) {
    const corner = (a, b, c) => [
      x + Math.cos(angle) * a * w - Math.sin(angle) * b * h,
      y + Math.sin(angle) * a * w + Math.cos(angle) * b * h,
      z + c * d,
    ];
    const v = Array.from({ length: 8 }, (_, i) =>
      corner((i & 1) - 0.5, ((i >> 1) & 1) - 0.5, ((i >> 2) & 1) - 0.5),
    );
    for (const [a, b, c, d] of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [1, 3, 7, 5],
      [3, 2, 6, 7],
      [2, 0, 4, 6],
    ])
      house.quad(v[a], v[b], v[c], v[d], kind, tone);
  }
  beam(0, -0.27, 0, 6.35, 0.63, 5.9, 4, 0.86);
  beam(0, 0.07, 0.39, 6.8, 0.23, 6.84, 3, 0.58);
  for (let i = 0; i < 14; i++)
    beam(0, 0.22 + i * 0.17, 0, 5.99, 0.16, 5.49, 3, 0.65 + Math.sin(i * 23) * 0.14);
  for (const side of [-1, 1]) {
    house.tri([-3, 2.52, 2.74 * side], [3, 2.52, 2.74 * side], [0, 5.65, 2.74 * side], 3, 0.62);
    beam(side * 1.72, 3.96, 0, 5.11, 0.27, 6.54, 4, 0.92, -side * 0.808);
    beam(side * 1.72, 3.96, 3.28, 5.11, 0.16, 0.12, 3, 0.95, -side * 0.808);
    for (const b of [-1, 1]) beam(side * 2.87, 1.32, 2.73 * b, 0.19, 2.57, 0.19, 4, 0.81);
    for (const p of [-1.67, 0.05, 1.72]) {
      beam(side * 3.02, 1.39, p, 0.09, 1.24, 1, 4, 0.61);
      beam(side * 3.08, 1.39, p, 0.04, 1.01, 0.85, 5, 0.62);
      beam(side * 3.12, 1.39, p, 0.04, 1.06, 0.064, 4, 1);
    }
    for (let i = 0; i < 3; i++) {
      const cx = side * (0.52 + i * 0.91);
      beam(cx, 1.43, 2.8, 0.81, 1.89, 0.08, 5, 0.48 + Math.sin(i * 17) * 0.26);
    }
    house.tri([side * 0.1, 2.64, 2.81], [side * 2.44, 2.64, 2.81], [side * 0.1, 5.05, 2.81], 5, 0.61);
    beam(side * 0.97, 3.23, 2.84, 0.09, 1.75, 0.09, 4, 0.74);
    beam(side * 2.9, 1.36, 3.55, 0.115, 2.39, 0.115, 3, 0.78);
    beam(side * 2.24, 1.02, 3.8, 2.18, 0.1, 0.13, 3, 0.82);
    for (let k = 0; k <= 5; k++) beam(side * (1.22 + 0.412 * k), 0.58, 3.8, 0.057, 0.84, 0.061, 4, 0.8);
  }
  beam(0, 1.67, 2.88, 5.5, 0.081, 0.083, 4, 0.7);
  beam(0, 3.33, 2.88, 3.81, 0.098, 0.083, 4, 0.7);
  beam(0, 2.81, 2.87, 0.16, 5.25, 0.13, 4, 0.51);
  beam(1.74, 4.64, -1.33, 0.69, 2.54, 0.71, 2, 0.89);
  beam(1.74, 5.96, -1.33, 0.86, 0.19, 0.84, 4, 0.5);
  for (let i = 0; i < 5; i++) beam(0, -0.03 - i * 0.16, 4 + i * 0.4, 2.64, 0.18, 0.5, 3, 0.61);
  const building = house.mesh(mat);
  building.position.set(x, y, z);
  building.scale.setScalar(scale);
  building.rotation.y = -0.76;
  scene.add(building);
}
