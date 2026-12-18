import * as T from "./vendor/three.module.js";
const V = T.Vector3,
  rand = Math.random;
export const types = [
  "Earth-like planet",
  "Gas giant",
  "Sun-like star",
  "Neutron star",
  "Asteroid",
  "Moon",
  "Light particles",
  "Test spacecraft",
];
export const masses = [1, 318, 332946, 466000, 0.0001, 0.0123, 0, 1e-20];
export function objects(scene, camera, p, impact) {
  const bodies = [],
    flashes = [],
    dust = new T.BufferGeometry(),
    coords = new Float32Array(90000);
  for (let i = 0; i < coords.length; i++) coords[i] = rand();
  dust.setAttribute("position", new T.BufferAttribute(coords, 3));
  let uni = {
    phase: { value: 0 },
    spin: { value: 0 },
    scale: { value: 1 },
    inner: { value: 3 },
    alpha: { value: 1 },
  };
  let dots = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms: uni,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float phase,scale,inner,spin;varying float fade;void main(){
float r=inner+position.x*10.,a=position.y*6.283+phase*2./(pow(r,1.5)+.45*spin);
float height=(position.z-.5)*(.06+.031*r)+.009*r*sin(3.*a+r);
vec3 v=vec3(r*cos(a),height,r*sin(a));
vec4 pt=modelViewMatrix*vec4(v*scale,1.);
gl_Position=projectionMatrix*pt;gl_PointSize=clamp(29./max(1.,-pt.z),1.,4.);
float mu=dot(normalize(cameraPosition-v*scale),vec3(-sin(a),0.,cos(a)));
float g=sqrt(1.-1.5/r)/(1.-mu*inversesqrt(2.*(r-1.)));
fade=smoothstep(.15,3.,dot(normalize(cameraPosition),v))*pow(1.-position.x,1.3)*pow(g,4.);}`,
      fragmentShader: `uniform float alpha;varying float fade;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(1.,.46,.13,alpha*fade*.31*exp(-13.*dot(q,q)));}`,
    }),
  );
  dots.frustumCulled = false;
  scene.add(dots);
  let sun = new T.PointLight(0xffddad, 380);
  scene.add(sun, new T.AmbientLight(0xaecfff, 0.28));
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(),
    new T.MeshStandardMaterial({ color: 0x887669, flatShading: true }),
    550,
  );
  let tmp = new T.Object3D();
  for (let i = 0; i < 550; i++) {
    tmp.position.randomDirection().multiplyScalar(35 + 80 * rand());
    tmp.scale.setScalar(0.04 + rand() ** 5 * 0.46);
    tmp.scale.y *= 0.67;
    tmp.rotation.set(rand() * 6, rand() * 6, 0);
    tmp.updateMatrix();
    rocks.setMatrixAt(i, tmp.matrix);
  }
  scene.add(rocks);
  const sphere = new T.SphereGeometry(1, 48, 32);
  let systems = [];
  for (let j = 0; j < 5; j++) {
    let group = new T.Group();
    group.position.set(
      Math.cos(j * 1.23) * 65,
      Math.sin(j * 4) * 25,
      Math.sin(j * 1.23) * 65,
    );
    scene.add(group);
    systems.push(group);
    for (let i = 0; i < 5; i++) {
      let m = new T.Mesh(
        sphere,
        new T.MeshBasicMaterial({ color: i ? 0x8e7974 : 0xffefcd }),
      );
      m.scale.setScalar(i ? 0.095 : 0.18);
      m.position.x = i * 3;
      group.add(m);
    }
  }
  // Sparse foreground dust provides parallax on lateral camera moves.
  const motes = new Float32Array(7200);
  for (let i = 0; i < motes.length; i += 3)
    tmp.position
      .randomDirection()
      .multiplyScalar(18 + rand() * 63)
      .toArray(motes, i);
  const dustCloud = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(motes, 3),
    ),
    new T.PointsMaterial({
      color: 0xbad4ff,
      size: 0.027,
      transparent: true,
      opacity: 0.052,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(dustCloud);
  const trail = new T.BufferGeometry().setFromPoints([
    new V(),
    new V(0.22, 0.071, 0),
    new V(3, 0.965, 0),
  ]);
  trail.setAttribute(
    "color",
    new T.Float32BufferAttribute([2, 2.6, 3, 0.36, 0.64, 1, 0, 0, 0], 3),
  );
  let meteor = new T.Line(
    trail,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(meteor);
  const colors = [
    0x337ee4, 0xe8b780, 0xffca70, 0xcefaff, 0x947c67, 0xb9b6ac, 0xffffdd,
    0xa9bed8,
  ];
  function spawn(i = p.kind, start, velocity) {
    let color = colors[i],
      geo =
        i === 4
          ? new T.IcosahedronGeometry(1, 0)
          : i === 7
            ? new T.ConeGeometry(0.6, 2, 4)
            : sphere;
    let mat = new T.MeshStandardMaterial({
      color,
      emissive: [2, 3, 6].includes(i) ? color : 0,
      emissiveIntensity: 4,
    });
    if (i < 2) {
      mat.customProgramCacheKey = () => "planet-" + i;
      mat.onBeforeCompile = (s) => {
        s.vertexShader =
          "varying vec3 globe;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nglobe=position;",
          );
        s.fragmentShader =
          `varying vec3 globe;
