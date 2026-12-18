import * as T from "./vendor/three.module.js";
const V = T.Vector3,
  G = 3.2;
export const views = [
  "Follow",
  "Free camera",
  "Planet surface",
  "System overview",
  "Destruction",
  "Planet tracking",
];
export const powers = [1, 5, 10, 50, 100, 1000];
const names = ["Helios", "Nyx", "Aster", "Vesper"];
const planet = (b) =>
  b.kind === "Ocean" || b.kind === "Giant" || b.kind === "Rock";
const active = (b) => b && !b.dead && !b.broken;
const vec = new V();
function body(kind, name, system, mass, r, x, v) {
  return {
    kind,
    name,
    system,
    mass,
    r,
    x,
    v,
    a: new V(),
    dead: false,
    broken: false,
    spin: 0,
  };
}
// Mass in solar masses. Length, time and visible radii use compressed simulation units.
export function encounter(signal = () => {}) {
  let seed = 4473;
  const random = () =>
    (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const hole = body(
    "Hole",
    "Rogue",
    -1,
    10,
    1,
    new V(-36, 0.18, 1.1),
    new V(2.55, 0, 0),
  );
  const bodies = [hole],
    stars = [],
    belt = [],
    disrupted = new Set();
  const state = {
    hole,
    bodies,
    stars,
    belt,
    disrupted,
    time: 0,
    distance: 0,
    planets: 0,
    suns: 0,
    auto: true,
    power: 1,
    view: 4,
    focus: null,
    next: 0,
    flash: 0,
  };
  for (const [j, center] of [
    [0, 0, 0],
    [66, 3, -6],
    [121, -4, 18],
    [168, 5, -32],
  ].entries()) {
    const star = body(
      "Star",
      names[j],
      j,
      1.2 + random() * 0.65,
      1.36,
      new V(...center),
      new V(),
    );
    stars.push(star);
    bodies.push(star);
    function orbit(parent, r, a, speed = 1, tilt = 0.06) {
      const axis = new V(1, 0, 0),
        w = speed * Math.sqrt((G * parent.mass) / r);
      return [
        new V(Math.cos(a) * r, 0, Math.sin(a) * r)
          .applyAxisAngle(axis, tilt)
          .add(parent.x),
        new V(-Math.sin(a) * w, 0, Math.cos(a) * w)
          .applyAxisAngle(axis, tilt)
          .add(parent.v),
      ];
    }
    for (let k = 0; k < 6; k++) {
      const type = k % 3,
        radius = [0.31, 0.48, 0.81][type],
        mass = [0.000001, 0.000004, 0.002][type] * (0.8 + 0.4 * random());
      const a = random() * 6.283;
      const b = body(
        ["Rock", "Ocean", "Giant"][type],
        names[j] + " " + (k + 1),
        j,
        mass,
        radius,
        ...orbit(star, 4.4 + k * 2.64, a, 1, (random() - 0.5) * 0.24),
      );
      b.rate = 0.18 + random() * 0.56;
      bodies.push(b);
      if (type === 2)
        bodies.push(
          body(
            "Moon",
            b.name + "a",
            j,
            0.0000002,
            0.14,
            ...orbit(b, 1.15, random() * 6, 1, 0.28),
          ),
        );
    }
    for (let i = 0; i < 2; i++)
      bodies.push(
        body(
          "Comet",
          star.name + " C" + i,
          j,
          1e-10,
          0.095,
          ...orbit(star, 19 + i, random() * 6, 0.62, 0.76),
        ),
      );
    for (let i = 0; i < 600; i++) {
      const [x, v] = orbit(
        star,
        10.5 + random() * 1.3,
        random() * 6.283,
        1,
        (random() - 0.5) * 0.058,
      );
      belt.push({ x, v, star });
    }
  }
  const offset = new V(),
    prior = new V(),
    steer = new V();
  function nearest(filter) {
    let best = null,
      min = Infinity;
    for (const b of bodies)
      if (active(b) && filter(b)) {
        const q = b.x.distanceToSquared(hole.x);
        if (q < min) {
          best = b;
          min = q;
        }
      }
    return best;
  }
  state.nearest = () => nearest(planet);
  state.lock = () => (state.focus = state.nearest());
  state.system = () =>
    nearest((b) => b.kind === "Star") || state.nearest() || hole;
  // Pairwise, softened gravity with equal and opposite forces. Only pairs
  // involving the black hole receive the fictional extreme multiplier.
  function forces(thrust) {
    for (const b of bodies) b.a.setScalar(0);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.dead) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const c = bodies[j];
        if (c.dead) continue;
        offset.subVectors(c.x, b.x);
        const s = offset.lengthSq() + (i === 0 ? 0.08 : 0.018);
        const f = (G * (i === 0 ? state.power : 1)) / (s * Math.sqrt(s));
        b.a.addScaledVector(offset, c.mass * f);
        c.a.addScaledVector(offset, -b.mass * f);
      }
    }
    hole.a.add(thrust);
  }
  function interactions() {
    for (let i = 1; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.dead) continue;
      const r = b.x.distanceTo(hole.x);
      // Compare tidal acceleration and self-binding using a compressed
      // radius. The visual meshes are deliberately much larger than life.
      const tidal =
        b.r *
        Math.cbrt((2 * hole.mass * state.power) / b.mass) *
        (b.kind === "Star"
          ? 1.12
          : b.kind === "Giant"
            ? 0.22
            : b.kind === "Comet"
              ? 0.005
              : 0.038);
      b.tide = Math.min(4, (tidal / Math.max(0.01, r)) ** 3);
      if (!b.broken && b.tide >= 1) {
        b.broken = true;
        state.flash = 1;
        disrupted.add(b.system);
        signal(b, false);
      }
      if (r <= hole.r) {
        hole.v
          .multiplyScalar(hole.mass)
          .addScaledVector(b.v, b.mass)
          .divideScalar(hole.mass + b.mass);
        hole.mass += b.mass;
        hole.r = hole.mass / 10;
        b.dead = true;
        if (planet(b)) state.planets++;
        if (b.kind === "Star") state.suns++;
        state.flash = 1.8;
        signal(b, true);
      }
    }
  }
  function driftBelt(dt) {
    for (const piece of belt) {
      if (piece.dead) continue;
      for (let index = 0; index < 2; index++) {
        const parent = index === 0 ? hole : piece.star;
        if (parent.dead) continue;
        offset.subVectors(parent.x, piece.x);
        const s = offset.lengthSq() + 0.12;
        if (parent === hole && s < hole.r * hole.r + 0.12) {
          piece.dead = true;
          break;
        }
        piece.v.addScaledVector(
          offset,
          (G * parent.mass * (parent === hole ? state.power : 1) * dt) /
            (s * Math.sqrt(s)),
        );
      }
      piece.x.addScaledVector(piece.v, dt);
    }
  }
  state.step = (dt, input = new V()) => {
    if (dt <= 0) return;
    if (input.lengthSq()) state.auto = false;
    steer.copy(input);
    if (state.auto) {
      const goal = stars[state.next];
      if (
        goal &&
        (goal.dead ||
          goal.x.distanceTo(hole.x) < 2.5 ||
          hole.x.x > goal.x.x + 6)
      )
        state.next++;
      const dest = stars[state.next];
      if (dest) {
        steer
          .subVectors(dest.x, hole.x)
          .setLength(2.8)
          .sub(hole.v)
          .clampLength(0, 1.35);
      } else state.auto = false;
    }
    const steps = Math.ceil(dt * Math.max(60, 10 * Math.sqrt(state.power))),
      h = dt / steps;
    forces(steer);
    for (let i = 0; i < steps; i++) {
      prior.copy(hole.x);
      for (const b of bodies)
        if (!b.dead) b.x.addScaledVector(b.v.addScaledVector(b.a, h * 0.5), h);
      state.distance += prior.distanceTo(hole.x);
      interactions();
      forces(steer);
      for (const b of bodies) if (!b.dead) b.v.addScaledVector(b.a, h * 0.5);
    }
    const slices = Math.ceil(dt * Math.max(24, 2 * Math.sqrt(state.power)));
    for (let i = 0; i < slices; i++) driftBelt(dt / slices);
    state.time += dt;
    state.flash *= Math.exp(-dt * 2.6);
    if (!active(state.focus)) state.lock();
    for (const b of bodies) if (!b.dead) b.spin += dt * (b.rate || 0.24);
  };
  state.lock();
  return state;
}

