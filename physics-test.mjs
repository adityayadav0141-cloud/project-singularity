import assert from "node:assert/strict";
import * as T from "./vendor/three.module.js";
import { objects } from "./objects.js";
const p = {
  scale: 1,
  mu: 4,
  gravity: 1,
  distance: 8,
  size: 0.37,
  massObj: 1,
  angle: 0,
  velocity: 1,
  absorbed: 0,
  rot: 0,
  spin: 0.3,
  bright: 1,
  density: 1,
  showDisk: 1,
  showSky: 1,
  count: 100,
};
const scene = new T.Scene(),
  sim = objects(scene, new T.PerspectiveCamera(), p, () => {});
const initial = scene.children.length;
const planet = sim.spawn(0);
const period = 2 * Math.PI * Math.sqrt(8 ** 3 / p.mu);
for (let i = 0; i < 600; i++) sim.update(period / 600, (i * period) / 600);
assert.ok(Math.abs(planet.mesh.position.length() - 8) < 0.001);
assert.ok(
  planet.mesh.position.distanceTo(new T.Vector3(-1, 0.17, 0).setLength(8)) <
    0.001,
);
p.velocity = 1.6;
const escaping = sim.spawn(0);
for (let i = 0; i < 200; i++) sim.update(0.05, i * 0.05);
assert.ok(escaping.mesh.position.length() > 10);
sim.clear();
const falling = sim.spawn(
  0,
  new T.Vector3(-8, 2, 1),
  new T.Vector3(0.91, -0.16, 0.12),
);
falling.r = 0.56;
let debris = false;
for (let i = 0; i < 300; i++) {
  sim.update(0.05, i * 0.05);
  debris ||= scene.children.some((o) => o.userData.speeds);
}
assert.ok(falling.broken && debris);
assert.equal(p.absorbed, 1);
assert.equal(scene.children.length, initial);
console.log("Orbit closure, escape, disruption, absorption, cleanup passed");
