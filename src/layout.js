// Card positions: the default cloud and the search reform. Pure functions (no three.js), so they can
// be tested in Node. Each returns one [x, y, z] per insight, in the same order as the insights array.

import { mulberry32 } from './random.js';

export const GLOBE_RADIUS = 46;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// Stagger distance independently of angle so the web has a core as well as an outer edge.
export function cloudPoint(index, count, radius, innerFraction = .2) {
  const z = (2 * index + 1) / count - 1;
  const ring = Math.sqrt(1 - z * z);
  const angle = index * GOLDEN_ANGLE + 0.4;
  const depth = (0.63 + index * Math.SQRT2) % 1;
  const r = radius * (innerFraction + (1 - innerFraction) * depth);
  return [Math.cos(angle) * ring * r, Math.sin(angle) * ring * r, z * r];
}

// Nudges points apart until every pair is at least minGap apart (staying inside the globe). Spreading by
// distance from the centre packs the middle much tighter than the edge, since there's less room there;
// this gives the cards in the middle room to breathe while barely moving the rest.
export function spreadOut(points, { minGap = 14, radius = GLOBE_RADIUS, iterations = 80 } = {}) {
  const pos = points.map(p => p.slice());
  for (let it = 0; it < iterations; it++) {
    for (let a = 0; a < pos.length; a++) {
      for (let b = a + 1; b < pos.length; b++) {
        const dx = pos[b][0] - pos[a][0];
        const dy = pos[b][1] - pos[a][1];
        const dz = pos[b][2] - pos[a][2];
        const d = Math.hypot(dx, dy, dz) || 1e-6;
        if (d >= minGap) continue;
        const f = (minGap - d) / d / 2;
        pos[a][0] -= dx * f; pos[a][1] -= dy * f; pos[a][2] -= dz * f;
        pos[b][0] += dx * f; pos[b][1] += dy * f; pos[b][2] += dz * f;
      }
    }
    for (const p of pos) {
      const r = Math.hypot(p[0], p[1], p[2]);
      if (r > radius) for (let c = 0; c < 3; c++) p[c] *= radius / r;
    }
  }
  return pos;
}

export function withinGlobe(position) {
  const length = Math.hypot(...position);
  return length > GLOBE_RADIUS ? position.map(v => v * GLOBE_RADIUS / length) : position;
}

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

// Arrange matches on a small sphere around the search term. Other ideas move to a loose
// outer shell, keeping their original directions. The radii are used to frame the camera.
export function focusLayout(base, members, { spacing = 12.5, gap = 9, depth = 0.45, minGap = 10, iterations = 40 } = {}) {
  const n = members.length;
  const radius = Math.max(7, (spacing * Math.sqrt(n)) / 2.6);
  const inner = radius + gap;
  const inGroup = new Set(members);
  const others = [];

  const pos = base.map((p, k) => {
    if (inGroup.has(k)) return null;
    others.push(k);
    const len = Math.hypot(p[0], p[1], p[2]);
    const dir = len < 1e-6 ? [0, 0, 1] : [p[0] / len, p[1] / len, p[2] / len];
    const r = inner + len * depth;
    return [dir[0] * r, dir[1] * r, dir[2] * r];
  });

  // Squeezing the cloud inwards can stack cards, so spread the shell out again, never into the group.
  for (let it = 0; it < iterations; it++) {
    for (let a = 0; a < others.length; a++) {
      for (let b = a + 1; b < others.length; b++) {
        const p = pos[others[a]];
        const q = pos[others[b]];
        let dx = q[0] - p[0];
        let dy = q[1] - p[1];
        let dz = q[2] - p[2];
        let d = Math.hypot(dx, dy, dz);
        if (d >= minGap) continue;
        if (d < 1e-6) {
          dx = 1; dy = 0; dz = 0; d = 1;
        }
        const f = (minGap - d) / d / 2;
        p[0] -= dx * f; p[1] -= dy * f; p[2] -= dz * f;
        q[0] += dx * f; q[1] += dy * f; q[2] += dz * f;
      }
    }
    for (const k of others) {
      const p = pos[k];
      const r = Math.hypot(p[0], p[1], p[2]);
      if (r < inner) {
        p[0] *= inner / r; p[1] *= inner / r; p[2] *= inner / r;
      }
    }
  }

  members.forEach((k, j) => {
    pos[k] = cloudPoint(j, n, radius, .65);
  });

  let outer = inner;
  for (const k of others) outer = Math.max(outer, Math.hypot(pos[k][0], pos[k][1], pos[k][2]));
  return { pos, radius, outer };
}

// Where a newly added idea should float: somewhere with room around it, leaning towards ideas that share
// its tags (so its strings stay short-ish), without regrouping anything that's already there.
// A small collection stays compact near the middle and grows outward as ideas are added, up to the globe.
export const growingRadius = (count) => Math.min(GLOBE_RADIUS, 14 + 4.5 * Math.sqrt(count + 1));

export function placeNewIdea(existing, mates, { seed = 1, radius = growingRadius(existing.length), minGap = 14, tries = 90 } = {}) {
  const rand = mulberry32(seed);
  let target = null;
  if (mates.length) {
    target = [0, 0, 0];
    for (const m of mates) for (let c = 0; c < 3; c++) target[c] += m[c] / mates.length;
  }
  let best = [0, 0, 0];
  let bestScore = -Infinity;
  for (let t = 0; t < tries; t++) {
    let x;
    let y;
    let z;
    do {
      x = rand() * 2 - 1;
      y = rand() * 2 - 1;
      z = rand() * 2 - 1;
    } while (x * x + y * y + z * z > 1);
    const p = [x * radius, y * radius, z * radius];
    let nearest = Infinity;
    for (const q of existing) nearest = Math.min(nearest, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    const room = Math.min(nearest, minGap * 1.5); // enough room matters, extra room doesn't
    const pull = target ? -Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2]) * 0.35 : 0;
    const score = room * 2 + pull;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
