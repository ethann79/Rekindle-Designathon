// Card positions: the default cloud and the search reform. Pure functions (no three.js), so they can
// be tested in Node. Each returns one [x, y, z] per insight, in the same order as the insights array.

import { mulberry32 } from './random.js';

// "Cloud" view: ideas scattered through a sphere. On purpose this does NOT group ideas by tag.
// A minimum gap keeps cards from overlapping (clean), and a very light pull along each tag's string
// stops strings from always spanning the whole cloud, while it still looks messy.
// Positions come from the sample tags, so they stay put when tags are edited later.
export function cloudLayout(insights, { seed = 5, radius = 62, minGap = 13, pull = 0.01, rest = 34, iterations = 120 } = {}) {
  const rand = mulberry32(seed);
  const pos = insights.map(() => {
    let x;
    let y;
    let z;
    do {
      x = rand() * 2 - 1;
      y = rand() * 2 - 1;
      z = rand() * 2 - 1;
    } while (x * x + y * y + z * z > 1);
    return [x * radius, y * radius, z * radius];
  });

  // Neighbouring ideas on each tag's string (oldest to newest).
  const byTag = new Map();
  insights.forEach((d, k) => {
    for (const t of d.tags || []) {
      const key = t.trim().toLocaleLowerCase();
      if (!byTag.has(key)) byTag.set(key, []);
      byTag.get(key).push(k);
    }
  });
  const pairs = [];
  for (const list of byTag.values()) {
    list.sort((a, b) => (insights[a].date < insights[b].date ? -1 : insights[a].date > insights[b].date ? 1 : 0));
    for (let k = 1; k < list.length; k++) pairs.push([list[k - 1], list[k]]);
  }

  const n = insights.length;
  for (let it = 0; it < iterations; it++) {
    for (const [a, b] of pairs) {
      const dx = pos[b][0] - pos[a][0];
      const dy = pos[b][1] - pos[a][1];
      const dz = pos[b][2] - pos[a][2];
      const d = Math.hypot(dx, dy, dz) + 1e-6;
      if (d <= rest) continue;
      const f = (pull * (d - rest)) / d;
      pos[a][0] += dx * f; pos[a][1] += dy * f; pos[a][2] += dz * f;
      pos[b][0] -= dx * f; pos[b][1] -= dy * f; pos[b][2] -= dz * f;
    }
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const dx = pos[b][0] - pos[a][0];
        const dy = pos[b][1] - pos[a][1];
        const dz = pos[b][2] - pos[a][2];
        const d = Math.hypot(dx, dy, dz) + 1e-6;
        if (d >= minGap) continue;
        const f = (minGap - d) / d / 2;
        pos[a][0] -= dx * f; pos[a][1] -= dy * f; pos[a][2] -= dz * f;
        pos[b][0] += dx * f; pos[b][1] += dy * f; pos[b][2] += dz * f;
      }
    }
    for (const p of pos) {
      const r = Math.hypot(p[0], p[1], p[2]);
      if (r > radius) {
        p[0] *= radius / r; p[1] *= radius / r; p[2] *= radius / r;
      }
    }
  }
  return pos;
}

// Search view: the matching ideas (in string order) wind up a small sphere in the centre, oldest at the
// bottom and newest at the top, so the string reads as a neat spiral. Everything else moves out to a loose
// shell in the same direction it was before, far enough that it never blocks the camera.
export function focusLayout(base, members, { spacing = 12.5, shell = 150 } = {}) {
  const n = members.length;
  const radius = Math.max(7, (spacing * Math.sqrt(n)) / 2.6);
  const turns = Math.max(1, n / 4.5);
  const inGroup = new Set(members);
  const pos = base.map((p, k) => {
    if (inGroup.has(k)) return null;
    const len = Math.hypot(p[0], p[1], p[2]);
    if (len < 1e-6) return [0, 0, shell];
    const scale = (shell + len * 0.8) / len;
    return [p[0] * scale, p[1] * scale, p[2] * scale];
  });
  members.forEach((k, j) => {
    const t = n === 1 ? 0.5 : j / (n - 1);
    const y = (2 * t - 1) * 0.85;
    const ring = Math.sqrt(1 - y * y);
    const angle = t * turns * Math.PI * 2;
    pos[k] = [Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius];
  });
  return { pos, radius };
}
