import * as T from 'three';
import { randomStream } from './terrain.js';
import { u, shader } from './light.js';

// A trout with a tapered body, a forked tail, a dorsal fin and paired fins.
// Local +X points toward the nose, so the body pitches into the flight path.
function trout() {
  const vertices = [],
    indices = [],
    colors = [];
  const rings = [
    [-0.6, 0.029],
    [-0.48, 0.06],
    [-0.22, 0.139],
    [0.03, 0.174],
    [0.29, 0.17],
    [0.5, 0.133],
    [0.63, 0.076],
    [0.72, 0.015],
  ];
  const sides = 12;
  rings.forEach(([x, r], j) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 2 * Math.PI;
      vertices.push(x, r * Math.cos(a), 0.68 * r * Math.sin(a));
      colors.push(0, Math.cos(a), x);
      if (j > 0) {
        const p = j * sides + i,
          q = j * sides + ((i + 1) % sides);
        indices.push(p - sides, q - sides, p, q - sides, q, p);
      }
    }
  });
  function fin(...points) {
    const offset = vertices.length / 3;
    for (const [x, y, z = 0] of points) {
      vertices.push(x, y, z);
      colors.push(1, 0, 0);
    }
    for (let i = 1; i < points.length - 1; i++) indices.push(offset, offset + i, offset + i + 1);
  }
  fin([-0.49, 0], [-0.83, 0.217], [-0.774, 0.027], [-0.84, -0.174]);
  fin([-0.24, 0.12], [-0.27, 0.29], [0.05, 0.15]);
  fin([-0.31, -0.1], [-0.42, -0.185], [-0.14, -0.126]);
  for (const side of [-1, 1])
    fin([0.31, -0.016, 0.118 * side], [0.08, -0.16, 0.17 * side], [0.24, -0.096, 0.08 * side]);
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('info', new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const material = shader(
    `
    if(pos.y<0.)discard;
    vec3 rgb=mix(vec3(.95,.64,.37),vec3(.18,.255,.29),smoothstep(-.5,.17,vInfo.y));
    rgb=mix(rgb,vec3(.044,.103,.135),smoothstep(.16,.90,vInfo.y));
    rgb+=vec3(.53,.097,.028)*exp(-abs(vInfo.y+.08)*6.);
    if(vInfo.x>.5)rgb=vec3(.24,.078,.074);
    if(abs(vInfo.z-.53)<.032&&abs(vInfo.y-.24)<.27)rgb=vec3(.04,.02,.03);
    rgb+=vec3(.81,.44,.21)*smoothstep(.68,.99,dot(normalize(vNormal),normalize(vec3(.35,.84,-.24))));
    gl_FragColor=vec4(rgb,1.);
  `,
    { side: T.DoubleSide },
  );
  return new T.Mesh(geom, material);
}

export function fishingLake(scene) {
  const group = new T.Group(),
    fish = trout();
  const fishSize = 0.65;
  group.add(fish);
  const random = randomStream(609);
  const drop = new T.IcosahedronGeometry(1, 0);
  const spray = new T.InstancedMesh(drop, new T.MeshBasicMaterial({ color: 0xffe2b2 }), 44);
  spray.frustumCulled = false;
  const velocities = Array.from({ length: spray.count }, () => {
    const a = random() * Math.PI * 2,
      speed = 0.52 + random() * 2.2;
    return [
      Math.cos(a) * speed,
      1.3 + random() * 3.2,
      Math.sin(a) * speed,
      fishSize * (0.018 + 0.036 * random()),
    ];
  });
  const tmp = new T.Object3D();
  group.add(spray);
  group.visible = false;
  scene.add(group);
  const duration = 1.34,
    depth = -36.5;
  let age = Infinity,
    direction = -1,
    start = 0,
    range = 0;
  const body = fish.geometry.attributes.position;
  const rest = body.array.slice();
  function jump() {
    if (age < 2.65) return;
    age = -0.12;
    direction *= -1;
    range = direction * 5.6 * u.widthScale.value;
    start = -3.3 * u.widthScale.value - range * 0.5;
    group.visible = true;
  }
  function update(dt) {
    if (!group.visible) return false;
    age += dt;
    if (age > 3.55 || u.night.value > 0.08) {
      group.visible = false;
      age = Infinity;
      u.splash.value.w = -5;
      return true;
    }
    u.splash.value.set(start, start + range, depth, age);
    const t = age / duration;
    const scale = 0.64 + 0.36 * u.widthScale.value;
    fish.visible = age < duration + 0.15;
    fish.position.set(start + range * t, 9.6 * t * (1 - t) * scale, depth);
    fish.rotation.z = Math.atan2(9.6 * (1 - 2 * t) * scale, Math.abs(range));
    fish.rotation.y = direction < 0 ? Math.PI : 0;
    fish.scale.setScalar(1.33 * fishSize * scale);
    for (let i = 0; i < body.count; i++) {
      const x = rest[3 * i];
      body.setY(i, rest[3 * i + 1] - 0.3 * x * x + 0.11 * Math.sin(age * 17 + x * 3) * Math.max(0, -x));
      body.setZ(i, rest[3 * i + 2] + Math.sin(age * 23 + x * 2) * 0.24 * Math.max(0, -x));
    }
    body.needsUpdate = true;
    velocities.forEach(([vx, vy, vz, r], i) => {
      const landing = i >= 17;
      const time = age - (landing ? duration : 0);
      const y = time * (vy - 5.9 * time);
      tmp.position.set((landing ? start + range : start) + time * vx, y, depth + time * vz);
      tmp.scale.setScalar(y > 0.01 ? r : 0);
      tmp.scale.y *= 1.65;
      tmp.updateMatrix();
      spray.setMatrixAt(i, tmp.matrix);
    });
    spray.instanceMatrix.needsUpdate = true;
    return true;
  }
  return { jump, update };
}
