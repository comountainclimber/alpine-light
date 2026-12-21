import * as T from 'three';

// Paired articulated wings, with the outer feathers trailing the inner wing.
export function flock(scene) {
  const ink = new T.MeshBasicMaterial({ color: 0x392132, side: T.DoubleSide, transparent: true });
  const body = new T.SphereGeometry(1, 6, 4);
  const wing = new T.BufferGeometry();
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, -0.1, 0, 0, 0.1, 0.49, 0.115, 0.061, 0.42, 0.116, -0.13, 1, 0.065, 0.12, 0.45, 0.19, -0.05,
        0.74, 0.14, 0.125,
      ],
      3,
    ),
  );
  wing.setIndex([0, 1, 2, 2, 3, 0, 0, 5, 3, 3, 5, 4, 3, 4, 2, 2, 4, 6]);
  const flock = new T.Group();
  const birds = [
    [-8, 1, 6, 0.92],
    [-5.1, 3.4, 11, 0.76],
    [-2.5, -0.1, -1, 1.12],
    [1, 1.1, 3, 0.93],
    [5, 2.5, 9, 0.68],
    [5.5, -1, 10, 0.61],
  ].map(([x, y, z, scale], i) => {
    const bird = new T.Group(),
      torso = new T.Mesh(body, ink);
    torso.scale.set(0.074, 0.071, 0.28);
    bird.add(torso);
    const a = new T.Mesh(wing, ink),
      b = new T.Mesh(wing, ink);
    b.scale.x = -1;
    bird.add(a, b);
    bird.scale.setScalar(scale);
    flock.add(bird);
    return (time, s) => {
      const t = time + i * 3.17,
        beat = 0.24 + Math.sin(t * 4.8) * (0.21 + 0.19 * Math.sin(t * 0.94));
      a.rotation.z = beat;
      b.rotation.z = -beat;
      bird.rotation.z = Math.sin(0.84 * t) * 0.2;
      bird.rotation.y = -0.44 + Math.cos(t * 0.3) * 0.24;
      bird.position.set((x + Math.sin(t * 0.37)) * (0.7 + 0.3 * s), y + 0.54 * Math.cos(t * 0.74), z);
    };
  });
  scene.add(flock);
  return (time, s, night) => {
    const t = time * 0.052;
    ink.opacity = 0.91 * (1 - night);
    flock.visible = ink.opacity > 0.003;
    flock.position.set((-7 + Math.sin(t) * 47) * s, 33.6 + Math.sin(t * 2) * 2, -135 + Math.cos(t) * 26);
    flock.scale.setScalar(0.43 + 0.57 * s);
    birds.forEach((move) => move(time, s));
  };
}
