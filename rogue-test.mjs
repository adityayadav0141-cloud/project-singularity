import assert from "node:assert/strict";
import { encounter, powers } from "./rogue.js";
import { Vector3 as V } from "./vendor/three.module.js";
const total = (s) => s.bodies.reduce((n, b) => n + (b.dead ? 0 : b.mass), 0);
const momentum = (s) =>
  s.bodies.reduce(
    (v, b) => (b.dead ? v : v.addScaledVector(b.v, b.mass)),
    new V(),
  );
const s = encounter(),
  start = s.hole.x.clone(),
  first = s.bodies[2].x.clone(),
  mass = total(s);
assert.equal(s.belt.length, 2400);
assert.equal(s.stars.length, 4);
s.step(0, new V(1, 1, 1));
assert.ok(s.hole.x.equals(start));
assert.ok(s.auto);
for (let i = 0; i < 1200; i++) s.step(1 / 30);
assert.ok(s.hole.x.distanceTo(start) > 60 && s.distance > 60);
assert.ok(first.distanceTo(s.bodies[2].x) > 1);
assert.ok(
  s.suns >= 1 && s.planets > 0 && s.planets < 24 && s.disrupted.size >= 1,
);
assert.ok(Math.abs(total(s) - mass) < 1e-9);
assert.equal(s.hole.r, s.hole.mass / 10);
const survivors = s.bodies.filter(
  (b) => b.system === 0 && !b.broken && b.kind !== "Comet",
);
assert.ok(
  survivors.some(
    (b) =>
      b.v.clone().sub(s.hole.v).lengthSq() / 2 >
      (3.2 * s.hole.mass) / b.x.distanceTo(s.hole.x),
  ),
);
console.log(
  "40s demo:",
  s.suns,
  "stars,",
  s.planets,
  "planets absorbed,",
  survivors.length,
  "intact first-system bodies",
);
for (const power of powers) {
  const m = encounter();
  m.power = power;
  m.step(0.1, new V(-1, 2, -3));
  assert.ok(!m.auto);
  const before = momentum(m);
  for (let j = 0; j < 120; j++) m.step(1 / 30);
  assert.ok(momentum(m).distanceTo(before) < 1e-7);
  assert.ok(Math.abs(total(m) - mass) < 1e-9);
  assert.ok(
    m.bodies.every((b) => Number.isFinite(b.x.length() + b.v.length())),
  );
  if (power === 1000) assert.ok(m.suns > 0);
}
console.log(
  "Thrust, pause, motion, escape, mass, radius and momentum passed for all multipliers.",
);
