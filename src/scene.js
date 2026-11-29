// Animus's 3D cloud. Every idea is a card floating in a sphere, and ideas that share a tag are tied
// together by a coloured string (oldest to newest). Searching a tag or a place "reforms" the cloud: the
// matching ideas gather in the centre on one string, and everything else sits in a dimmed shell around it.
// Scroll or drag to rotate, pinch or Ctrl/Cmd + scroll to zoom.

import * as THREE from 'three';
import { drawLabel } from './textures.js';
import { hasPhoto, nodeArt } from './artwork.js';
import { placement, slotOf } from './collection.js';
import { hashString, mulberry32 } from './random.js';
import { focusLayout, GLOBE_RADIUS } from './layout.js';
import { COLORS } from './theme.js';

const BG = COLORS.bg; // fog and dimmed strings fade towards this (matches the page background)
const INK = COLORS.ink;
// On the dark starfield, strings add light (like the stars); on paper they're drawn normally.
const STRING_BLENDING = COLORS.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
const CARD = 9.4; // card size for an idea with no tags (about the size of the demo's cards)
const TAG_GROWTH = 0.5; // each tag (up to 3) makes a card a bit bigger
const SUB = 20; // curve points per step along a string
const HOME_DIST = 125;
const BACKDROP_DEPTH = 70; // how far behind the centre of the cloud the background dots sit
const WEB_AXIS = new THREE.Vector3(.24, 1, .12).normalize();
const WEB_TURN_RATE = Math.PI / 45; // four degrees per second
const MIN_DIST = 10;
const MAX_DIST = 480;
const STRING_OPACITY = 0.34;
const FOCUSED_STRING_OPACITY = 0.72;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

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

function disposeSprite(sprite) {
  sprite.parent?.remove(sprite);
  sprite.material.map?.dispose();
  sprite.material.dispose();
}

