/**
 * Showroom — life & atmosphere
 * - Motion-sensor behaviour: each exhibit's spotlights, screen and light spill
 *   fade up as the visitor approaches (or hovers it) and settle back to standby.
 * - Visible light beams under every track light, with dust drifting through them.
 */
import * as THREE from 'three';

const beamVertex = /* glsl */`
  varying float vAlong;
  varying float vFacing;
  uniform float uHeight;
  void main() {
    vAlong = position.y / uHeight + 0.5;            // 0 = far end, 1 = at the lamp
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vFacing = abs(dot(n, normalize(-mv.xyz)));      // soft edges, dense core
    gl_Position = projectionMatrix * mv;
  }`;

const beamFragment = /* glsl */`
  varying float vAlong;
  varying float vFacing;
  uniform float uOpacity;
  uniform vec3 uColor;
  void main() {
    float a = uOpacity * pow(vFacing, 2.2) * smoothstep(0.0, 0.55, vAlong) * (0.35 + 0.65 * vAlong);
    gl_FragColor = vec4(uColor, a);
  }`;

function dustSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,245,230,1)');
  r.addColorStop(1, 'rgba(255,245,230,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Life {
  constructor(scene, exhibits, quality) {
    this.exhibits = exhibits.map((e) => ({ ...e, act: 0 }));
    this.mood = { spot: 1, beam: 0.07, screen: 1 };
    this.hoverStop = -1;
    this.currentStop = -1;
    this.beams = [];
    this.dust = [];
    this.cones = [];
    this.effects = true;
    const sprite = dustSprite();
    const perBeam = quality.reflections ? 26 : 14;

    this.exhibits.forEach((ex) => {
      ex.beams = ex.spots.map((spot) => {
        const from = spot.position.clone();
        const to = spot.target.position.clone();
        const len = from.distanceTo(to);
        const radius = Math.tan(spot.angle) * len * 0.72;
        const geo = new THREE.ConeGeometry(radius, len, 40, 1, true);
        const mat = new THREE.ShaderMaterial({
          uniforms: { uOpacity: { value: 0 }, uHeight: { value: len }, uColor: { value: new THREE.Color(0xfff0dc) } },
          vertexShader: beamVertex,
          fragmentShader: beamFragment,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        const cone = new THREE.Mesh(geo, mat);
        const dir = from.clone().sub(to).normalize();
        cone.position.copy(to).addScaledVector(dir, len / 2);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        cone.raycast = () => {};
        cone.renderOrder = 3;
        scene.add(cone);
        this.cones.push(cone);

        // Dust motes drifting inside the beam
        const n = perBeam;
        const pos = new Float32Array(n * 3);
        const motes = [];
        for (let i = 0; i < n; i++) {
          motes.push({ t: Math.random(), a: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()), v: 0.015 + Math.random() * 0.03, w: (Math.random() - 0.5) * 0.4 });
        }
        const pgeo = new THREE.BufferGeometry();
        pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const pmat = new THREE.PointsMaterial({
          map: sprite, size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff3e2
        });
        const pts = new THREE.Points(pgeo, pmat);
        pts.raycast = () => {};
        pts.frustumCulled = false;
        scene.add(pts);
        const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        side.normalize();
        const side2 = new THREE.Vector3().crossVectors(dir, side).normalize();
        this.dust.push({ pts, motes, from, to, len, radius, side, side2, ex });
        return mat;
      });
    });
  }

  /** Light beams + dust are pure atmosphere: slow devices turn them off. */
  setEffects(on) {
    this.effects = on;
    this.cones.forEach((c) => { c.visible = on; });
    this.dust.forEach((d) => { d.pts.visible = on; });
  }

  setMood(evening) {
    this.mood = evening ? { spot: 1.45, beam: 0.22, screen: 1 } : { spot: 1, beam: 0.07, screen: 1 };
  }

  update(dt, camera, time) {
    const k = 1 - Math.exp(-dt * 3.2);
    for (const ex of this.exhibits) {
      const d = camera.position.distanceTo(ex.center);
      let target = THREE.MathUtils.clamp((ex.range - d) / (ex.range * 0.5), 0, 1);
      if (ex.stop === this.hoverStop || ex.stop === this.currentStop) target = 1;
      ex.act += (target - ex.act) * k;
      const a = ex.act;
      ex.spots.forEach((s) => { s.intensity = s.userData.base * this.mood.spot * (0.3 + 0.7 * a); });
      ex.screens.forEach((m) => m.color.setScalar(0.42 + 0.53 * a));
      ex.spills.forEach((l) => { l.intensity = 0.25 + 1.35 * a; });
      ex.beams.forEach((m) => { m.uniforms.uOpacity.value = this.mood.beam * (0.3 + 0.7 * a); });
    }

    const tmp = new THREE.Vector3();
    for (const b of this.effects ? this.dust : []) {
      const arr = b.pts.geometry.attributes.position.array;
      b.pts.material.opacity = (0.25 + 0.6 * b.ex.act) * (this.mood.beam > 0.1 ? 1 : 0.65);
      b.motes.forEach((m, i) => {
        m.t += m.v * dt / b.len * 3;           // slow fall away from the lamp
        m.a += m.w * dt;                        // gentle swirl
        if (m.t > 0.98) { m.t = 0.12; m.a = Math.random() * Math.PI * 2; m.r = Math.sqrt(Math.random()); }
        const along = 0.1 + m.t * 0.85;
        const rr = m.r * b.radius * along * 0.85;
        tmp.copy(b.from).lerp(b.to, along)
          .addScaledVector(b.side, Math.cos(m.a + time * 0.05) * rr)
          .addScaledVector(b.side2, Math.sin(m.a + time * 0.05) * rr);
        arr[i * 3] = tmp.x; arr[i * 3 + 1] = tmp.y; arr[i * 3 + 2] = tmp.z;
      });
      b.pts.geometry.attributes.position.needsUpdate = true;
    }
  }
}
