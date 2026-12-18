import * as T from "./vendor/three.module.js";
import { space } from "./space.js";
import { objects, types, masses } from "./objects.js";
import { createRogue, views, powers } from "./rogue.js";
const $ = (s) => document.querySelector(s),
  id = (k) => $("#" + k),
  canvas = id("world"),
  V = T.Vector3;
if (!canvas.getContext("webgl2")) {
  document.body.innerHTML =
    "<h2>WebGL 2 unavailable</h2>Enable hardware acceleration or open this experience in a WebGL 2 browser.";
  throw Error("No WebGL2");
}
const renderer = new T.WebGLRenderer({ canvas }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(38, 1, 0.02, 400),
  render = space(renderer, scene);
const presets = {
  "Stellar Mass": [10, 0.18, 1.54],
  "Intermediate Mass": [1e4, 0.32, 1.25],
  Supermassive: [1e8, 0.44, 0.92],
  "Sagittarius A*": [4.3e6, 0.38, 1.08],
  "M87*": [6.5e9, 0.76, 0.81],
  "Extreme Rotating": [2e7, 0.998, 1.35],
};
const p = {
  mass: Math.log10(4.3e6),
  spin: 0.38,
  temp: 1.08,
  bright: 1,
  density: 1,
  speed: 1,
  gravity: 1,
  lens: 1,
  count: 12500,
  rate: 1,
  fov: 38,
  bloom: 1,
  exposure: 1,
  stars: 1,
  field: 0,
  quality: 2,
  volume: 0.36,
  kind: 0,
  massObj: 1,
  size: 0.37,
  distance: 8,
  angle: 0,
  velocity: 1,
  rot: 0,
  t: 0,
  absorbed: 0,
  scale: 1,
  mu: 4,
};
let preset = "Sagittarius A*",
  page = "",
  mode = "Orbit",
  intro = 0,
  paused = false,
  hidden = false,
  launch = false,
  age = 0,
  following,
  rec,
  frame = "Window",
  adapt = 1,
  nearClock = 0;
const modes = [
  "Orbit",
  "Rogue Black Hole",
  "Auto orbit",
  "God mode",
  "Fall into black hole",
  "Planet destruction",
  "Time dilation",
  "Light rays",
  "Cinematic",
  "Free exploration",
  "Flyby",
];
const quality = ["Low", "Medium", "High", "Ultra"];
const icons = {
  Parameters:
    "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11 M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z",
  Science: "M12 3a9 9 0 1 0 .01 0M12 11v6m0-10v.5",
  Capture: "M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 0 .01 0",
  Controls:
    "M3 5h18v14H3zM6 9h1m3 0h1m3 0h1m3 0h.1M6 12h1m3 0h1m3 0h1m3 0h.1M9 15h6",
  Experiences: "M12 3a9 9 0 1 0 .01 0M2 16Q-1 23 14 15T20 5M12 11v2",
  Launch: "M12 4v16M4 12h16",
  pause: "M8 5v14M16 5v14",
  play: "M6 4l13 8-13 8z",
  reset: "M4 11a8 8 0 1 1 2 7M4 5v6h6",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  audio: "M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5",
  sound: "M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m2-9q6 6 0 12",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24"><path d="' + icons[k] + '"/></svg>';
for (let b of document.querySelectorAll("[data-page]")) {
  b.innerHTML =
    icon(b.dataset.page) + (b.dataset.page === "Launch" ? "Spawn object" : "");
  b.onclick = () => panel(page === b.dataset.page ? "" : b.dataset.page);
}
for (let k of ["pause", "reset", "full", "audio"]) id(k).innerHTML = icon(k);
function modeLabel() {
  const label =
    mode === "Rogue Black Hole"
      ? "Rogue<span class='longMode'> Black Hole</span>"
      : mode;
  $("[data-page=Experiences]").innerHTML =
    icon("Experiences") + "<span>" + label + " ⌄</span>";
}
modeLabel();
let ac,
  gain,
  rumble,
  recordBus,
  recordStart,
  hum,
  on = false;
function tone(hz, vol, seconds, pan = 0) {
  let o = ac.createOscillator(),
    g = ac.createGain();
  o.frequency.value = hz;
  g.gain.value = vol;
  const stereo = ac.createStereoPanner();
  stereo.pan.value = pan;
  o.connect(g).connect(stereo).connect(gain);
  o.start();
  if (seconds) {
    o.frequency.exponentialRampToValueAtTime(23, ac.currentTime + seconds);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    o.stop(ac.currentTime + seconds);
  }
  return o;
}
id("audio").onclick = () => {
  if (!ac) {
    ac = new AudioContext();
    gain = ac.createGain();
    gain.gain.value = 0;
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    gain.connect(limiter).connect(ac.destination);
    recordBus = ac.createMediaStreamDestination();
    limiter.connect(recordBus);
    const noise = ac.createBufferSource(),
      bed = ac.createGain();
    noise.buffer = ac.createBuffer(2, ac.sampleRate * 5, ac.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = noise.buffer.getChannelData(channel);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
    }
    rumble = ac.createBiquadFilter();
    rumble.type = "lowpass";
    rumble.frequency.value = 95;
    bed.gain.value = 0.48;
    noise.loop = true;
    noise.connect(rumble).connect(bed).connect(gain);
    noise.start();
    hum = tone(36, 0.35);
    tone(55, 0.16, 0, -0.6);
    tone(55.24, 0.13, 0, 0.6);
    tone(110.3, 0.04);
    tone(164.8, 0.025);
  }
  ac.resume();
  on = !on;
  id("audio").setAttribute("aria-pressed", String(on));
  gain.gain.setTargetAtTime(on ? p.volume : 0, ac.currentTime, 0.2);
  id("audio").innerHTML = icon(on ? "sound" : "audio");
};
const legacy = new T.Group();
scene.add(legacy);
function impact(pos, breakup) {
  if (on)
    tone(
      breakup ? 215 : 112,
      0.68,
      breakup ? 0.95 : 1.75,
      T.MathUtils.clamp(pos.clone().project(cam).x, -1, 1),
    );
}
let sim = objects(legacy, cam, p, impact),
  rogue = null;
const rogueMode = "Rogue Black Hole",
  zero = new V(),
  motion = new V(),
  aim = new V(),
  marker = new V();
function setupRogue() {
  rogue?.dispose();
  rogue = createRogue(scene, impact);
  legacy.visible = false;
  document.body.classList.add("rogue");
  id("flight").hidden = false;
  $('[data-page="Launch"]').innerHTML = icon("Parameters") + " Flight";
  if (paused) id("pause").click();
  changeView(4);
  notice("Autopilot engaged · WASDQE takes manual control");
}
function changeView(index) {
  if (rogue.view === 2 && index !== 2) {
    td = 12;
    inertia.z = 0;
  }
  rogue.view = index;
  if (index === 1) {
    target.copy(center);
    td = Math.max(1, d);
  }
  if (index === 0) {
    td = 24;
    tp = 0.29;
    ty = 0.35;
  }
  if (index === 3) {
    td = 56;
    tp = 1.15;
    ty = 0.1;
  }
  if (index === 5) {
    td = 5;
    tp = 0.28;
  }
  if (index === 2 || index === 5) rogue.focus ??= rogue.lock();
}
function toggleGravity() {
  rogue.power = rogue.power === 1 ? rogue.lastPower || 10 : 1;
  notice(
    rogue.power > 1
      ? "Fictional gravity · " + rogue.power + "×"
      : "Standard gravity · 1×",
  );
  if (page === "Flight") panel(page);
}
id("pilot").onclick = () => (rogue.auto = !rogue.auto);
id("view").onclick = () => changeView((rogue.view + 1) % views.length);
id("power").onclick = toggleGravity;
id("lock").onclick = () => {
  const b = rogue.lock();
  notice(b ? "Tracking " + b.name : "No surviving planets");
};
function fly(dt) {
  const held = (k) => Number(!!keys["Key" + k]);
  motion
    .set(held("D") - held("A"), 0, held("S") - held("W"))
    .applyAxisAngle(upAxis, yaw);
  motion.y = held("E") - held("Q");
  motion
    .normalize()
    .multiplyScalar(keys.ShiftLeft || keys.ShiftRight ? 15 : 3.4);
  rogue.step(dt, motion);
  const { hole, focus, view, time } = rogue;
  if (view === 1) {
    const axis = (k) => Number(!!keys[k]);
    motion.set(
      axis("ArrowRight") - axis("ArrowLeft"),
      axis("PageUp") - axis("PageDown"),
      axis("ArrowDown") - axis("ArrowUp"),
    );
    target.addScaledVector(motion.applyQuaternion(cam.quaternion), dt * 10);
  }
  if (view === 0) target.copy(hole.x);
  if (view === 3) target.copy(rogue.system().x);
  if (view === 4) {
    const dest = rogue.stars[rogue.next];
    aim
      .copy(dest && !dest.dead ? dest.x : hole.x)
      .sub(hole.x)
      .clampLength(0, 30);
    target.copy(hole.x).addScaledVector(aim, 0.42);
    td = 19 + aim.length() * 0.85 + 3 * Math.sin(time * 0.38);
    ty = 0.38 * Math.cos(time * 0.21);
    tp = 0.27 + 0.16 * Math.sin(time * 0.27);
  }
  if (view === 2 || view === 5) {
    if (!focus) {
      changeView(0);
      return;
    }
    target.copy(focus.x);
    if (view === 2) {
      // Follow the local horizon in the planet frame. Compute the
      // ellipsoid radius along the chosen surface normal as tides grow.
      aim.subVectors(hole.x, focus.x).normalize();
      marker.copy(upAxis).addScaledVector(aim, -aim.y).normalize();
      if (marker.lengthSq() < 0.01) marker.set(1, 0, 0);
      marker.addScaledVector(aim, -0.065).normalize();
      const stretch = 1 + 1.8 * (focus.tide || 0);
      const axis = motion.copy(upAxis).applyQuaternion(focus.mesh.quaternion);
      const dot = marker.dot(axis);
      // Ellipsoid support point for the requested normal, not a radial
      // intersection. They differ appreciably on a stretched planet.
      const support = Math.sqrt(
        (1 - dot * dot) / stretch + dot * dot * stretch * stretch,
      );
      surfaceEye
        .copy(marker)
        .divideScalar(stretch)
        .addScaledVector(axis, dot * (stretch * stretch - 1 / stretch))
        .multiplyScalar(focus.r / support)
        .add(focus.x)
        .addScaledVector(marker, 0.045 * focus.r);
      target.copy(surfaceEye).addScaledVector(aim, 0.12);
      td = 0.12;
      ty = Math.atan2(-aim.x, -aim.z);
      tp = Math.asin(-aim.y);
    }
  }
}
const upAxis = new V(0, 1, 0),
  surfaceEye = new V();
let surfaceMix = 0;
let yaw = 0,
  pitch = 0.105,
  d = 22,
  ty = 0,
  tp = pitch,
  td = d,
  target = new V(),
  center = new V(),
  keys = {},
  timer;
function notice(s) {
  id("toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (id("toast").textContent = ""), 2600);
}
function hide() {
  hidden = !hidden;
  id("hud").hidden = hidden;
  id("back").hidden = !hidden || mode === "Cinematic";
  if (!hidden && mode === "Cinematic") choose("Orbit");
}
// Exact critically damped response for a fixed target during each frame.
// Retain velocity across drags and mode changes to avoid sudden starts.
const inertia = new V();
function glide(value, goal, axis, frequency, dt) {
  const gap = value - goal;
  const impulse = (inertia[axis] + frequency * gap) * dt;
  const decay = Math.exp(-frequency * dt);
  inertia[axis] = (inertia[axis] - frequency * impulse) * decay;
  return goal + (gap + impulse) * decay;
}
function reset() {
  ty = 0;
  tp = 0.105;
  td = 22;
  target.setScalar(0);
  following = null;
  choose("Orbit");
}
function choose(m) {
  panel("");
  age = 0;
  following = null;
  if (rogue && m !== rogueMode) {
    rogue.dispose();
    rogue = null;
    legacy.visible = true;
    document.body.classList.remove("rogue");
    id("flight").hidden = id("reticle").hidden = true;
    $('[data-page="Launch"]').innerHTML = icon("Launch") + "Spawn object";
    target.setScalar(0);
    td = 22;
    ty = 0;
    tp = 0.105;
  }
  if (mode === "Free exploration" && m !== mode && td === 0.05) {
    td = 22;
    target
      .copy(cam.position)
      .addScaledVector(cam.getWorldDirection(new V()), td);
  }
  mode = m;
  modeLabel();
  if (m === rogueMode) setupRogue();
  if (m === "God mode") panel("Parameters");
  if (m === "Cinematic") {
    target.setScalar(0);
    if (!hidden) hide();
    id("back").hidden = true;
  }
  if (m === "Free exploration") {
    td = d = 0.05;
    inertia.z = 0;
    center
      .copy(cam.position)
      .addScaledVector(cam.getWorldDirection(new V()), d);
    target.copy(center);
  }
  if (m === "Time dilation") nearClock = 0;
  if (
    [
      "Planet destruction",
      "Light rays",
      "Fall into black hole",
      "Flyby",
    ].includes(m)
  ) {
    target.setScalar(0);
    ty = 0;
    tp = 0.2;
    td = 22;
    if (paused) id("pause").click();
    if (m === "Planet destruction") {
      let b = sim.spawn(
        0,
        new V(-8, 2, 1).multiplyScalar(p.scale),
        new V(0.91, -0.16, 0.12),
      );
      b.mass = 1;
      b.r = 0.56 * p.scale;
      td = 18;
    }
    if (m === "Light rays") {
      tp = 1.35;
      for (let i = -5; i <= 5; i++)
        sim.spawn(
          6,
          new V(-10, 0.2, i * 1.05).multiplyScalar(p.scale),
          new V(1, 0, 0),
        );
    }
  }
}
id("pause").onclick = () => {
  paused = !paused;
  id("pause").innerHTML = icon(paused ? "play" : "pause");
};
id("reset").onclick = reset;
id("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
id("hide").onclick = id("back").onclick = hide;
id("skip").onclick = () => {
  intro = 10;
  d = td;
  reveal();
};
id("quality").onclick = () => {
  p.quality = (p.quality + 1) % 4;
  adapt = 1;
  resize();
  if (page === "Parameters") panel(page);
};
const fmt = (n) =>
  Number(n.toPrecision(4)).toLocaleString("en-US", {
    maximumFractionDigits: 4,
  });
function stats() {
  let mass = rogue?.hole.mass ?? 10 ** p.mass,
    rs = (2 * 6.6743e-11 * mass * 1.98847e30) / 299792458 ** 2 / 1000,
    r =
      cam.position.distanceTo(rogue?.hole.x ?? zero) /
      (rogue?.hole.r ?? p.scale);
  let km = (x) => fmt(x) + " km";
  let a = {
    Mass: mass.toExponential(2).replace("e+", " × 10^") + " M☉",
    "Schwarzschild radius": km(rs),
    "Observer distance": r.toFixed(2) + " Rₛ",
    "Time dilation": Math.sqrt(Math.max(0, 1 - 1 / r)).toFixed(4) + " ×",
  };
  return {
    ...a,
    "Horizon diameter": km(2 * rs),
    "Photon sphere": km(1.5 * rs),
    ISCO: km(3 * rs),
    "Circular speed (Newtonian)": fmt(299792 / Math.sqrt(2 * r)) + " km/s",
    "Escape speed": fmt(299792 / Math.sqrt(r)) + " km/s",
    "Disk temperature": fmt(p.temp * 10000) + " K",
    Absorbed: rogue ? rogue.suns + rogue.planets : p.absorbed,
    Elapsed: p.t.toFixed(1) + " s",
  };
}
const rows = (a, n = 20) =>
  Object.entries(a)
    .slice(0, n)
    .map(([k, v]) => "<div>" + k + "<span>" + v + "</span></div>")
    .join("");
function panel(which) {
  if (rogue && which === "Launch") which = page === "Flight" ? "" : "Flight";
  const changing = page && which && page !== which;
  page = which;
  let box = id("contents");
  box.innerHTML = "";
  $("article").hidden = !page;
  launch = false;
  for (let b of document.querySelectorAll("[data-page]"))
    b.classList.toggle("on", b.dataset.page === page);
  if (!page) return;
  if (changing && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    box.animate(
      [
        { opacity: 0, translate: "0 6px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 210, easing: "ease-out" },
    );
  $("h3").innerHTML = page + "<button>✕</button>";
  $("h3 button").onclick = () => panel("");
  $("article").scrollTop = 0;
  function el(tag, s) {
    let e = document.createElement(tag);
    e.innerHTML = s;
    box.append(e);
    return e;
  }
  function button(s, fn) {
    let b = el("button", s);
    b.onclick = fn;
    return b;
  }
  function select(arr, val, fn) {
    let e = el("select", arr.map((x) => "<option>" + x + "</option>").join(""));
    e.value = val;
    e.onchange = () => {
      fn(e.value, e.selectedIndex);
      if (rogue) e.blur();
    };
  }
  function range(k, title, min, max, step = 0.01, format = (x) => x) {
    let l = el("label", title + "<output></output>"),
      e = el("input", "");
    Object.assign(e, { type: "range", min, max, step, value: p[k] });
    e.setAttribute("aria-label", title);
    let show = () => (l.lastChild.textContent = format(+e.value));
    show();
    e.oninput = () => {
      p[k] = +e.value;
      show();
      if (k === "mass") preset = "Custom";
      if (on && k === "volume")
        gain.gain.setTargetAtTime(p.volume, ac.currentTime, 0.1);
    };
  }
  function powerSelector() {
    const choices = powers.map((n) =>
      n === 1 ? "1× · Standard" : "Fictional · " + n + "×",
    );
    select(choices, choices[powers.indexOf(rogue.power)], (_, i) => {
      rogue.power = powers[i];
      if (i) rogue.lastPower = rogue.power;
    });
  }
  if (page === "Flight") {
    el("h4", "ROGUE BLACK HOLE");
    select(views, views[rogue.view], (_, i) => changeView(i));
    powerSelector();
    button("Toggle autopilot", () => id("pilot").click());
    button("Target nearest planet", () => id("lock").click());
    button("Restart demonstration", () => choose(rogueMode));
    button("Return to orbit", reset);
    el(
      "p",
      "WASD thrust · Q/E descend and ascend · Shift boosts · Space pauses · T targets · V changes view · G toggles extreme gravity. Fly the free camera with arrows and Page Up/Down or right drag to pan. Release thrust to coast.",
    );
    el(
      "p",
      "Four systems · 24 planets. Mass is in solar masses. Length (u) and time are scaled for play. The 1× model uses softened Newtonian gravity. Higher multipliers are fictional.",
    );
    el("div", "").id = "flightStats";
  }
  if (page === "Parameters") {
    if (rogue) powerSelector();
    else {
      select(Object.keys(presets), preset, (k) => {
        preset = k;
        let [m, s, t] = presets[k];
        p.mass = Math.log10(m);
        p.spin = s;
        p.temp = t;
        panel(page);
      });
      el("h4", "PHYSICAL INPUTS");
      range(
        "mass",
        "Mass",
        0.48,
        11,
        0.001,
        (x) => (10 ** x).toExponential(2) + " M☉",
      );
    }
    range("spin", "Spin", 0, 0.998, 0.001);
    range(
      "temp",
      "Disk temperature",
      0.3,
      2,
      0.01,
      (x) => Math.round(x * 10000) + " K",
    );
    el("h4", "SIMULATION");
    if (!rogue) range("gravity", "Gravity", 0, 4);
    range("rate", "Time scale", 0.05, 5, 0.05);
    el("h4", "ARTISTIC CONTROLS");
    for (let [k, s, max] of [
      ["bright", "Disk brightness", 3],
      ["density", "Disk density", 4],
      ["speed", "Rotation speed", 4],
      ["lens", "Lensing", 1.6],
      ["stars", "Star density", 3],
      ["bloom", "Bloom", 3],
      ["exposure", "Exposure", 3],
    ])
      range(k, s, 0, max);
    range("count", rogue ? "Debris budget" : "Particles", 0, 30000, 100);
    range("fov", "Field of view", 20, 95, 1);
    button("Magnetic field · " + (p.field ? "On" : "Off"), () => {
      p.field = 1 - p.field;
      panel(page);
    });
    el("h4", "OUTPUT");
    select(quality, quality[p.quality], (_, i) => {
      p.quality = i;
      adapt = 1;
      resize();
    });
    range("volume", "Sound volume", 0, 1);
  }
  if (page === "Experiences") modes.forEach((m) => button(m, () => choose(m)));
  if (page === "Launch") {
    select(types, types[p.kind], (_, i) => {
      p.kind = i;
      p.massObj = masses[i];
      p.size = [0.37, 0.69, 0.87, 0.14, 0.18, 0.26, 0.04, 0.22][i];
      panel(page);
    });
    if (p.kind !== 6) {
      range(
        "massObj",
        "Mass · Earth units",
        0,
        Math.max(10, masses[p.kind] * 3),
        0.001,
      );
      range("size", "Radius · scene units", 0.04, 1.3);
      range("velocity", "Velocity · circular ×", 0, 3);
    }
    range("angle", "Direction · degrees", -180, 180, 1);
    range("distance", "Distance · Rₛ", 3, 18, 0.1);
    el(
      "p",
      "0° is tangential. Aim at 90° to fall inward. Escape begins at 1.414 × circular speed.",
    );
    button("＋ Launch object", () => {
      sim.spawn();
      panel("");
    }).className = "gold";
    button("Drag to launch", () => {
      panel("");
      launch = true;
      notice("Drag across space to set position and velocity");
    });
    button("Clear objects", sim.clear);
  }
  if (page === "Science") {
    el("div", "").id = "science";
    el(
      "details",
      "<summary>Model and limitations</summary><p>Rₛ = 2GM/c². Radii and stationary clock rates use Schwarzschild geometry. Spin alters plasma rotation and the inner edge only. Rays use a precomputed null orbit equation with approximate finite camera offset. The disk is a thin emitting sheet with turbulent opacity, approximate Doppler shift and artistic color temperature. Near-horizon views are cinematic.</p><p>Mass is compressed logarithmically for display. Test bodies use scaled Newtonian gravity and velocity Verlet. Mass influences illustrative tidal breakup only. Light tracers use transverse deflection. Foreground meshes are unlensed. Clocks compare stationary observers at 3 Rₛ and your position. Audio is synthesized.</p>",
    );
  }
  if (rogue && page === "Controls")
    el(
      "p",
      "WASD + Q/E thrust the hole · Shift boosts · T targets · V changes view · G toggles fictional gravity. Use Flight for settings. Right drag pans the free camera. Space pauses · R exits · F toggles fullscreen · H hides the interface.",
    );
  else if (page === "Controls")
    el(
      "p",
      "Drag to orbit or look around<br>Right drag to pan · Scroll or pinch to zoom<br>Double-click a body to track it<br><br>W A S D &nbsp; Move<br>Q E &nbsp; Down / up<br>Shift &nbsp; Boost<br>Space &nbsp; Pause<br>R &nbsp; Reset camera<br>F &nbsp; Fullscreen<br>H &nbsp; Toggle interface<br>C &nbsp; Cinematic<br>Esc &nbsp; Exit mode<br><br>Sound volume and quality are under Parameters.",
    );
  if (page === "Capture") {
    select(["Window", "Landscape 16:9", "Portrait 9:16"], frame, (v) => {
      if (!rec) {
        frame = v;
        resize();
      } else panel(page);
    });
    el(
      "p",
      "UI-free capture. Enable sound before recording to include the synthesized soundtrack.",
    );
    button("Save PNG · 3840 px", shot);
    button(rec ? "Stop & download" : "Record video", record);
  }
}
function save(url, file) {
  let a = document.createElement("a");
  a.href = url;
  a.download = "Singularity." + file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function shot() {
  if (rec) return notice("Finish the recording before exporting a still.");
  let a = cam.aspect;
  renderer.setSize(
    Math.round(3840 * Math.min(a, 1)),
    Math.round(3840 / Math.max(a, 1)),
    false,
  );
  draw();
  canvas.toBlob((b) =>
    b ? save(URL.createObjectURL(b), "png") : notice("PNG export failed"),
  );
  resize();
}
id("recording").onclick = record;
let stopRequested = false,
  encoded = 0;
function record() {
  if (rec) {
    if (rec.state === "inactive" || stopRequested) return;
    stopRequested = true;
    id("recording").textContent = "Finishing…";
    if (encoded > 1024) rec.stop();
    else {
      const pending = rec;
      setTimeout(() => {
        if (rec === pending && pending.state === "recording") pending.stop();
      }, 8000);
    }
    return;
  }
  if (!window.MediaRecorder || !canvas.captureStream)
    return notice("Recording unavailable in this browser");
  let chunks = [],
    stream = canvas.captureStream(30);
  if (on) stream.addTrack(recordBus.stream.getAudioTracks()[0].clone());
  stopRequested = false;
  encoded = 0;
  try {
    rec = new MediaRecorder(stream, { videoBitsPerSecond: 12000000 });
    rec.start(350);
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    rec = null;
    return notice("This browser could not start recording.");
  }
  rec.ondataavailable = (e) => {
    chunks.push(e.data);
    encoded += e.data.size;
    if (stopRequested && encoded > 1024 && rec.state === "recording")
      rec.stop();
  };
  rec.onstop = () => {
    if (encoded > 1024)
      save(
        URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })),
        rec.mimeType.includes("mp4") ? "mp4" : "webm",
      );
    else notice("No frames encoded. Try a lower graphics quality.");
    stream.getTracks().forEach((t) => t.stop());
    rec = null;
    id("recording").hidden = true;
    resize();
    if (page === "Capture") panel(page);
  };
  recordStart = performance.now();
  id("recording").textContent = "● REC  00:00";
  id("recording").hidden = false;
  panel(page);
}

let pointers = new Map(),
  start,
  tapEligible = false,
  prevTap = 0;
function pan(dx, dy) {
  if (rogue && rogue.view !== 1) changeView(1);
  following = null;
  const distance = mode === "Free exploration" ? 12 : d;
  const units =
    (2 * distance * Math.tan((cam.fov * Math.PI) / 360)) / canvas.clientHeight;
  target.add(
    new V(-dx, dy, 0).applyQuaternion(cam.quaternion).multiplyScalar(units),
  );
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (hidden && mode === "Cinematic" && e.pointerType === "touch") {
    hide();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  tapEligible = pointers.size === 1;
  start = e;
};
canvas.onpointermove = (e) => {
  let old = pointers.get(e.pointerId);
  if (!old) return;
  if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 7)
    tapEligible = false;
  pointers.set(e.pointerId, e);
  if (launch) {
    const dx = e.clientX - start.clientX,
      dy = e.clientY - start.clientY;
    id("aim").hidden = false;
    Object.assign(id("aim").style, {
      left: start.clientX + "px",
      top: start.clientY + "px",
      width: Math.hypot(dx, dy) + "px",
      transform: "rotate(" + Math.atan2(dy, dx) + "rad)",
    });
    return;
  }
  let dx = e.clientX - old.clientX,
    dy = e.clientY - old.clientY;
  if (pointers.size === 2) {
    let other = [...pointers.values()].find((q) => q !== e),
      dist = (q) =>
        Math.hypot(other.clientX - q.clientX, other.clientY - q.clientY);
    pan(dx * 0.5, dy * 0.5);
    const ratio = Math.max(1, dist(old)) / Math.max(1, dist(e));
    if (mode === "Free exploration")
      target.addScaledVector(
        cam.getWorldDirection(new V()),
        -10 * Math.log(ratio),
      );
    else td *= ratio;
  } else if (e.buttons === 2) {
    pan(dx, dy);
  } else {
    if (rogue && (rogue.view === 4 || rogue.view === 2)) changeView(0);
    ty -= dx * 0.005;
    tp = T.MathUtils.clamp(tp + dy * 0.005, -1.55, 1.55);
  }
};
let picker = new T.Raycaster();
function pick(e) {
  let r = canvas.getBoundingClientRect();
  picker.setFromCamera(
    {
      x: (2 * (e.clientX - r.left)) / r.width - 1,
      y: 1 - (2 * (e.clientY - r.top)) / r.height,
    },
    cam,
  );
  return picker.ray.at(cam.position.length(), new V());
}
canvas.onpointerup = (e) => {
  id("aim").hidden = true;
  pointers.delete(e.pointerId);
  if (launch) {
    let x = pick(start),
      v = pick(e).sub(x).multiplyScalar(0.28);
    if (v.length() > 0.01) sim.spawn(p.kind, x, v);
    launch = false;
  } else if (
    tapEligible &&
    e.pointerType === "touch" &&
    performance.now() - prevTap < 320
  )
    canvas.ondblclick(e);
  prevTap = tapEligible ? performance.now() : 0;
};
canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  id("aim").hidden = true;
};
canvas.ondblclick = (e) => {
  if (rogue) {
    pick(e);
    const hit = picker.intersectObjects(
      rogue.bodies.filter((b) => b.mesh?.visible).map((b) => b.mesh),
    )[0];
    if (hit) {
      rogue.focus = rogue.bodies.find((b) => b.mesh === hit.object);
      changeView(5);
    } else changeView(0);
    return;
  }
  if (mode === "Free exploration") choose("Orbit");
  pick(e);
  following = picker.intersectObjects(sim.bodies.map((b) => b.mesh))[0]?.object;
  if (!following) target.setScalar(0);
  td = following ? 4 : 14;
};
canvas.onwheel = (e) => {
  if (rogue && rogue.view === 4) {
    rogue.view = 0;
    td = d;
  }
  if (mode === "Free exploration")
    target.addScaledVector(cam.getWorldDirection(new V()), -e.deltaY * 0.015);
  else td = T.MathUtils.clamp(td * Math.exp(e.deltaY * 0.001), 1, 150);
};
window.onkeydown = (e) => {
  if (e.repeat || (e.target.tagName === "SELECT" && e.code !== "Escape"))
    return;
  keys[e.code] = true;
  if (rogue) {
    if (e.code === "KeyT") id("lock").click();
    if (e.code === "KeyG") toggleGravity();
    if (e.code === "KeyV") id("view").click();
  }
  if (e.code === "Space") {
    e.preventDefault();
    id("pause").click();
  }
  if (e.code === "KeyF") id("full").click();
  if (e.code === "KeyR") reset();
  if (e.code === "KeyH") hide();
  if (e.code === "KeyC") mode === "Cinematic" ? hide() : choose("Cinematic");
  if (e.code === "Escape") {
    id("aim").hidden = true;
    if (hidden) hide();
    panel("");
    launch = false;
    if (rogue) reset();
    else choose("Orbit");
  }
};
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => (keys = {});
function resize() {
  let a =
      frame === "Window"
        ? innerWidth / innerHeight
        : frame.startsWith("Portrait")
          ? 9 / 16
          : 16 / 9,
    w = Math.min(innerWidth, innerHeight * a),
    h = w / a;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  if (rec) {
    const lockedWidth = Math.min(innerWidth, innerHeight * cam.aspect);
    canvas.style.width = lockedWidth + "px";
    canvas.style.height = lockedWidth / cam.aspect + "px";
    return;
  }
  cam.aspect = a;
  let ratio =
    [0.65, 0.85, 1, Math.min(2, Math.max(1.25, devicePixelRatio))][p.quality] *
    adapt;
  ratio = Math.min(
    ratio,
    Math.sqrt(8300000 / (w * h)),
    renderer.capabilities.maxTextureSize / Math.max(w, h),
  );
  renderer.setSize(
    Math.max(1, Math.round(w * ratio)),
    Math.max(1, Math.round(h * ratio)),
    false,
  );
}
window.onresize = resize;
resize();
function reveal() {
  canvas.style.opacity = Math.min(1, intro);
  p.showSky = T.MathUtils.smoothstep(intro, 0, 2);
  p.showDisk = T.MathUtils.smoothstep(intro, 1, 4);
  id("intro").style.opacity =
    T.MathUtils.smoothstep(intro, 3, 5) *
    (1 - T.MathUtils.smoothstep(intro, 6, 8));
  id("hud").style.opacity = T.MathUtils.smoothstep(intro, 7, 9);
  id("hud").style.pointerEvents = intro < 7 ? "none" : "";
  id("skip").hidden = intro >= 9;
}
const basis = new T.Matrix3(),
  eye = new V();
function draw() {
  p.basis = basis.setFromMatrix4(cam.matrixWorld);
  const scale = rogue?.hole.r ?? p.scale;
  p.eye = eye
    .copy(cam.position)
    .sub(rogue?.hole.x ?? zero)
    .divideScalar(scale);
  p.aspect = cam.aspect;
  render(cam, {
    ...p,
    sceneScale: scale,
    bright: rogue ? p.bright * (0.56 + rogue.flash) : p.bright,
    fov: Math.tan((cam.fov * Math.PI) / 360),
  });
}
function telemetry() {
  if (rec && !stopRequested)
    id("recording").textContent =
      "● REC  " +
      new Date(performance.now() - recordStart).toISOString().slice(14, 19);
  id("name").textContent = preset;
  let a = stats();
  id("readings").innerHTML = rows(a, 4);
  if (rogue) {
    const { hole, auto, power, view, focus } = rogue,
      nearest = rogue.nearest();
    const vector = (v) =>
      v
        .toArray()
        .map((n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1)))
        .join(" ");
    const metrics = {
      Mass: hole.mass.toFixed(6) + " M☉",
      Speed: hole.v.length().toFixed(2) + " u/s",
      "Heading XYZ": vector(aim.copy(hole.v).normalize()),
      Distance: rogue.distance.toFixed(2) + " u",
      "Planets / stars": rogue.planets + " / " + rogue.suns + " consumed",
      "Systems disrupted": rogue.disrupted.size + " / 4",
      Absorbed: (hole.mass - 10).toFixed(7) + " M☉",
      "Nearest planet": nearest
        ? nearest.x.distanceTo(hole.x).toFixed(2) + " u"
        : "None",
      Gravity: power === 1 ? "1× standard" : power + "× fictional",
      "Position XYZ": vector(hole.x),
    };
    id("name").textContent = "Rogue Black Hole";
    id("readings").innerHTML = rows(metrics);
    if (id("flightStats")) id("flightStats").innerHTML = rows(metrics);
    id("pilot").textContent = auto ? "● Autopilot" : "Manual";
    id("view").textContent = "V · " + views[view];
    id("power").textContent =
      "G · " + power + "×" + (power > 1 ? " fictional" : "");
    id("power").classList.toggle("on", power > 1);
    const mark = id("reticle");
    mark.hidden = true;
    if (focus && view !== 2) {
      marker.copy(focus.x).project(cam);
      if (
        Math.abs(marker.x) < 0.95 &&
        Math.abs(marker.y) < 0.9 &&
        Math.abs(marker.z) < 1
      ) {
        const rect = canvas.getBoundingClientRect();
        mark.hidden = false;
        mark.style.left = rect.left + (1 + marker.x) * rect.width * 0.5 + "px";
        mark.style.top = rect.top + (1 - marker.y) * rect.height * 0.5 + "px";
        mark.firstChild.textContent =
          focus.name + " · " + focus.x.distanceTo(hole.x).toFixed(1) + " u";
      }
    }
  }
  if (id("science")) id("science").innerHTML = rows(a);
  id("time").textContent =
    "T+ " + new Date(p.t * 1000).toISOString().slice(11, 19);
  id("quality").textContent = quality[p.quality].toUpperCase() + " ⌄";
  id("clock").textContent =
    mode === "Time dilation"
      ? "AT 3 Rₛ   " +
        (age * Math.sqrt(2 / 3)).toFixed(3) +
        " s     /     OBSERVER   " +
        nearClock.toFixed(3) +
        " s"
      : "";
  id("axes").innerHTML = ["X", "Y", "Z"]
    .map((l, i) => {
      let v = new V()
        .setComponent(i, 1)
        .applyQuaternion(cam.quaternion.clone().invert());
      return (
        '<g stroke="' +
        ["#f1af71", "#c7ccd5", "#84b6df"][i] +
        '"><path d="M0 0L' +
        v.x * 32 +
        " " +
        -v.y * 32 +
        '"/><text stroke-width=".5" text-anchor="middle" fill="white" x="' +
        v.x * 43 +
        '" y="' +
        (4 - v.y * 43) +
        '">' +
        l +
        "</text></g>"
      );
    })
    .join("");
}
let last = performance.now(),
  stamp = last,
  frames = 0,
  ui = 0;
function tick(now) {
  let real = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (intro < 10) {
    intro += real;
    reveal();
  }
  p.scale = 0.55 + p.mass * 0.068;
  p.mu = 4 * p.scale ** 3 * p.gravity;
  let dt = paused
    ? 0
    : real *
      p.rate *
      (mode === "Fall into black hole"
        ? Math.max(0.36, Math.sqrt(Math.max(0, 1 - p.scale / d)))
        : 1);
  age += dt;
  p.t += dt;
  p.rot += dt * p.speed * (1 + p.spin);
  if (mode === "Auto orbit") ty += dt * 0.065;
  if (mode === "Cinematic" || mode === "Flyby") {
    const fly = mode === "Flyby";
    td = 20 - (fly ? 11 : 5) * Math.sin(age * (fly ? 0.33 : 0.14));
    ty += dt * (fly ? 0.11 : 0.058) * (20 / td) ** 2;
    tp =
      0.18 +
      0.31 * Math.sin(age * (fly ? 0.24 : 0.115)) +
      0.045 * Math.sin(age * 0.39);
  }
  if (mode === "Fall into black hole") {
    td = p.scale * (1.03 + 21 * Math.exp(-age * 0.38));
    tp = 0.24 + age * 0.035;
    ty += dt * 0.13;
    if (age > 18) reset();
  }
  if (following?.parent) target.copy(following.position);
  let key = (k) => +!!keys["Key" + k];
  if (rogue) {
    fly(dt);
    rogue.draw(p.count);
  } else
    target.add(
      new V(key("D") - key("A"), key("E") - key("Q"), key("S") - key("W"))
        .applyQuaternion(cam.quaternion)
        .multiplyScalar(real * (keys.ShiftLeft ? 16 : 3)),
    );
  td = T.MathUtils.clamp(td, 0.05, 150);
  let ease = 1 - Math.exp(-real * 7);
  const travel = ["Flyby", "Cinematic", "Fall into black hole"].includes(mode);
  const response = travel ? 6 : 14;
  const arc =
    T.MathUtils.euclideanModulo(ty - yaw + Math.PI, 2 * Math.PI) - Math.PI;
  yaw = glide(yaw, yaw + arc, "x", response, real);
  pitch = T.MathUtils.clamp(glide(pitch, tp, "y", response, real), -1.56, 1.56);
  d = Math.max(0.05, glide(d, td, "z", travel ? 5 : 11, real));
  center.lerp(target, ease);
  let radius = d + 35 * (1 - T.MathUtils.smootherstep(intro, 1, 8));
  cam.position
    .setFromSphericalCoords(radius, Math.PI / 2 - pitch, yaw)
    .add(center);
  surfaceMix = rogue?.view === 2 ? Math.min(1, surfaceMix + real * 1.5) : 0;
  if (surfaceMix > 0) {
    const blend = T.MathUtils.smootherstep(surfaceMix, 0, 1);
    cam.position.lerp(surfaceEye, blend);
    center.lerp(target, blend);
  }
  cam.lookAt(center);
  cam.rotateZ(-0.114 + 0.044 * Math.tanh(inertia.x * 1.4));
  cam.fov = Math.max(
    p.fov,
    Math.min(88, p.fov / Math.min(1, cam.aspect)),
    surfaceMix * 70,
  );
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  let dist =
    cam.position.distanceTo(rogue?.hole.x ?? zero) / (rogue?.hole.r ?? p.scale);
  nearClock += dt * Math.sqrt(Math.max(0, 1 - 1 / dist));
  if (rumble && on)
    rumble.frequency.setTargetAtTime(
      86 + 420 / Math.max(1, dist),
      ac.currentTime,
      0.25,
    );
  if (hum)
    hum.frequency.setTargetAtTime(
      33 + 65 / Math.max(1, dist),
      ac.currentTime,
      0.3,
    );
  if (!rogue) sim.update(dt, p.t);
  draw();
  if (now - ui > 120) {
    telemetry();
    ui = now;
  }
  frames++;
  if (now - stamp > 1200) {
    let fps = (frames * 1000) / (now - stamp);
    id("fps").innerHTML = "<i></i>" + Math.round(fps) + " FPS";
    stamp = now;
    frames = 0;
    let next = T.MathUtils.clamp(
      adapt * (fps < 38 ? 0.86 : fps > 56 ? 1.06 : 1),
      0.55,
      1,
    );
    if (next !== adapt && !rec) {
      adapt = next;
      resize();
    }
  }
  requestAnimationFrame(tick);
}
if (new URLSearchParams(location.search).get("mode") === "rogue") {
  id("skip").click();
  choose(rogueMode);
}
requestAnimationFrame(tick);
