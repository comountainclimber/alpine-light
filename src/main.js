import * as T from 'three';
import { fishingLake } from './fish.js';
import { flock } from './birds.js';
import { ranges } from './terrain.js';
import { u, atmosphere, mountainRock, lake } from './light.js';
import { controls } from './controls.js';
import { valley } from './valley.js';

const canvas = document.querySelector('canvas');
const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
if (!context) {
  document.querySelector('header').hidden = true;
  document.querySelector('footer').hidden = true;
  document.getElementById('error').hidden = false;
  throw new Error('WebGL 2 unavailable');
}
const renderer = new T.WebGLRenderer({ canvas, context });
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(48, 1, 0.5, 1500);
const reflection = new T.PerspectiveCamera();
const rt = new T.WebGLRenderTarget(1, 1);
u.mirror.value = rt.texture;
const skyBody = atmosphere(scene);
const birds = flock(scene);
const fish = fishingLake(scene);
const terrain = new T.Group();
ranges(terrain, mountainRock());
scene.add(terrain);
const water = lake();
scene.add(water);
let shore;
let lastReflection = -1;
function resize() {
  const width = innerWidth,
    height = innerHeight,
    aspect = width / height;
  camera.aspect = aspect;
  camera.fov = 48 + Math.max(0, 1.15 - aspect) * 16;
  camera.updateProjectionMatrix();
  const s = Math.min(1, (aspect / 1.45) ** 0.77);
  u.widthScale.value = s;
  terrain.scale.set(s ** 0.75, 0.78 + 0.22 * s, 1);
  if (!shore || Math.abs(s - shore.userData.scale) > 0.024) {
    if (shore) {
      shore.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      scene.remove(shore);
    }
    shore = new T.Group();
    shore.userData.scale = s;
    valley(shore, s);
    scene.add(shore);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, Math.max(1, Math.sqrt(3500000 / (width * height))), 2));
  renderer.setSize(width, height, false);
  renderer.getDrawingBufferSize(u.resolution.value);
  rt.setSize(Math.floor(canvas.width * 0.68), Math.floor(canvas.height * 0.68));
}
resize();
addEventListener('resize', resize);
function render(now, phase, night, changed, dt) {
  u.night.value = night;
  u.phase.value = phase;
  u.clock.value = now;
  const s = u.widthScale.value;
  birds(now, s, night);
  const leaping = fish.update(dt);
  const t = phase;
  const x = (0.103 + 0.232 * t + night * (0.19 - 0.51 * t)) * s;
  const y = (0.301 - 0.286 * t) * (1 - night) + night * (0.196 + 0.187 * t);
  u.sun.value.set(x, y, -1).normalize();
  u.sunSize.value = 0.046 - night * 0.009;
  skyBody.position.copy(u.sun.value).multiplyScalar(1000);
  skyBody.scale.setScalar(1000 * u.sunSize.value);
  camera.position.set((t - 0.3) * 1.9 * s, 8 - (t - 0.3) * 0.68, -(t - 0.3) * 4.2);
  camera.rotation.x = 0.047;
  if (changed || leaping || now - lastReflection > 0.13) {
    lastReflection = now;
    reflection.copy(camera);
    reflection.position.y *= -1;
    reflection.rotation.x *= -1;
    water.visible = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, reflection);
    water.visible = true;
    renderer.setRenderTarget(null);
  }
  renderer.render(scene, camera);
}
controls(render, fish.jump);