export class AnimusScene {
  // Ideas arrive later through setIdeas(), and again whenever ideas are added or deleted.
  // onView({ x, y, zoom }): where the backdrop plane behind the cloud is on screen (for the dot grid).
  constructor(container, { onHover = () => {}, onSelect = () => {}, onEscape = () => {}, onView = () => {} }) {
    this.container = container;
    this.insights = [];
    this.base = [];
    this.onHover = onHover;
    this.onSelect = onSelect;
    this.onEscape = onEscape;
    this.onView = onView;
    this.backdropPoint = new THREE.Vector3();

    this.cur = new Float32Array(0);
    this.from = this.cur.slice();
    this.to = [];
    this.morph = null; // { t, dur, fade } moving cards from `from` to `to`; fade = strings fade in too
    this.flight = null;

    this.query = null; // { kind, key, label, color, members } while a search is active
    this.queryRadius = 0;
    this.queryOuter = 0;
    this.baseOuter = 0;
    this.lit = null; // ideas currently highlighted (null = everything)
    this.tagStrings = [];
    this.lineStrings = [];
    this.tagsByIndex = [];
    this.tagLabels = new Map();
    this.queryLabel = null;
    this.preview = null; // tag hovered in the legend
    this.selected = -1;
    this.hovered = -1;

    this.target = new THREE.Vector3();
    this.dist = HOME_DIST;
    this.distGoal = HOME_DIST;
    this.spin = { yaw: 0, pitch: 0 };
    this.lastActive = performance.now();
    this.keys = new Set();
    this.pointers = new Map();
    this.drag = null;
    this.pinch = null;
    this.mouse = new THREE.Vector2();
    this.pointer = [0, 0];
    this.mouseInside = false;
    this.bg = new THREE.Color(BG);
    this.qa = new THREE.Quaternion();
    this.qb = new THREE.Quaternion();

    this.initRenderer();
    this.initCards();
    this.initStrings();
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this.initEvents();
    this.applyPositions();
    this.refreshStyles();

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ---------- setup ----------

  initRenderer() {
    // Transparent, so the Particles background (or whatever is behind #stage) shows through.
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }));
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.container.appendChild(renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(BG, 140, 460);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2000);
    this.group = new THREE.Group(); // everything that rotates
    this.scene.add(this.group);
    this.raycaster = new THREE.Raycaster();

    const resize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI * 25 / 180) / Math.min(1, w / h)));
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(this.container);
    resize();
  }

  initCards() {
    this.cards = [];
    this.cardById = new Map();
  }

  makeCard(idea) {
    const texture = new THREE.CanvasTexture(nodeArt(idea, () => { texture.needsUpdate = true; }));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const pose = placement[slotOf(idea)];
    const material = new THREE.SpriteMaterial({
      map: texture, transparent: true, alphaTest: 0.025,
      rotation: -THREE.MathUtils.degToRad(pose?.[5] || 0),
    });
    const card = new THREE.Sprite(material);
    const random = mulberry32(hashString(idea.id));
    card.userData.motion = {
      phase: random() * Math.PI * 2,
      rate: 1.5 + random() * .5, // radians per second
    };
    this.group.add(card);
    return card;
  }

  disposeCard(card) {
    this.group.remove(card);
    card.material.map?.dispose();
    card.material.dispose();
  }

  initStrings() {
    // Thin coloured strings for every tag (default view).
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(0), 3));
    this.links = [];
    this.lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: STRING_OPACITY, depthWrite: false, blending: STRING_BLENDING }));
    this.lines.frustumCulled = false;
    this.group.add(this.lines);

  }

  initEvents() {
    const el = this.renderer.domElement;
    const setMouse = (e) => {
      const r = el.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointer = [e.clientX, e.clientY];
      this.mouseInside = true;
    };
    const pinchDistance = () => {
      const [a, b] = [...this.pointers.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    };

    // Scroll rotates (up/down tilts, left/right turns). Pinch or Ctrl/Cmd + scroll zooms.
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.interrupt();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) {
        this.zoomBy(Math.exp(clamp(dy, -25, 25) * 0.01));
        return;
      }
      this.spin.yaw -= dx * 0.0025;
      this.spin.pitch -= dy * 0.0025;
    }, { passive: false });

    el.addEventListener('pointerdown', (e) => {
      setMouse(e);
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.interrupt();
      if (this.pointers.size === 1) {
        this.drag = { x: e.clientX, y: e.clientY, moved: 0, button: e.button };
      } else {
        this.drag = null;
        this.pinch = pinchDistance();
      }
    });
    el.addEventListener('pointermove', (e) => {
      setMouse(e);
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pointers.size === 2 && this.pinch) {
        const d = pinchDistance();
        this.zoomBy(this.pinch / d);
        this.pinch = d;
        return;
      }
      if (this.drag) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        this.spin.yaw += dx * 0.006;
        this.spin.pitch += dy * 0.006;
        this.lastActive = performance.now();
      }
    });
    const end = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      const click = this.drag && e.type === 'pointerup' && this.drag.moved < 6 && this.drag.button === 0;
      this.drag = null;
      this.pinch = null;
      if (!click) return;
      const index = this.pick();
      if (index >= 0) this.select(index);
      else this.clearSelection(false);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => {
      this.mouseInside = false;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]') || e.target?.closest?.('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (key === 'escape') this.escape();
      else if (key === '+' || key === '=') this.zoomBy(0.8);
      else if (key === '-' || key === '_') this.zoomBy(1.25);
      else if (key.startsWith('arrow')) {
        e.preventDefault();
        this.interrupt();
        this.keys.add(key);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // ---------- public API (used by main.js / ui.js) ----------

  // The ideas and their resting positions in the cloud (one [x, y, z] each). Call again after ideas are
  // added or deleted: existing cards stay where they are, new ones fly out from the centre, deleted ones go.
  setIdeas(ideas, basePos) {
    const sameIds = ideas.length === this.insights.length && ideas.every((d, i) => d.id === this.insights[i].id);
    if (sameIds) {
      ideas.forEach((idea, i) => {
        const previous = this.insights[i];
        if (!hasPhoto(idea) && (idea.body || idea.title) !== (previous.body || previous.title)) {
          const texture = this.cards[i].material.map;
          texture.image = nodeArt(idea);
          texture.needsUpdate = true;
        }
      });
      this.insights = ideas;
      return;
    }
    const oldIndex = new Map(this.insights.map((d, i) => [d.id, i]));
    const oldCur = this.cur;
    const selectedId = this.selected >= 0 ? this.insights[this.selected].id : null;
    if (this.hovered >= 0) this.onHover(null);
    this.hovered = -1;

    const cards = new Map();
    const cur = new Float32Array(ideas.length * 3);
    this.cards = ideas.map((d, i) => {
      const card = this.cardById.get(d.id) || this.makeCard(d);
      card.userData.index = i;
      cards.set(d.id, card);
      const was = oldIndex.get(d.id);
      if (was !== undefined) cur.set(oldCur.subarray(was * 3, was * 3 + 3), i * 3);
      else cur.set(basePos[i].map((v) => v * 0.05), i * 3); // new: starts near the centre
      return card;
    });
    for (const [id, card] of this.cardById) if (!cards.has(id)) this.disposeCard(card);
    this.cardById = cards;

    // Indices change, so anything that refers to ideas by index is remapped or cleared here.
    // main.js calls setStrings() (and setQuery() during a search) right after this.
    const newIndex = new Map(ideas.map((d, i) => [d.id, i]));
    if (this.query) {
      const members = this.query.members.map((i) => newIndex.get(this.insights[i].id)).filter((i) => i !== undefined);
      this.query = members.length ? { ...this.query, members } : null;
    }
    this.insights = ideas;
    this.base = basePos;
    this.baseOuter = basePos.reduce((m, p) => Math.max(m, Math.hypot(p[0], p[1], p[2])), 0);
    this.tagsByIndex = ideas.map(() => []);
    this.tagStrings = [];
    this.lineStrings = [];
    this.lit = null;
    this.rebuildLines();

    const layout = this.query ? focusLayout(basePos, this.query.members) : { pos: basePos, radius: 0, outer: 0 };
    this.queryRadius = layout.radius;
    this.queryOuter = layout.outer;
    this.cur = cur;
    this.from = cur.slice();
    this.to = layout.pos;
    this.morph = { t: 0, dur: 0.9, fade: false };

    const keep = selectedId && newIndex.has(selectedId) ? newIndex.get(selectedId) : -1;
    this.selected = keep;
    if (selectedId && keep < 0) this.onSelect(null, -1); // the open idea was deleted
    this.cards.forEach((_, i) => this.setScale(i));
    this.applyPositions();
    this.refreshStyles();
  }

  // Index of an idea by id (or -1).
  indexOf(id) {
    return this.insights.findIndex((d) => d.id === id);
  }

  // The default strings: one per tag, members in date order. Called again whenever tags change.
  setStrings(tagStrings) {
    this.tagStrings = tagStrings;
    this.tagsByIndex = this.insights.map(() => []);
    tagStrings.forEach((s) => s.members.forEach((i) => this.tagsByIndex[i].push(s.key)));
    if (this.preview && !tagStrings.some((s) => s.key === this.preview)) this.preview = null;

    if (!this.query) {
      this.lineStrings = tagStrings;
      this.rebuildLines();
    }
    this.cards.forEach((_, i) => this.setScale(i));
    this.applyPositions();
    this.refreshStyles();
  }

  // Reform around a search ({ kind, key, label, color, members }) or back to the full cloud (null).
  setQuery(query, { keepCamera = false } = {}) {
    const signature = (q) => (q && q.members.length ? `${q.kind}:${q.key}:${q.members.join(',')}` : '');
    const stringsReady = this.query ? this.lineStrings[0] === this.query : !this.queryLabel;
    if (keepCamera && stringsReady && signature(query) === signature(this.query)) return;
    this.query = query && query.members.length ? query : null;
    if (this.selected >= 0 && !keepCamera && !(this.query && this.query.members.includes(this.selected))) {
      this.clearSelection(false);
    }

    const layout = this.query ? focusLayout(this.base, this.query.members) : { pos: this.base, radius: 0, outer: 0 };
    this.queryRadius = layout.radius;
    this.queryOuter = layout.outer;
    this.from = this.cur.slice();
    this.to = layout.pos;
    this.morph = { t: 0, dur: 1.3, fade: true };

    if (this.queryLabel) disposeSprite(this.queryLabel);
    this.queryLabel = null;
    if (this.query) {
      const n = this.query.members.length;
      const text = `${this.query.label} · ${n} idea${n === 1 ? '' : 's'}`;
      this.queryLabel = labelSprite(text, 0.034, { dot: this.query.color, border: this.query.color });
      this.queryLabel.material.depthTest = false;
      this.group.add(this.queryLabel);
    }

    this.lineStrings = this.query ? [this.query] : this.tagStrings;
    this.rebuildLines();
    this.refreshStyles();
    if (!keepCamera) this.recenter(1.3);
  }

  // Highlight one tag's string without reforming (hovering a tag in the legend).
  previewTag(key) {
    if (this.preview === key) return;
    this.preview = key;
    this.refreshStyles();
  }

  select(index) {
    if (!(index >= 0 && index < this.cards.length)) return;
    const previous = this.selected;
    this.selected = index;
    this.setScale(previous);
    this.setScale(index);
    this.refreshStyles();
    if (previous !== index) this.onSelect(this.insights[index], index);

  }

  clearSelection(recenter = false) {
    if (this.selected < 0) return false;
    const previous = this.selected;
    this.selected = -1;
    this.setScale(previous);
    this.refreshStyles();
    this.onSelect(null, -1);
    if (recenter) this.recenter();
    return true;
  }

  // Esc: first closes the open idea, then clears the search.
  escape() {
    if (!this.clearSelection() && this.query) this.onEscape();
  }

  zoomBy(factor) {
    this.interrupt();
    this.distGoal = clamp(this.distGoal * factor, MIN_DIST, MAX_DIST);
  }

  // Back to an upright view of the whole cloud, or of the search result.
  recenter(dur = 1.1) {
    // In a search, sit just outside the shell so the group fills the middle and the rest frames it.
    const dist = this.query ? clamp(this.queryOuter + 45, 40, HOME_DIST) : HOME_DIST;
    this.startFlight({ quat: new THREE.Quaternion(), groupPos: new THREE.Vector3(), target: new THREE.Vector3(), dist, dur });
  }

  // ---------- strings ----------

  segmentCount(string) {
    return (string === this.query ? string.members.length : Math.max(0, string.members.length - 1)) * SUB;
  }

  rebuildLines() {
    let segments = 0;
    for (const s of this.lineStrings) segments += this.segmentCount(s);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segments * 6), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segments * 6), 3));
    this.lines.geometry.dispose();
    this.lines.geometry = geometry;
    this.links = [];
    for (const string of this.lineStrings) {
      const hub = string === this.query;
      for (let j = hub ? 0 : 1; j < string.members.length; j++) {
        const start = hub ? this.queryLabel.position : this.cards[string.members[j - 1]].position;
        this.links.push({ start, end: this.cards[string.members[j]].position, hub });
      }
    }
  }

  writeLines() {
    const arr = this.lines.geometry.attributes.position.array;
    const bend = new THREE.Vector3(), point = new THREE.Vector3();
    let offset = 0;
    for (const { start, end, hub } of this.links) {
      // Bow the chord slightly outward while letting long threads pass through the core.
      bend.addVectors(start, end).multiplyScalar(.09);
      point.copy(start);
      for (let k = 1; k <= SUB; k++, offset += 6) {
        point.toArray(arr, offset);
        const t = k / SUB;
        if (hub) {
          // Sweep outward from the search term to each match on its shell.
          point.copy(end).applyAxisAngle(WEB_AXIS, .72 * (1 - t)).multiplyScalar(t);
        } else {
          point.lerpVectors(start, end, t).addScaledVector(bend, 4 * t * (1 - t));
        }
        point.toArray(arr, offset + 3);
      }
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }

  syncTagLabels() {
    const wanted = new Set();
    for (const s of this.tagStrings) {
      const id = `${s.key}|${s.name}|${s.color}`;
      wanted.add(id);
      if (!this.tagLabels.has(id)) {
        const label = labelSprite(s.name, 0.028, { dot: s.color, border: s.color, px: 40 });
        this.group.add(label);
        this.tagLabels.set(id, label);
      }
      s.label = this.tagLabels.get(id);
    }
    for (const [id, label] of this.tagLabels) {
      if (wanted.has(id)) continue;
      disposeSprite(label);
      this.tagLabels.delete(id);
    }
  }

  // ---------- per-frame updates ----------

  applyPositions() {
    const k = this.morph ? ease(this.morph.t) : 1;
    const fadeK = this.morph && this.morph.fade ? k : 1;
    const n = this.insights.length;
    for (let i = 0; i < n; i++) {
      const to = this.to[i];
      for (let c = 0; c < 3; c++) this.cur[i * 3 + c] = this.from[i * 3 + c] + (to[c] - this.from[i * 3 + c]) * k;
      this.cards[i].position.fromArray(this.cur, i * 3);
    }
    if (!this.morph) this.from = this.cur.slice();

    // Strings fade in as the cloud settles into its new shape.
    this.lines.material.opacity = (this.query ? FOCUSED_STRING_OPACITY : STRING_OPACITY) * fadeK;
    if (this.queryLabel) this.queryLabel.material.opacity = fadeK;
  }

  floatCards(seconds) {
    const moving = !this.reducedMotion.matches;
    for (const [i, card] of this.cards.entries()) {
      const { phase, rate } = card.userData.motion;
      const t = seconds * rate;
      card.position.fromArray(this.cur, i * 3);
      if (moving) {
        card.position.x += .35 * Math.cos(t * .8 + phase);
        card.position.y += .8 * Math.sin(t + phase);
        card.position.z += .45 * Math.cos(t + phase);
      }
    }
    this.writeLines();
    for (const s of this.tagStrings) {
      if (!s.label || !s.members.length) continue;
      const i = s.members[0];
      s.label.position.copy(this.cards[i].position);
      s.label.position.y += 5;
    }
  }

  // Which tags are highlighted: the selected idea's tags, or the tag hovered in the legend.
  focusKeys() {
    if (this.query) return null;
    if (this.preview) return new Set([this.preview]);
    return null;
  }

  refreshStyles() {
    const keys = this.focusKeys();
    let lit = null;
    if (this.query) {
      lit = new Set(this.query.members);
    } else if (keys) {
      lit = new Set();
      this.tagStrings.forEach((s) => {
        if (keys.has(s.key)) s.members.forEach((i) => lit.add(i));
      });
    }
    if (lit && this.selected >= 0) lit.add(this.selected);
    this.lit = lit;
    // Highlighted cards are drawn after (on top of) dimmed ones, and dimmed cards don't block them,
    // so the search group stays readable even with the rest of the cloud right around it.
    this.cards.forEach((card, i) => {
      const on = !lit || lit.has(i);
      card.material.opacity = on ? (placement[slotOf(this.insights[i])]?.[6] ?? 1) : 0.2;
      card.material.depthWrite = on;
      card.renderOrder = lit && on ? 1 : 0;
    });

    const colors = this.lines.geometry.attributes.color.array;
    const c = new THREE.Color();
    let o = 0;
    for (const s of this.lineStrings) {
      const vertices = this.segmentCount(s) * 2;
      c.set(s.color);
      if (keys && !keys.has(s.key)) c.lerp(this.bg, 0.9);
      for (let v = 0; v < vertices; v++, o += 3) c.toArray(colors, o);
    }
    this.lines.geometry.attributes.color.needsUpdate = true;

    for (const s of this.tagStrings) {
      if (!s.label) continue;
      s.label.visible = !this.query && (!keys || keys.has(s.key));
    }
  }

  setScale(index) {
    if (index < 0) return;
    const tags = Math.min(3, this.tagsByIndex[index].length);
    const s = (CARD + TAG_GROWTH * tags) * (index === this.hovered || index === this.selected ? 1.4 : 1);
    const pose = placement[slotOf(this.insights[index])];
    const factor = 2 * HOME_DIST * Math.tan(THREE.MathUtils.degToRad(25)) / 900;
    const scale = .76 * (index === this.hovered ? 1.035 : 1);
    const size = pose ? [pose[2] * factor, pose[3] * factor] : [s, s * .88];
    this.cards[index].scale.set(size[0] * scale, size[1] * scale, 1);
  }

  pick() {
    if (!this.mouseInside) return -1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    // Highlighted cards are drawn on top, so they win the click even if a dimmed card is in front.
    if (this.lit) {
      const litHit = this.raycaster.intersectObjects([...this.lit].map((i) => this.cards[i]), false)[0];
      if (litHit) return litHit.object.userData.index;
    }
    const hit = this.raycaster.intersectObjects(this.cards, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  updateHover() {
    const busy = this.flight || (this.drag && this.drag.moved > 6) || this.pointers.size > 1;
    const index = busy ? -1 : this.pick();
    if (index !== this.hovered) {
      const previous = this.hovered;
      this.hovered = index;
      this.setScale(previous);
      this.setScale(index);
      this.renderer.domElement.style.cursor = index >= 0 ? 'pointer' : '';
      if (index < 0) this.onHover(null);
    }
    if (index >= 0) this.onHover(this.insights[index], this.pointer);
  }

  // ---------- camera and rotation ----------

  // Rotate the cloud about a point (the camera's focus), in screen terms: yaw turns, pitch tilts.
  rotateAbout(point, yaw, pitch) {
    const q = this.qa.setFromAxisAngle(Y_AXIS, yaw).multiply(this.qb.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
    this.group.position.sub(point).applyQuaternion(q).add(point);
    this.group.quaternion.premultiply(q);
  }

  applySpin(dt, now) {
    const step = 1.3 * dt;
    if (this.keys.has('arrowleft')) this.spin.yaw -= step;
    if (this.keys.has('arrowright')) this.spin.yaw += step;
    if (this.keys.has('arrowup')) this.spin.pitch -= step;
    if (this.keys.has('arrowdown')) this.spin.pitch += step;

    const k = 1 - Math.exp(-dt * 9);
    const yaw = this.spin.yaw * k;
    const pitch = this.spin.pitch * k;
    this.spin.yaw -= yaw;
    this.spin.pitch -= pitch;
    if (Math.abs(yaw) + Math.abs(pitch) > 1e-7) this.rotateAbout(this.target, yaw, pitch);
    if (!this.reducedMotion.matches && !this.pointers.size && !this.keys.size) {
      const resume = clamp((now - this.lastActive) / 1000, 0, 1);
      this.group.rotateOnWorldAxis(WEB_AXIS, WEB_TURN_RATE * dt * resume);
    }
  }

  interrupt() {
    if (this.flight) {
      this.flight = null;
      this.distGoal = this.dist;
    }
    this.lastActive = performance.now();
  }

  startFlight({ quat, groupPos, target, dist, dur = 1 }) {
    this.flight = {
      t: 0,
      dur,
      q0: this.group.quaternion.clone(),
      q1: (quat || this.group.quaternion).clone(),
      g0: this.group.position.clone(),
      g1: (groupPos || this.group.position).clone(),
      t0: this.target.clone(),
      t1: (target || this.target).clone(),
      d0: this.dist,
      d1: dist ?? this.dist,
    };
    this.spin.yaw = 0;
    this.spin.pitch = 0;
    this.lastActive = performance.now();
  }

  // Turn the cloud so the card faces the camera, then move in close.
  flyToCard(index) {
    this.group.updateMatrixWorld();
    const centre = this.group.position.clone();
    const v = this.cards[index].getWorldPosition(new THREE.Vector3()).sub(centre);
    const turn = new THREE.Quaternion();
    if (v.lengthSq() > 1e-6) {
      // In a search, only turn sideways so the spiral stays upright.
      if (this.query) turn.setFromAxisAngle(Y_AXIS, -Math.atan2(v.x, v.z));
      else turn.setFromUnitVectors(v.clone().normalize(), Z_AXIS);
    }
    // Stop just outside the cloud so no other card sits between the camera and this one.
    const outer = this.query ? this.queryOuter : this.baseOuter;
    const dist = Math.max(34, outer + 18 - v.length());
    const end = v.applyQuaternion(turn).add(centre);
    this.startFlight({ quat: turn.clone().multiply(this.group.quaternion), target: end, dist, dur: 0.9 });
  }

  advanceFlight(dt) {
    const f = this.flight;
    f.t = Math.min(1, f.t + dt / f.dur);
    const k = ease(f.t);
    this.group.quaternion.slerpQuaternions(f.q0, f.q1, k);
    this.group.position.lerpVectors(f.g0, f.g1, k);
    this.target.lerpVectors(f.t0, f.t1, k);
    this.dist = f.d0 + (f.d1 - f.d0) * k;
    this.distGoal = this.dist;
    if (f.t >= 1) this.flight = null;
  }

  tick() {
    const now = performance.now();
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.morph) {
      this.morph.t = this.reducedMotion.matches ? 1 : Math.min(1, this.morph.t + dt / this.morph.dur);
      const done = this.morph.t >= 1;
      if (done) this.morph = null;
      this.applyPositions();
    }

    if (this.flight) this.advanceFlight(dt);
    else {
      this.applySpin(dt, now);
      this.dist += (this.distGoal - this.dist) * (1 - Math.exp(-dt * 10));
    }

    this.camera.position.set(this.target.x, this.target.y, this.target.z + this.dist);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    const radius = this.query ? this.queryRadius : GLOBE_RADIUS;
    this.scene.fog.near = this.dist - radius * .15;
    this.scene.fog.far = this.dist + radius * 1.9;
    this.floatCards(now / 1000);
    this.scene.updateMatrixWorld();

    this.updateHover();
    this.renderer.render(this.scene, this.camera);
    this.reportBackdrop();
  }

  // The background dots sit on a plane behind the cloud, fixed in the world: zooming moves the camera towards
  // it (the dots spread out, a little less than the cards, since they're further away) and flying sideways
  // slides it. Turning the web doesn't move it, like turning an object in front of a wall.
  reportBackdrop() {
    const point = this.backdropPoint.set(0, 0, -BACKDROP_DEPTH).project(this.camera);
    const zoom = (HOME_DIST + BACKDROP_DEPTH) / Math.max(1, this.camera.position.z + BACKDROP_DEPTH);
    this.onView({
      x: (point.x + 1) / 2 * this.container.clientWidth,
      y: (1 - point.y) / 2 * this.container.clientHeight,
      zoom,
    });
  }
}
