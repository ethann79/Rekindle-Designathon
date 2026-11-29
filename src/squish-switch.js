// SquishSwitch from React Bits (reactbits.dev), rewritten without React or the motion library so it runs
// in this no-build app. The thumb settles on a spring, stretches along its path while it moves fast (and
// narrows to keep its area), swells a little on hover, and can be tapped, dragged past the middle, or
// toggled from the keyboard.
//
//   const toggle = new SquishSwitch({ checked: true, label: 'Demo', onChange: on => … });
//   parent.append(toggle.element);
//   toggle.setChecked(false); // from code: moves without calling onChange

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const FLOW_SPRING = { stiffness: 320, damping: 40, mass: 0.6 }; // smooths the thumb's speed into a stretch
const SWELL_SPRING = { stiffness: 520, damping: 34, mass: 0.6 };
const MAX_STRETCH = 0.4;
const STRETCH_SPEED = 600;
const TAP_SLOP = { fine: 4, coarse: 8 };
let count = 0;

// One step of a damped spring (semi-implicit Euler), small enough steps to stay stable.
function stepSpring(state, target, { stiffness, damping, mass }, dt) {
  const accel = (stiffness * (target - state.value) - damping * state.velocity) / mass;
  state.velocity += accel * dt;
  state.value += state.velocity * dt;
}