// The gravity solver owns the positions. GPU particles visualize hot
// debris, not additional gravitating mass.
function globe(b, star, hole) {
  return new T.ShaderMaterial({
    uniforms: {
      sun: { value: star.x },
      hole: { value: hole.x },
      kind: {
        value: ["Star", "Ocean", "Giant", "Rock", "Moon", "Comet"].indexOf(
          b.kind,
        ),
      },
      seed: { value: b.mass * 831 },
      heat: { value: 0 },
    },
    vertexShader: `varying vec3 local,n,w;
 void main(){local=position;n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
 w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 local,n,w;
 uniform vec3 sun,hole;
 uniform float seed,heat;
 uniform int kind;
 float pattern(vec3 x){float f=0.,s=.48;for(int j=0;j<6;j++){
 f+=s*dot(sin(x),cos(x.zxy+1.87));x=x.yzx*2.037+vec3(2.8,4.3,1.4);s*=.54;}return f;}
 void main(){
 vec3 p=normalize(local),N=normalize(n),V=normalize(cameraPosition-w);
 float rim=pow(1.-max(0.,dot(N,V)),3.);
 float f=pattern(p*5.+mod(seed,28.)),cloud=pattern(p*16.+f*.85);
 vec3 c=mix(vec3(.13,.083,.048),vec3(.65,.52,.4),smoothstep(-.75,.85,cloud+.5*f));
 if(kind==1){
 c=mix(vec3(.008,.065,.23),mix(vec3(.05,.24,.12),vec3(.48,.37,.17),smoothstep(.2,1.,f)),smoothstep(.08,.14,f));
 c=mix(c,vec3(.92),max(smoothstep(.79,.96,abs(p.y)),smoothstep(.32,.97,cloud)));
 }else if(kind==2){
 float stripe=sin(p.y*32.+f*.78)+.32*sin(p.y*110.+cloud*1.5);
 c=mix(vec3(.27,.075,.026),vec3(.99,.78,.49),smoothstep(-1.,1.,stripe));
 }
 vec3 l=sun-w,d=hole-w;
 float light=max(0.,dot(N,normalize(l)))*min(3.,130./max(1.,dot(l,l)));
 c*=.048+light+vec3(1.,.48,.19)*max(0.,dot(N,normalize(d)))*min(4.,120./max(1.,dot(d,d)));
 if(kind==1)c+=rim*vec3(.09,.48,1.)*(.27+light);
 if(kind==0)c=vec3(1.,.46,.105)*(4.+1.6*f+cloud)*(1.-.46*rim);
 if(kind==5)c=vec3(.52,.92,1.6);
 if(kind!=0)c*=.92+.24*pattern(p*68.+cloud);
 gl_FragColor=vec4(c+heat*vec3(1.45,.34,.025)*(.81+.44*cloud),1.);}`,
  });
}
function halo() {
  const m = new T.Mesh(
    new T.PlaneGeometry(12, 12),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 q;void main(){q=uv-.5;vec4 a=modelViewMatrix*vec4(0.,0.,0.,1.);a.xy+=position.xy;gl_Position=projectionMatrix*a;}`,
      fragmentShader: `varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(1.,.46,.13,2.5*exp(-r*18.)*(1.-smoothstep(.32,.5,r)));}`,
    }),
  );
  return m;
}
function debris(group, hole) {
  const geo = new T.BufferGeometry(),
    seeds = new Float32Array(10000 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const pool = Array.from({ length: 12 }, () => {
    const m = new T.Points(
      geo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: {
          origin: { value: new V() },
          velocity: { value: new V() },
          center: { value: hole.x },
          age: { value: 0 },
          radius: { value: 1 },
          size: { value: 1 },
        },
        vertexShader: `uniform vec3 origin,velocity,center;uniform float age,radius,size;varying float alpha,temp;
    void main(){
      vec3 s=position;
      float t=clamp(age/(1.9+2.6*s.x),0.,1.);
      float a=s.y*6.283,lat=2.*s.z-1.;
      vec3 kick=vec3(cos(a)*sqrt(1.-lat*lat),lat,sin(a)*sqrt(1.-lat*lat));
      vec3 d=origin-center+velocity*age*.52+kick*size*(.14+.72*s.x+age*1.45);
      float phase=(5.+s.z*3.)*t*t+.46*age*s.y;
      d.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*d.xz;
      float r=mix(length(d),radius*(2.3+1.8*s.y),smoothstep(.06,.77,t))*(1.-smoothstep(.75,1.,t));
      d.y*=exp(-5.*t);
      vec4 pt=modelViewMatrix*vec4(center+normalize(d+vec3(.00001))*r,1.);
      gl_Position=projectionMatrix*pt;gl_PointSize=clamp((27.+s.y*24.)/max(.01,-pt.z),1.,5.);
      alpha=(1.-smoothstep(.64,1.,t))*(.13+.87*s.x)*smoothstep(radius,1.5*radius,r);temp=t+s.z*.35;
    }`,
        fragmentShader: `varying float alpha,temp;void main(){vec2 u=gl_PointCoord-.5;gl_FragColor=vec4(mix(vec3(1.,.16,.024),vec3(2.,1.56,.8),temp),alpha*exp(-10.*dot(u,u)));}`,
      }),
    );
    m.visible = false;
    m.frustumCulled = false;
    group.add(m);
    return m;
  });
  let cursor = 0;
  return {
    burst(b, now) {
      const m = pool[cursor++ % pool.length],
        u = m.material.uniforms;
      m.visible = true;
      m.userData.start = now;
      u.origin.value.copy(b.x);
      u.velocity.value.copy(b.v);
      u.size.value = Math.max(0.32, b.r);
      u.radius.value = hole.r;
    },
    update(now, budget) {
      geo.setDrawRange(0, Math.floor(budget / 3));
      for (const m of pool)
        if (m.visible) {
          const a = now - m.userData.start;
          m.material.uniforms.age.value = a;
          m.visible = a < 4.5;
        }
    },
  };
}
export function createRogue(scene, impact) {
  const group = new T.Group();
  scene.add(group);
  let particles;
  const s = encounter((b, swallowed) => {
    if (!swallowed || b.kind === "Star") particles.burst(b, s.time);
    if (planet(b) || b.kind === "Star") impact(b.x, !swallowed);
  });
  particles = debris(group, s.hole);
  const sphere = new T.SphereGeometry(1, 48, 32),
    up = new V(0, 1, 0);
  for (const b of s.bodies.slice(1)) {
    b.mesh = new T.Mesh(sphere, globe(b, s.stars[b.system], s.hole));
    group.add(b.mesh);
    if (b.kind === "Star") {
      b.glow = halo();
      group.add(b.glow);
    }
    if (b.kind === "Comet") {
      const g = new T.BufferGeometry().setFromPoints([
        new V(),
        new V(0, 2.8, 0),
      ]);
      g.setAttribute(
        "color",
        new T.Float32BufferAttribute([0.32, 0.72, 1, 0, 0, 0], 3),
      );
      b.tail = new T.Line(
        g,
        new T.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      group.add(b.tail);
    }
  }
  const coords = new T.BufferAttribute(
    new Float32Array(3 * s.belt.length),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const rocks = new T.Points(
    new T.BufferGeometry().setAttribute("position", coords),
    new T.PointsMaterial({
      size: 0.086,
      color: 0xb2a294,
      transparent: true,
      opacity: 0.72,
    }),
  );
  rocks.frustumCulled = false;
  group.add(rocks);
  s.draw = (budget = 12500) => {
    let i = 0;
    for (const b of s.belt) if (!b.dead) b.x.toArray(coords.array, 3 * i++);
    rocks.geometry.setDrawRange(0, i);
    coords.needsUpdate = true;
    for (const b of s.bodies) {
      if (!b.mesh) continue;
      const m = b.mesh;
      m.visible = active(b);
      if (b.glow) {
        b.glow.visible = m.visible;
        b.glow.position.copy(b.x);
      }
      if (b.tail) {
        b.tail.visible = m.visible;
        b.tail.position.copy(b.x);
        b.tail.quaternion.setFromUnitVectors(
          up,
          vec.subVectors(b.x, s.stars[b.system].x).normalize(),
        );
      }
      if (!m.visible) continue;
      const tide = b.tide || 0,
        k = 1 + tide * 1.8;
      m.position.copy(b.x);
      m.scale.set(b.r / Math.sqrt(k), b.r * k, b.r / Math.sqrt(k));
      m.quaternion
        .identity()
        .slerp(
          tmpQ.setFromUnitVectors(
            up,
            vec.subVectors(s.hole.x, b.x).normalize(),
          ),
          Math.min(1, tide * 2),
        );
      m.rotateY(b.spin);
      m.material.uniforms.heat.value = tide;
      if (s.stars[b.system].broken) m.material.uniforms.sun.value = deadSun;
    }
    particles.update(s.time, budget);
  };
  const tmpQ = new T.Quaternion(),
    deadSun = new V(0, 10000, 0);
  s.dispose = () => {
    scene.remove(group);
    const resources = new Set();
    group.traverse((o) => {
      if (o.geometry) {
        resources.add(o.geometry);
        resources.add(o.material);
      }
    });
    for (const r of resources) r.dispose();
  };
  return s;
}
