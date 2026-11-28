// The 3D scene: insight cards floating in space, big-idea hubs, connection lines,
// orbit + fly controls, hover/click picking, and a morph between the two layouts.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { drawThumb, drawLabel } from './textures.js';

const BG = '#f4f4f1';
const INK = '#16171b';
const SUGGESTED = '#a9adb8';
const CARD = 6; // insight card size in world units
const HOME = {
  ideas: { pos: [0, 35, 180], target: [0, 0, 0] },
  places: { pos: [0, 52, 200], target: [0, -14, 0] },
};
const HUB_GEOMETRY = new THREE.SphereGeometry(1, 32, 16);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Labels keep the same on-screen size at any distance (sizeAttenuation off).
// height is roughly the fraction of the screen height the label takes up.
function labelSprite(text, height, options) {
  const canvas = drawLabel(text, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export class HarmonyScene {
  // graph: from buildGraph(); ideasPos: from graphLayout(); places: placeLayout() result plus { list, threads }
  constructor(container, { graph, ideasPos, places, onHover = () => {}, onSelect = () => {} }) {
    this.container = container;
    this.graph = graph;
    this.places = places;
    this.layouts = { ideas: ideasPos, places: places.pos };
    this.onHover = onHover;
    this.onSelect = onSelect;

    this.mode = 'ideas';
    this.m = 0; // 0 = ideas layout, 1 = places x time layout
    this.morph = null;
    this.flight = null;
    this.hidden = new Set(); // big ideas switched off in the legend
    this.hovered = -1;
    this.selected = -1;
    this.keys = new Set();
    this.mouse = new THREE.Vector2();
    this.pointer = [0, 0];
    this.mouseInside = false;
    this.cur = new Float32Array(graph.nodes.length * 3);
    this.bg = new THREE.Color(BG);

    this.initRenderer();
    this.initNodes();
    this.initEdges();
    this.initPlaces();
    this.initDust();
    this.initEvents();
    this.applyPositions();
    this.refreshColors();

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ---------- setup ----------

  initRenderer() {
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.container.appendChild(renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BG);
    this.scene.fog = new THREE.Fog(BG, 170, 460);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1500);
    this.camera.position.fromArray(HOME.ideas.pos);

    const controls = (this.controls = new OrbitControls(this.camera, renderer.domElement));
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.zoomToCursor = true;
    controls.screenSpacePanning = true;
    controls.minDistance = 4;
    controls.maxDistance = 520;
    controls.target.fromArray(HOME.ideas.target);
    controls.update();

    this.raycaster = new THREE.Raycaster();

    const resize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(this.container);
    resize();
  }

  initNodes() {
    this.objects = this.graph.nodes.map((node, index) => {
      let obj;
      if (node.kind === 'insight') {
        const texture = new THREE.CanvasTexture(drawThumb(node.data, node.color));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
        obj.scale.set(CARD, CARD, 1);
      } else {
        // Big ideas are spheres sized by how many insights connect to them.
        obj = new THREE.Mesh(HUB_GEOMETRY, new THREE.MeshBasicMaterial({ color: node.color, transparent: true }));
        obj.userData.radius = 1.6 + Math.sqrt(node.degree) * 0.9;
        obj.userData.label = labelSprite(node.data.name, 0.03, { background: 'rgba(255, 255, 255, 0.85)' });
        this.scene.add(obj.userData.label);
      }
      obj.userData.index = index;
      this.scene.add(obj);
      return obj;
    });
  }

  makeLines(count, opacity) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false });
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false; // positions change every morph, so skip bounding-sphere updates
    this.scene.add(lines);
    return lines;
  }

  initEdges() {
    this.ideaLines = this.makeLines(this.graph.edges.length, 0.55);
    this.threadLines = this.makeLines(this.places.threads.length, 0);

    // Edges of the hovered / selected node, drawn dark on top.
    const capacity = Math.max(...this.graph.nodes.map((n) => n.degree), 4);
    this.highlight = this.makeLines(capacity, 0.95);
    this.highlight.renderOrder = 5;
    this.highlight.geometry.setDrawRange(0, 0);
    const ink = new THREE.Color(INK);
    const colors = this.highlight.geometry.attributes.color.array;
    for (let k = 0; k < colors.length; k += 3) ink.toArray(colors, k);
    this.highlightPairs = [];
  }

  initPlaces() {
    const { list, anchors, bottom, top, t0, t1 } = this.places;
    const group = (this.placeGroup = new THREE.Group());
    const pillars = [];
    list.forEach((place) => {
      const [x, z] = anchors.get(place.id);
      pillars.push(x, bottom - 6, z, x, top + 4, z);
      const label = labelSprite(place.name, 0.03, { background: 'rgba(255, 255, 255, 0.9)' });
      label.position.set(x, bottom - 12, z);
      group.add(label);
    });
    pillars.push(0, bottom, 0, 0, top, 0); // the time axis in the middle
    const pillarGeometry = new THREE.BufferGeometry();
    pillarGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pillars, 3));
    group.add(new THREE.LineSegments(pillarGeometry, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.3 })));

    const ring = [];
    const radius = Math.hypot(...anchors.values().next().value);
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      ring.push(Math.cos(a) * radius, bottom - 6, Math.sin(a) * radius);
    }
    const ringGeometry = new THREE.BufferGeometry();
    ringGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3));
    group.add(new THREE.Line(ringGeometry, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.18 })));

    const fmt = (t) => new Date(t).toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    [[t0, bottom], [t1, top]].forEach(([t, y]) => {
      const label = labelSprite(fmt(t), 0.026, { color: '#5b5f6b', background: 'rgba(244, 244, 241, 0.9)' });
      label.position.set(0, y, 0);
      group.add(label);
    });

    group.traverse((o) => {
      if (o.material) o.material.userData.base = o.material.opacity;
    });
    group.visible = false;
    this.scene.add(group);
  }

  initDust() {
    // Faint background points so moving through space has depth.
    const count = 1800;
    const arr = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) {
      const r = 70 + Math.random() * 280;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[k * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[k * 3 + 1] = r * Math.cos(phi) * 0.6;
      arr[k * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const g = dot.getContext('2d');
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(16, 16, 14, 0, Math.PI * 2);
    g.fill();
    const material = new THREE.PointsMaterial({
      color: '#8d93a1', size: 0.8, map: new THREE.CanvasTexture(dot), alphaTest: 0.5, transparent: true, opacity: 0.45, depthWrite: false,
    });
    this.scene.add(new THREE.Points(geometry, material));
  }

  initEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointer = [e.clientX, e.clientY];
      this.mouseInside = true;
    });
    el.addEventListener('pointerleave', () => {
      this.mouseInside = false;
    });
    // Capture phase so this runs before OrbitControls: grabbing the scene cancels a camera flight.
    el.addEventListener('pointerdown', (e) => {
      this.down = e.button === 0 ? [e.clientX, e.clientY] : null;
      this.flight = null;
      this.controls.enabled = true;
    }, { capture: true });
    el.addEventListener('pointerup', (e) => {
      if (!this.down) return;
      const moved = Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]);
      this.down = null;
      if (moved < 5) this.select(this.pick(), true);
    });
    window.addEventListener('keydown', (e) => {
      if (e.target?.closest?.('input, textarea, select')) return;
      if (e.key === 'Escape') this.select(-1);
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // ---------- public API (used by ui.js / main.js) ----------

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.select(-1);
    this.placeGroup.visible = true;
    this.morph = { from: this.m, to: mode === 'places' ? 1 : 0, t: 0, dur: 1.4 };
    this.goHome();
  }

  setClusterVisible(clusterId, visible) {
    if (visible) this.hidden.delete(clusterId);
    else this.hidden.add(clusterId);
    if (this.selected >= 0 && this.hidden.has(this.graph.nodes[this.selected].cluster)) this.select(-1);
    this.refreshColors();
    this.applyPositions();
  }

  // Select a node by index (-1 clears). The camera flies to it.
  select(index, fromClick = false) {
    if (index >= 0 && !this.isPickable(index)) return;
    const changed = index !== this.selected;
    const previous = this.selected;
    this.selected = index;
    this.setScale(previous);
    this.setScale(index);
    this.updateHighlight();
    if (changed) this.onSelect(index >= 0 ? this.graph.nodes[index] : null, index);
    if (index >= 0) this.flyTo(this.positionOf(index), this.graph.nodes[index].kind === 'hub' ? 80 : 34);
    else if (!fromClick && changed) this.onHover(null);
  }

  goHome() {
    const home = HOME[this.mode];
    this.startFlight(new THREE.Vector3().fromArray(home.pos), new THREE.Vector3().fromArray(home.target), 1.3);
  }

  // ---------- internals ----------

  positionOf(index) {
    return new THREE.Vector3().fromArray(this.cur, index * 3);
  }

  isPickable(index) {
    const node = this.graph.nodes[index];
    if (!node || this.hidden.has(node.cluster)) return false;
    return node.kind === 'insight' || this.m < 0.5;
  }

  pick() {
    if (!this.mouseInside) return -1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const candidates = this.objects.filter((o) => this.isPickable(o.userData.index));
    const hit = this.raycaster.intersectObjects(candidates, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  setScale(index) {
    if (index < 0 || this.graph.nodes[index].kind !== 'insight') return;
    const s = CARD * (index === this.hovered || index === this.selected ? 1.45 : 1);
    this.objects[index].scale.set(s, s, 1);
  }

  flyTo(point, distance) {
    const dir = this.camera.position.clone().sub(this.controls.target);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize();
    this.startFlight(point.clone().addScaledVector(dir, distance), point.clone(), 0.9);
  }

  startFlight(position, target, dur) {
    this.flight = {
      t: 0,
      dur,
      p0: this.camera.position.clone(),
      p1: position,
      q0: this.controls.target.clone(),
      q1: target,
    };
    this.controls.enabled = false;
  }

  // Interpolate every node between the two layouts and push positions to the GPU.
  applyPositions() {
    const { ideas, places } = this.layouts;
    const m = this.m;
    const cur = this.cur;
    this.graph.nodes.forEach((node, k) => {
      const a = ideas[k];
      const b = places[k];
      cur[k * 3] = a[0] + (b[0] - a[0]) * m;
      cur[k * 3 + 1] = a[1] + (b[1] - a[1]) * m;
      cur[k * 3 + 2] = a[2] + (b[2] - a[2]) * m;
      const obj = this.objects[k];
      obj.position.fromArray(cur, k * 3);
      if (node.kind === 'hub') {
        const s = Math.max(0.001, obj.userData.radius * (1 - m));
        obj.scale.setScalar(s);
        const label = obj.userData.label;
        label.position.set(cur[k * 3], cur[k * 3 + 1] + s + 3, cur[k * 3 + 2]);
        label.material.opacity = (1 - m) * (this.hidden.has(node.cluster) ? 0.15 : 1);
        label.visible = m < 0.999;
      }
    });

    this.ideaLines.material.opacity = 0.55 * (1 - m);
    this.ideaLines.visible = m < 0.999;
    this.threadLines.material.opacity = 0.75 * m;
    this.threadLines.visible = m > 0.001;
    this.placeGroup.traverse((o) => {
      if (o.material) o.material.opacity = o.material.userData.base * m;
    });

    this.writeLines(this.ideaLines, this.graph.edges);
    this.writeLines(this.threadLines, this.places.threads);
    this.writeLines(this.highlight, this.highlightPairs);
  }

  writeLines(lines, pairs) {
    const arr = lines.geometry.attributes.position.array;
    pairs.forEach((e, k) => {
      arr.set(this.cur.subarray(e.a * 3, e.a * 3 + 3), k * 6);
      arr.set(this.cur.subarray(e.b * 3, e.b * 3 + 3), k * 6 + 3);
    });
    lines.geometry.attributes.position.needsUpdate = true;
  }

  // Colours depend on which big ideas are hidden: hidden ones fade towards the background.
  refreshColors() {
    const nodes = this.graph.nodes;
    const dim = (i) => this.hidden.has(nodes[i].cluster);
    this.objects.forEach((obj, k) => {
      obj.material.opacity = dim(k) ? 0.08 : 1;
    });

    const paint = (lines, pairs, colorFor) => {
      const arr = lines.geometry.attributes.color.array;
      const c = new THREE.Color();
      pairs.forEach((e, k) => {
        c.set(colorFor(e));
        if (dim(e.a) || dim(e.b)) c.lerp(this.bg, 0.92);
        c.toArray(arr, k * 6);
        c.toArray(arr, k * 6 + 3);
      });
      lines.geometry.attributes.color.needsUpdate = true;
    };
    paint(this.ideaLines, this.graph.edges, (e) => {
      if (e.kind === 'cluster') return nodes[e.a].color;
      return e.kind === 'linked' ? INK : SUGGESTED;
    });
    paint(this.threadLines, this.places.threads, (e) => nodes[e.a].color);
  }

  updateHighlight() {
    const active = this.selected >= 0 ? this.selected : this.hovered;
    const pairs = [];
    if (active >= 0) {
      const source = this.m < 0.5 ? this.graph.edges : this.places.threads;
      for (const e of source) {
        if ((e.a === active || e.b === active) && !this.hidden.has(this.graph.nodes[e.a].cluster) && !this.hidden.has(this.graph.nodes[e.b].cluster)) {
          pairs.push(e);
        }
      }
    }
    this.highlightPairs = pairs;
    this.writeLines(this.highlight, pairs);
    this.highlight.geometry.setDrawRange(0, pairs.length * 2);
  }

  updateHover() {
    const index = this.flight || this.keys.size ? -1 : this.pick();
    if (index !== this.hovered) {
      const previous = this.hovered;
      this.hovered = index;
      this.setScale(previous);
      this.setScale(index);
      this.renderer.domElement.style.cursor = index >= 0 ? 'pointer' : '';
      if (this.selected < 0) this.updateHighlight();
      if (index < 0) this.onHover(null);
    }
    if (index >= 0) this.onHover(this.graph.nodes[index], this.pointer);
  }

  flyWithKeys(dt) {
    const keys = this.keys;
    if (!keys.size) return;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, up).normalize();
    const move = new THREE.Vector3();
    if (keys.has('w') || keys.has('arrowup')) move.add(forward);
    if (keys.has('s') || keys.has('arrowdown')) move.sub(forward);
    if (keys.has('d') || keys.has('arrowright')) move.add(right);
    if (keys.has('a') || keys.has('arrowleft')) move.sub(right);
    if (keys.has('e')) move.add(up);
    if (keys.has('q')) move.sub(up);
    if (move.lengthSq() === 0) return;
    move.normalize().multiplyScalar((keys.has('shift') ? 160 : 60) * dt);
    this.camera.position.add(move);
    this.controls.target.add(move);
  }

  tick() {
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.morph) {
      const mo = this.morph;
      mo.t = Math.min(1, mo.t + dt / mo.dur);
      this.m = mo.from + (mo.to - mo.from) * ease(mo.t);
      if (mo.t >= 1) {
        this.morph = null;
        this.placeGroup.visible = this.m > 0.001;
      }
      this.applyPositions();
    }

    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = ease(f.t);
      this.camera.position.lerpVectors(f.p0, f.p1, k);
      this.controls.target.lerpVectors(f.q0, f.q1, k);
      if (f.t >= 1) {
        this.flight = null;
        this.controls.enabled = true;
      }
    } else {
      this.flyWithKeys(dt);
    }

    this.controls.update();
    this.updateHover();
    this.renderer.render(this.scene, this.camera);
  }
}
