// Scene, camera and pointer handling. Drag the figure to pose it, drag anywhere else to look round.
import * as THREE from 'three';
import { toBuffer } from './geo.js';
import { CAN_TWIST, grab, HANDLE_OF, HANDLES, LIMB_OF, twist, twistAxis } from './rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Stage {
  constructor(canvas, figure, solver, on) {
    Object.assign(this, { canvas, figure, solver, on, pointers: new Map(), mode: null, hover: null, selected: null });
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#3e6b6a'); s.fog = new THREE.Fog('#3e6b6a', 330, 620);
    s.add(new THREE.HemisphereLight('#f4fbff', '#6d8f86', 2.2));
    const sun = (this.sun = new THREE.DirectionalLight('#fff1dc', 2.6)); sun.position.set(70, 150, 110); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; sun.shadow.radius = 2;
    Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 115, bottom: -75, near: 20, far: 420 }); s.add(sun);
    const rim = new THREE.DirectionalLight('#cfe9ff', 1.1); rim.position.set(-90, 60, -80); s.add(rim);

    this.ground = new THREE.Group(); s.add(this.ground);
    // A turntable on a cutting mat.
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(40, 41, 3, 48), new THREE.MeshStandardMaterial({ color: '#c9ccc6', flatShading: true, roughness: 0.9 }));
    disc.position.y = -1.5; disc.receiveShadow = true; this.ground.add(disc);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 3, 48), new THREE.MeshStandardMaterial({ color: '#23393b', roughness: 1 }));
    foot.position.y = -4; foot.receiveShadow = true; this.ground.add(foot);
    const mat = new THREE.Group(); mat.position.y = -5.4; this.ground.add(mat);
    const fine = new THREE.GridHelper(1200, 120, '#4a7977', '#4a7977'), bold = new THREE.GridHelper(1200, 24, '#6d9b95', '#6d9b95'); bold.position.y = 0.05;
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShadowMaterial({ color: '#0c2526', opacity: 0.34 }));
    shade.rotation.x = -Math.PI / 2; shade.position.y = 0.1; shade.receiveShadow = true; mat.add(fine, bold, shade);
    s.add(figure.group);

    this.stand = new THREE.Group(); s.add(this.stand);
    this.standMat = new THREE.MeshStandardMaterial({ color: '#ddd3c2', flatShading: true, roughness: 0.8 });

    this.camera = new THREE.PerspectiveCamera(26, 1, 10, 1500);
    this.view = { yaw: 0.28, pitch: 0.1, dist: 285, y: 38 }; this.goal = { ...this.view }; this.tall = 1; this.sink = 0;

    const overlay = (m) => Object.assign(m, { renderOrder: 10 });
    const dotMat = (c) => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true });
    this.dots = {};
    for (const h in HANDLES) {
      const g = new THREE.Group(), a = overlay(new THREE.Mesh(new THREE.CircleGeometry(1, 24), dotMat('#1e2a2f'))), b = overlay(new THREE.Mesh(new THREE.CircleGeometry(0.66, 24), dotMat('#ffffff')));
      b.renderOrder = 11; g.add(a, b); s.add(g); this.dots[h] = { g, a, b, show: 0 };
    }
    this.ring = new THREE.Group(); s.add(this.ring);
    this.arc = overlay(new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 6, 64), dotMat('#e3b23c')));
    this.knobBack = overlay(new THREE.Mesh(new THREE.CircleGeometry(1, 28), dotMat('#e3b23c')));
    this.knob = overlay(new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), dotMat('#ffffff'))); this.knob.renderOrder = 12; this.knobBack.renderOrder = 11;
    this.ring.add(this.arc); s.add(this.knob, this.knobBack); this.ringAngle = 0;

    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => this.up(e, t === 'pointercancel'));
    canvas.addEventListener('pointerleave', () => { if (!this.mode) this.setHover(null); this.inside = false; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); this.gaze = [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; });
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement); this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.size = [w, h];
    // Keep arms and hats in frame on tall phones and wide desktops alike.
    const narrow = this.camera.aspect < 1;
    this.fit = narrow ? Math.max(1.2, 0.95 / this.camera.aspect) : 1; this.lift = narrow ? 7 : 0; this.camera.updateProjectionMatrix();
  }
  zoom(k) { this.goal.dist = THREE.MathUtils.clamp(this.goal.dist * k, 120, 460); }
  front() { const t = Math.PI * 2; this.goal.yaw = Math.round(this.goal.yaw / t) * t + 0.28; this.goal.pitch = 0.1; this.goal.dist = 285; }
  orbit(dx, dy) { this.goal.yaw -= dx * 0.008; this.goal.pitch = THREE.MathUtils.clamp(this.goal.pitch + dy * 0.006, -0.12, 1.45); }

  // --- pointing ---------------------------------------------------------------------------------
  xy(e) { const b = this.canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  toScreen(p) { const v = p.clone().project(this.camera); return [((v.x + 1) / 2) * this.size[0], ((1 - v.y) / 2) * this.size[1], v.z]; }
  handleAt(h) { return this.solver.at(HANDLES[h].bone, HANDLES[h].at); }
  ray([x, y]) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((x / this.size[0]) * 2 - 1, 1 - (y / this.size[1]) * 2), this.camera); return r; }
  pick(at, touch) {
    const hit = this.ray(at).intersectObjects(this.figure.meshes, false)[0];
    const under = hit && (hit.object.userData.bone === 'chest' && hit.object.userData.type === 'extra' ? 'chest' : HANDLE_OF[hit.object.userData.bone]);
    const reachPx = touch ? 30 : 20;
    let best = null, score = Infinity;
    for (const h in HANDLES) {
      const p = this.handleAt(h), [x, y] = this.toScreen(p), d = Math.hypot(x - at[0], y - at[1]);
      if (d > reachPx) continue;
      // A handle hidden behind another limb loses to the limb you can actually see.
      const behind = hit ? p.distanceTo(this.camera.position) - hit.distance : 0;
      const s = d + (behind > 14 ? 60 : 0) + (h === under ? -10 : 0);
      if (s < score) { score = s; best = h; }
    }
    return best && score < reachPx ? best : under ?? best;
  }
  setHover(h) { if (h === this.hover) return; this.hover = h; this.glow(); this.canvas.style.cursor = h ? 'grab' : ''; }
  glow() { const h = this.held ?? this.hover ?? this.selected; this.figure.light(h ? LIMB_OF[h] : []); this.on.focus(h); }
  select(h) { this.selected = h; this.ringAngle = 0; this.glow(); this.on.select(h); }

  down(e) {
    this.canvas.setPointerCapture(e.pointerId);
    const at = this.xy(e); this.pointers.set(e.pointerId, at);
    if (this.pointers.size === 2) { this.cancel(); this.mode = 'pinch'; return; }
    if (this.pointers.size > 2) return;
    this.startAt = at; this.moved = false; this.touch = e.pointerType !== 'mouse';
    if (this.locked || e.button === 2) { this.mode = 'orbit'; return; }
    if (this.ring.visible) {
      const [kx, ky] = this.toScreen(this.knob.position);
      if (Math.hypot(kx - at[0], ky - at[1]) < (this.touch ? 30 : 20)) return this.startTwist(at);
    }
    const h = this.pick(at, this.touch);
    if (h) { this.mode = 'press'; this.held = h; this.glow(); this.canvas.style.cursor = 'grabbing'; } else this.mode = 'orbit';
  }
  move(e) {
    const at = this.xy(e), was = this.pointers.get(e.pointerId);
    if (!was) { if (e.pointerType === 'mouse' && !this.locked) this.setHover(this.pick(at, false)); return; }
    if (this.mode === 'pinch') {
      const [a, b] = [...this.pointers.entries()], other = (a[0] === e.pointerId ? b : a)[1];
      const gap = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]);
      this.zoom(gap(was) / Math.max(gap(at), 1)); this.orbit((at[0] - was[0]) / 2, (at[1] - was[1]) / 2);
      this.pointers.set(e.pointerId, at); return;
    }
    this.pointers.set(e.pointerId, at);
    const far = Math.hypot(at[0] - this.startAt[0], at[1] - this.startAt[1]);
    if (!this.moved && far < 5) return;
    if (!this.moved) { this.moved = true; if (this.mode === 'press') this.startGrab(); }
    if (this.mode === 'orbit') { this.orbit(at[0] - was[0], at[1] - was[1]); this.onOrbit?.(); }
    else if (this.mode === 'grab') this.drag(at);
    else if (this.mode === 'twist') this.turn(at);
  }
  up(e, cancelled) {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.mode === 'pinch') {
      // One finger left: carry on looking round with it.
      if (this.pointers.size === 1) { this.mode = 'orbit'; this.moved = true; [this.startAt] = this.pointers.values(); } else if (!this.pointers.size) this.mode = null;
      return;
    }
    if (this.pointers.size) return;
    const { mode, held } = this;
    if (cancelled) this.cancel();
    else if (mode === 'press') { this.held = null; this.mode = null; this.select(this.selected === held ? null : held); }
    else if (mode === 'grab' || mode === 'twist') { this.finish(); }
    else if (mode === 'orbit' && !this.moved) this.select(null);
    this.mode = null; this.held = null; this.canvas.style.cursor = ''; this.glow();
  }
  eye() { return this.camera.position.clone().sub(V(0, this.view.y, 0)).normalize(); }
  startGrab() {
    this.mode = 'grab'; this.before = this.solver.get(); grab.view = this.camera.getWorldDirection(V()).negate();
    const p = this.handleAt(this.held);
    this.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(grab.view, p);
    this.from = this.ray(this.startAt).ray.intersectPlane(this.plane, V()); this.puller = grab(this.solver, this.held);
    if (this.selected && this.selected !== this.held) this.select(null);
    this.on.grab(this.held);
  }
  drag(at) {
    const p = this.ray(at).ray.intersectPlane(this.plane, V());
    if (p && this.from) { this.puller(p.sub(this.from)); this.on.moved(); }
  }
  startTwist(at) {
    this.mode = 'twist'; this.held = this.selected; this.before = this.solver.get();
    this.moved = true; this.twister = twist(this.solver, this.selected); this.twist0 = this.ringAngle; this.twistAt = at; this.twistSum = 0;
    const c = this.ring.position, r = this.knob.position.clone().sub(c), t = V().crossVectors(twistAxis(this.solver, this.selected), r);
    const a = this.toScreen(this.knob.position), b = this.toScreen(this.knob.position.clone().addScaledVector(t, 0.2));
    this.tangent = [(b[0] - a[0]) / 0.2, (b[1] - a[1]) / 0.2]; this.centre = this.toScreen(c); this.flatRing = this.selected === 'chest';
    this.on.grab(this.selected);
  }
  turn(at) {
    let a;
    if (this.flatRing) { const [tx, ty] = this.tangent; a = ((at[0] - this.twistAt[0]) * tx + (at[1] - this.twistAt[1]) * ty) / (tx * tx + ty * ty); }
    else {
      const ang = (p) => Math.atan2(-(p[1] - this.centre[1]), p[0] - this.centre[0]);
      let d = ang(at) - ang(this.lastTurn ?? this.twistAt); d = Math.atan2(Math.sin(d), Math.cos(d));
      this.lastTurn = at; a = this.twistSum += d;
    }
    this.ringAngle = this.twist0 + this.twister(a); this.on.moved();
  }
  finish() { this.lastTurn = null; this.on.drop(this.held, this.before); }
  cancel() {
    if (this.mode === 'grab' || this.mode === 'twist') { this.solver.set(this.before); this.lastTurn = null; this.on.cancel(); }
    this.mode = null; this.held = null; this.glow();
  }
  get busy() { return this.mode === 'grab' || this.mode === 'twist'; }

  // --- export preview -----------------------------------------------------------------------------
  showMount(plan) {
    for (const m of [...this.stand.children]) { m.geometry.dispose(); m.removeFromParent(); }
    for (const s of plan?.solids ?? []) { const m = new THREE.Mesh(toBuffer(s), this.standMat); m.castShadow = m.receiveShadow = true; this.stand.add(m); }
    this.groundGoal = (plan?.drop ?? 0) - (plan?.depth ?? 0);
  }

  // --- every frame -------------------------------------------------------------------------------
  frame(dt) {
    if (!this.size) return;
    const k = 1 - Math.exp(-dt * 14), v = this.view, g = this.goal;
    for (const a in v) v[a] += (g[a] - v[a]) * k;
    // Step back for tall hats, high jumps and the print stand.
    const low = this.groundGoal ?? 0, span = Math.max(98, (this.top ?? 90) - low + 6);
    this.tall += (span / 98 - this.tall) * k * 0.5; this.sink += (Math.min(0, low) - this.sink) * k * 0.5;
    const d = v.dist * this.fit * this.tall, c = Math.cos(v.pitch), y = (v.y + this.lift) * this.tall + this.sink;
    this.camera.position.set(Math.sin(v.yaw) * c * d, y + Math.sin(v.pitch) * d, Math.cos(v.yaw) * c * d);
    this.camera.lookAt(0, y, 0); this.camera.updateMatrixWorld();
    this.ground.position.y += ((this.groundGoal ?? 0) - this.ground.position.y) * k;

    const px = (2 * Math.tan(THREE.MathUtils.degToRad(13))) / this.size[1]; // world units per pixel at distance 1
    for (const h in this.dots) {
      const dot = this.dots[h], p = this.handleAt(h), near = h === (this.held ?? this.hover ?? this.selected);
      const want = this.locked || this.mode === 'orbit' || this.mode === 'pinch' ? 0 : near ? 1 : this.busy ? 0 : this.hover || this.selected || this.coarse || this.teach ? 0.62 : 0;
      dot.show += (want - dot.show) * k; dot.g.visible = dot.show > 0.02;
      dot.g.position.copy(p); dot.g.quaternion.copy(this.camera.quaternion);
      dot.g.scale.setScalar(px * p.distanceTo(this.camera.position) * (near ? 9 : 6)); dot.a.material.opacity = dot.b.material.opacity = dot.show;
    }
    const s = this.selected, on = !!s && CAN_TWIST(s) && !this.locked && this.mode !== 'grab';
    this.ring.visible = this.knob.visible = this.knobBack.visible = on;
    if (on) {
      if (this.mode !== 'twist') grab.view = this.camera.getWorldDirection(V()).negate();
      const p = s === 'chest' || s === 'hips' ? this.solver.at(HANDLES[s].bone, HANDLES[s].at) : this.solver.at(HANDLES[s].bone, s === 'head' ? [0, 10, 0] : [0, 0, 0]);
      const axis = twistAxis(this.solver, s), R = s === 'hips' ? 28 : s === 'chest' ? 23 : s === 'head' ? 16 : 13;
      this.ring.position.copy(p); this.ring.quaternion.setFromUnitVectors(V(0, 0, 1), axis); this.ring.scale.setScalar(R);
      const start = s === 'chest' ? this.eye().addScaledVector(axis, -this.eye().dot(axis)).normalize() : V(1, 0.5, 0).normalize().applyQuaternion(this.camera.quaternion);
      const at = start.applyAxisAngle(axis, this.ringAngle).multiplyScalar(R).add(p), u = px * at.distanceTo(this.camera.position);
      for (const [m, r] of [[this.knob, 13], [this.knobBack, 13]]) { m.position.copy(at); m.quaternion.copy(this.camera.quaternion); m.scale.setScalar(u * r); }
    }
    this.renderer.render(this.scene, this.camera);
  }
}