export class SquishSwitch {
  constructor({
    checked = false, onChange, label = '', ariaLabel, id,
    trackColor = '#27272a', trackOnColor = '#f5f5f5', thumbColor = '', thumbOnColor = '',
    width = 76, height = 38, radius = 19, speed = 50, stretch = 36, hoverScale = 1.035, colorDuration = 320,
  } = {}) {
    this.on = checked;
    this.onChange = onChange;
    this.hoverScale = hoverScale;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const inset = Math.max(3, Math.round(height * 0.11));
    const thumb = height - inset * 2;
    this.min = inset;
    this.max = width - inset - thumb;
    this.mid = (this.min + this.max) / 2;
    const trackRadius = Math.min(radius, height / 2);
    this.gain = clamp(stretch, 0, 100) / 100;
    this.settle = { stiffness: 170 - (50 - clamp(speed, 0, 100)) * 1.1, damping: 21.5, mass: 0.9 };

    const root = document.createElement('span');
    root.className = 'squish-switch-root';
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id || `squish-switch-${++count}`;
    button.className = 'squish-switch';
    button.setAttribute('role', 'switch');
    if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
    Object.entries({
      '--ss-w': `${width}px`, '--ss-h': `${height}px`, '--ss-inset': `${inset}px`, '--ss-thumb': `${thumb}px`,
      '--ss-r': `${trackRadius}px`, '--ss-thumb-r': `${Math.max(2, trackRadius - inset)}px`,
      '--ss-track': trackColor, '--ss-track-on': trackOnColor,
      '--ss-thumb-color': thumbColor || `color-mix(in srgb, ${trackOnColor} 19%, ${trackColor})`,
      '--ss-thumb-on': thumbOnColor || trackColor, '--ss-fade': `${colorDuration}ms`,
    }).forEach(([name, value]) => button.style.setProperty(name, value));
    const track = document.createElement('span');
    track.className = 'squish-switch__track';
    const knob = document.createElement('span');
    knob.className = 'squish-switch__thumb';
    knob.setAttribute('aria-hidden', 'true');
    track.append(knob);
    button.append(track);
    root.append(button);
    if (label) {
      const text = document.createElement('label');
      text.htmlFor = button.id;
      text.className = 'squish-switch__label';
      text.textContent = label;
      root.append(text);
    }
    Object.assign(this, { element: root, button, track, knob });

    this.x = { value: checked ? this.max : this.min, velocity: 0 };
    this.flow = { value: 0, velocity: 0 };
    this.swell = { value: 1, velocity: 0, target: 1 };
    this.grip = null;
    this.skipClick = false;
    this.frame = 0;
    this.render();

    button.addEventListener('pointerdown', e => this.down(e));
    button.addEventListener('pointermove', e => this.move(e));
    button.addEventListener('pointerup', e => this.up(e, false));
    button.addEventListener('pointercancel', e => this.up(e, true));
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') this.setSwell(this.hoverScale);
    });
    button.addEventListener('pointerleave', () => this.setSwell(1));
    button.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.grip) {
        e.stopPropagation();
        this.up({ pointerId: this.grip.id }, true);
      }
    });
    button.addEventListener('click', () => {
      if (this.skipClick) {
        this.skipClick = false;
        return;
      }
      this.commit(!this.on);
    });
  }

  get checked() { return this.on; }

  // Change the state from code: the thumb moves, onChange is not called.
  setChecked(on) {
    if (on === this.on) return;
    this.on = on;
    this.render();
    this.wake();
  }

  commit(next) {
    if (next === this.on) return;
    this.on = next;
    this.render();
    this.wake();
    this.onChange?.(next);
  }

  setSwell(value) {
    this.swell.target = value;
    this.wake();
  }

  localX(clientX) {
    const rect = this.track.getBoundingClientRect();
    const scale = rect.width / (this.track.offsetWidth || rect.width) || 1;
    return (clientX - rect.left) / scale;
  }

  down(e) {
    if (this.grip || e.button !== 0) return;
    this.grip = { id: e.pointerId, grab: null, moved: false, startX: e.clientX, onAtPress: this.on,
      slop: e.pointerType === 'touch' ? TAP_SLOP.coarse : TAP_SLOP.fine };
    try { this.button.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    this.button.dataset.held = '';
  }

  move(e) {
    const g = this.grip;
    if (!g || g.id !== e.pointerId) return;
    const lx = this.localX(e.clientX);
    if (g.grab === null) {
      g.grab = lx - this.x.value;
      return;
    }
    if (!g.moved && Math.abs(e.clientX - g.startX) > g.slop) g.moved = true;
    if (!g.moved) return;
    const nx = clamp(lx - g.grab, this.min, this.max);
    this.x.velocity = (nx - this.x.value) / (1 / 60);
    this.x.value = nx;
    this.wake();
    this.commit(nx > this.mid);
  }

  up(e, cancelled) {
    const g = this.grip;
    if (!g || g.id !== e.pointerId) return;
    this.grip = null;
    try { this.button.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    delete this.button.dataset.held;
    if (cancelled) this.commit(g.onAtPress);
    else if (!g.moved) this.commit(!this.on);
    this.skipClick = true;
    setTimeout(() => { this.skipClick = false; }, 0);
    this.wake();
  }

  wake() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(now => this.tick(now));
  }

  tick(now) {
    this.frame = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const reduce = this.reduce.matches;
    const target = this.on ? this.max : this.min;
    if (reduce) {
      Object.assign(this.x, { value: this.grip ? this.x.value : target, velocity: 0 });
      Object.assign(this.flow, { value: 0, velocity: 0 });
      Object.assign(this.swell, { value: this.swell.target, velocity: 0 });
    } else {
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      for (let i = 0; i < steps; i++) {
        const h = dt / steps;
        const before = this.x.value;
        if (!this.grip) stepSpring(this.x, target, this.settle, h);
        const speed = this.grip ? this.x.velocity : (this.x.value - before) / h;
        stepSpring(this.flow, speed, FLOW_SPRING, h);
        stepSpring(this.swell, this.swell.target, SWELL_SPRING, h);
      }
      if (this.grip) this.x.velocity *= 0.8; // a held thumb's speed fades when the pointer stops
    }
    this.render();
    const resting = Math.abs(this.x.value - target) < 0.01 && Math.abs(this.x.velocity) < 0.5
      && Math.abs(this.flow.value) < 1 && Math.abs(this.swell.value - this.swell.target) < 0.001
      && Math.abs(this.swell.velocity) < 0.01;
    if (!resting || this.grip) this.wake();
  }

  render() {
    const stretchOf = v => 1 + Math.min(MAX_STRETCH, Math.abs(v) / STRETCH_SPEED) * (this.reduce.matches ? 0 : this.gain);
    const s = stretchOf(this.flow.value);
    const h = this.swell.value;
    this.knob.style.transform = `translateX(${this.x.value}px) scale(${s * h}, ${h / s})`;
    this.button.setAttribute('aria-checked', String(this.on));
    if (this.on) this.button.dataset.on = '';
    else delete this.button.dataset.on;
  }
}
