// Node positions for the two views. Pure functions (no three.js), so they can be tested in Node.
// Each returns one [x, y, z] per graph node, in the same order as graph.nodes.

import { mulberry32 } from './random.js';

// "Ideas" view: a small 3D force-directed layout. Big ideas push apart, insights hang around their hub.
export function graphLayout(nodes, edges, { seed = 7, iterations = 420 } = {}) {
  const rand = mulberry32(seed);
  const n = nodes.length;

  // Start each big idea on a sphere, and each insight near its big idea.
  const hubs = nodes.filter((nd) => nd.kind === 'hub');
  const start = new Map();
  hubs.forEach((h, k) => {
    const y = 1 - (2 * (k + 0.5)) / hubs.length;
    const r = Math.sqrt(1 - y * y);
    const theta = k * Math.PI * (3 - Math.sqrt(5));
    start.set(h.cluster, [Math.cos(theta) * r * 60, y * 45, Math.sin(theta) * r * 60]);
  });
  const pos = nodes.map((nd) => {
    const [x, y, z] = start.get(nd.cluster);
    const jitter = nd.kind === 'hub' ? 0 : 20;
    return [x + (rand() - 0.5) * jitter, y + (rand() - 0.5) * jitter, z + (rand() - 0.5) * jitter];
  });

  const rest = { cluster: 15, linked: 30, suggested: 40 };
  const stiffness = { cluster: 0.09, linked: 0.03, suggested: 0.012 };
  const move = nodes.map(() => [0, 0, 0]);

  for (let it = 0; it < iterations; it++) {
    const cool = 1 - it / iterations;
    for (const m of move) m[0] = m[1] = m[2] = 0;

    // Everything repels everything; hubs repel each other harder so big ideas stay apart.
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const dx = pos[a][0] - pos[b][0];
        const dy = pos[a][1] - pos[b][1];
        const dz = pos[a][2] - pos[b][2];
        const d2 = dx * dx + dy * dy + dz * dz + 0.01;
        const d = Math.sqrt(d2);
        const strength = nodes[a].kind === 'hub' && nodes[b].kind === 'hub' ? 1400 : 70;
        const f = strength / d2 / d;
        move[a][0] += dx * f; move[a][1] += dy * f; move[a][2] += dz * f;
        move[b][0] -= dx * f; move[b][1] -= dy * f; move[b][2] -= dz * f;
      }
    }

    // Edges behave like springs.
    for (const e of edges) {
      const p = pos[e.a];
      const q = pos[e.b];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const dz = q[2] - p[2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.001;
      const f = ((d - rest[e.kind]) * stiffness[e.kind]) / d;
      move[e.a][0] += dx * f; move[e.a][1] += dy * f; move[e.a][2] += dz * f;
      move[e.b][0] -= dx * f; move[e.b][1] -= dy * f; move[e.b][2] -= dz * f;
    }

    // A weak pull to the centre, then apply with a step limit that cools down.
    const maxStep = 0.3 + 4 * cool;
    for (let a = 0; a < n; a++) {
      const m = move[a];
      m[0] -= pos[a][0] * 0.003; m[1] -= pos[a][1] * 0.003; m[2] -= pos[a][2] * 0.003;
      const len = Math.hypot(m[0], m[1], m[2]);
      const s = len > maxStep ? maxStep / len : 1;
      pos[a][0] += m[0] * s; pos[a][1] += m[1] * s; pos[a][2] += m[2] * s;
    }
  }

  // Centre the result on the origin.
  const c = [0, 0, 0];
  pos.forEach((p) => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; });
  return pos.map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
}

// "Places x time" view (the tesseract idea): every place is a pillar on a ring,
// and an insight sits on its place's pillar at a height set by when it was captured.
export function placeLayout(nodes, places, { seed = 11, radius = 72, height = 90 } = {}) {
  const rand = mulberry32(seed);
  const anchors = new Map(
    places.map((p, k) => {
      // Offset by half a step so no pillar sits right in front of the time axis.
      const angle = ((k + 0.5) / places.length) * Math.PI * 2 - Math.PI / 2;
      return [p.id, [Math.cos(angle) * radius, Math.sin(angle) * radius]];
    }),
  );
  const times = nodes.filter((nd) => nd.kind === 'insight').map((nd) => Date.parse(nd.data.date));
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const bottom = -height / 2;
  const top = height / 2;

  const pos = nodes.map((nd) => {
    if (nd.kind === 'hub') return [0, 0, 0]; // hubs shrink away in this view
    const anchor = anchors.get(nd.data.place);
    if (!anchor) throw new Error(`Unknown place "${nd.data.place}" on ${nd.id}`);
    const u = (Date.parse(nd.data.date) - t0) / (t1 - t0 || 1);
    const angle = rand() * Math.PI * 2;
    const r = 2.5 + rand() * 4.5;
    return [anchor[0] + Math.cos(angle) * r, bottom + u * height, anchor[1] + Math.sin(angle) * r];
  });

  return { pos, anchors, t0, t1, bottom, top };
}

// In the places view, insights captured at the same place are threaded together in date order.
export function placeThreads(nodes) {
  const byPlace = new Map();
  nodes.forEach((nd, k) => {
    if (nd.kind !== 'insight') return;
    if (!byPlace.has(nd.data.place)) byPlace.set(nd.data.place, []);
    byPlace.get(nd.data.place).push(k);
  });
  const threads = [];
  for (const list of byPlace.values()) {
    list.sort((a, b) => Date.parse(nodes[a].data.date) - Date.parse(nodes[b].data.date));
    for (let k = 1; k < list.length; k++) threads.push({ a: list[k - 1], b: list[k], kind: 'thread' });
  }
  return threads;
}