float terrain(vec3 p) {
  float sum=0.,amp=.54;
  for(int octave=0;octave<5;octave++){
    sum+=amp*dot(sin(p),cos(p.zxy+1.23));
    p=2.09*p.yzx+vec3(2.8,7.3,1.4);
    amp*=.49;
  }
  return sum;
}
` + s.fragmentShader;
        s.fragmentShader = s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
vec3 n=normalize(globe);
float f=terrain(n*5.);
${
  i
    ? `float bands=sin(n.y*33.+f*1.32)+.36*sin(n.y*92.+f*2.);
diffuseColor.rgb=mix(vec3(.24,.066,.022),vec3(.95,.72,.47),smoothstep(-1.,1.,bands));`
    : `float clouds=terrain(n*11.+f);
vec3 land=mix(vec3(.025,.125,.04),vec3(.44,.31,.14),smoothstep(.15,.9,f));
diffuseColor.rgb=mix(vec3(.008,.048,.19),land,smoothstep(.055,.13,f));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9),max(smoothstep(.84,.97,abs(n.y)),smoothstep(.35,.94,clouds))); `
}
`,
        );
      };
    }
    let mesh = new T.Mesh(geo, mat),
      a = (p.angle * Math.PI) / 180,
      R = p.distance * p.scale;
    mesh.position.copy(start || new V(-1, 0.17, 0).setLength(R));
    let v =
      velocity ||
      new V(Math.sin(a), 0, Math.cos(a))
        .applyAxisAngle(new V(0, 0, 1), -Math.atan(0.17))
        .multiplyScalar(p.velocity * Math.sqrt(p.mu / R));
    if (i === 6) {
      if (!v.lengthSq()) v.set(Math.sin(a), 0, Math.cos(a));
      v.setLength(2.8);
    }
    let line = new T.Line(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(240 * 3), 3),
      ),
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.6 }),
    );
    line.frustumCulled = false;
    scene.add(mesh, line);
    let body = {
      mesh,
      line,
      v,
      i,
      r: (i === 6 ? 0.044 : p.size) * p.scale,
      mass: p.massObj,
      broken: false,
    };
    bodies.push(body);
    mesh.scale.setScalar(body.r);
    if (bodies.length > 80) remove(bodies[0]);
    return body;
  }
  function remove(b) {
    scene.remove(b.mesh, b.line);
    if (b.mesh.geometry !== sphere) b.mesh.geometry.dispose();
    b.line.geometry.dispose();
    b.line.material.dispose();
    b.mesh.material.dispose();
    bodies.splice(bodies.indexOf(b), 1);
  }
  function burst(pos, color, body) {
    let g = new T.BufferGeometry(),
      a = new Float32Array(1800);
    for (let i = 0; i < a.length; i += 3)
      tmp.position.randomDirection().multiplyScalar(rand()).toArray(a, i);
    g.setAttribute("position", new T.BufferAttribute(a, 3));
    let m = new T.Points(
      g,
      new T.PointsMaterial({
        color,
        size: 0.055,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    );
    if (body) {
      // Fragments inherit the parent's momentum plus differential tidal
      // velocity along the local radial direction.
      const speeds = new Float32Array(a.length),
        radial = pos.clone().normalize();
      for (let i = 0; i < a.length; i += 3) {
        x.fromArray(a, i);
        const offset = x.dot(radial);
        v.copy(body.v)
          .addScaledVector(x, 0.19)
          .addScaledVector(radial, offset * 0.82)
          .toArray(speeds, i);
        x.multiplyScalar(body.r)
          .addScaledVector(radial, offset * body.r)
          .add(pos)
          .toArray(a, i);
      }
      m.userData.speeds = speeds;
      m.frustumCulled = false;
      m.material.size = 0.038;
    } else m.position.copy(pos);
    m.material.depthWrite = false;
    scene.add(m);
    flashes.push(m);
    impact(pos, !!body);
  }
  function retire(j) {
    const m = flashes[j];
    scene.remove(m);
    m.material.dispose();
    m.geometry.dispose();
    flashes.splice(j, 1);
  }
  const acc = new V(),
    x = new V(),
    v = new V(),
    up = new V(0, 1, 0);
  function step(x, v, h, light) {
    for (let k = 0; k < 2; k++) {
      let r = Math.max(0.2, x.length());
      acc.copy(x).multiplyScalar(-p.mu / (r * r * r));
      if (light)
        acc.addScaledVector(v, -acc.dot(v) / v.lengthSq()).multiplyScalar(2);
      v.addScaledVector(acc, h * 0.5);
      if (light) v.setLength(2.8);
      if (!k) x.addScaledVector(v, h);
    }
  }
  function update(dt, t) {
    rocks.rotation.y = t * 0.002;
    systems.forEach((m, j) => {
      m.rotation.z = j * 1.31;
      for (let i = 1; i < m.children.length; i++) {
        const r = i * 2.6,
          a = 4.2 * i + j + (t * 1.8) / Math.pow(r, 1.5);
        m.children[i].position.set(r * Math.cos(a), 0, r * Math.sin(a));
      }
    });
    dustCloud.rotation.y = t * 0.001;
    dustCloud.material.opacity = 0.052 * p.showSky;
    const pass = Math.floor(t / 13),
      travel = t % 13;
    meteor.visible = travel < 2.4;
    meteor.material.opacity =
      p.showSky * Math.min(1, travel * 3, (2.4 - travel) * 3);
    meteor.position.set(
      32 - travel * 28,
      18 - travel * 9 + 9 * Math.sin(pass * 4),
      -31 + 7 * Math.sin(pass),
    );
    uni.phase.value = p.rot;
    uni.spin.value = p.spin;
    uni.scale.value = p.scale;
    uni.inner.value = 3.65 - p.spin * 1.65;
    uni.alpha.value = p.bright * p.showDisk * Math.min(1, p.density);
    dust.setDrawRange(0, p.count);
    for (let j = flashes.length - 1; j >= 0; j--) {
      let m = flashes[j];
      const speeds = m.userData.speeds;
      if (speeds && dt > 0) {
        const attr = m.geometry.attributes.position;
        for (let i = 0; i < speeds.length; i += 3) {
          x.fromArray(attr.array, i);
          v.fromArray(speeds, i);
          for (
            let h = dt;
            h > 0 && x.lengthSq() > p.scale * p.scale;
            h -= 0.035
          )
            step(x, v, Math.min(h, 0.035), false);
          if (x.lengthSq() <= p.scale * p.scale) x.setScalar(0);
          x.toArray(attr.array, i);
          v.toArray(speeds, i);
        }
        attr.needsUpdate = true;
      } else if (!speeds) m.scale.addScalar(dt * 2);
      m.material.opacity -= dt * (speeds ? 0.235 : 0.75);
      if (m.material.opacity <= 0) retire(j);
    }
    for (let j = bodies.length - 1; j >= 0; j--) {
      let b = bodies[j],
        m = b.mesh,
        pos = m.position,
        light = b.i === 6;
      for (let h = dt; h > 0 && pos.lengthSq() > p.scale * p.scale; h -= 0.018)
        step(pos, b.v, Math.min(h, 0.018), light);
      let r = pos.length(),
        tidal = light
          ? 0
          : Math.min(
              6,
              Math.pow(
                (((3.5 * b.r) / 0.37) * p.gravity ** 0.333) /
                  Math.max(0.15, b.mass ** 0.09) /
                  r,
                3,
              ),
            );
      m.quaternion.setFromUnitVectors(up, x.copy(pos).normalize());
      if (b.i < 2) m.rotateY(t * (b.i ? 0.27 : 0.18));
      const stretch = 1 + tidal * 0.56;
      m.scale.setScalar(b.r / Math.sqrt(stretch));
      m.scale.y = b.r * stretch;
      if (!b.broken && tidal > 1.3) {
        burst(pos, 0xffa53b, b);
        b.broken = true;
        m.material.transparent = true;
        m.material.depthWrite = false;
        m.material.needsUpdate = true;
      }
      if (b.broken)
        m.material.opacity = Math.max(0, m.material.opacity - dt * 1.45);
      if (r <= p.scale || r > 200) {
        if (r <= p.scale) {
          p.absorbed++;
          burst(pos, 0xffdc97);
        }
        remove(b);
        continue;
      }
      // Reuse the path between predictions. Keep the first vertex attached.
      if (
        b.nextPrediction > t &&
        b.predictedMu === p.mu &&
        b.predictedScale === p.scale
      ) {
        const attr = b.line.geometry.attributes.position;
        if (dt > 0) {
          attr.setXYZ(0, pos.x, pos.y, pos.z);
          attr.addUpdateRange(0, 3);
          attr.needsUpdate = true;
        }
        continue;
      }
      b.nextPrediction = t + (light ? 0.04 : 0.08);
      b.predictedMu = p.mu;
      b.predictedScale = p.scale;
      x.copy(pos);
      v.copy(b.v);
      let attr = b.line.geometry.attributes.position,
        k = 0;
      for (; k < 240 && x.length() > p.scale; k++) {
        attr.setXYZ(k, x.x, x.y, x.z);
        const horizon = light ? 0.05 : 0.17;
        const substeps = x.length() < 4 * p.scale ? 5 : 2;
        for (let n = 0; n < substeps && x.lengthSq() > p.scale * p.scale; n++)
          step(x, v, horizon / substeps, light);
      }
      attr.clearUpdateRanges();
      attr.needsUpdate = true;
      b.line.geometry.setDrawRange(0, k);
    }
  }
  return {
    update,
    spawn,
    bodies,
    clear() {
      while (bodies.length) remove(bodies[0]);
      while (flashes.length) retire(flashes.length - 1);
    },
  };
}
