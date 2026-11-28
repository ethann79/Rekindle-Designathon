// Turns the raw data into a graph: one hub node per big idea, one node per insight, and edges.
// Edge kinds:
//   cluster    insight -> its big idea hub
//   linked     a link the artist made by hand (LINKS in data.js)
//   suggested  same feeling, different big idea, captured close together in time

const DAY = 86400000;

export function buildGraph({ clusters, insights, links, suggestWithinDays = 45 }) {
  const colorOf = new Map(clusters.map((c) => [c.id, c.color]));
  const nodes = [
    ...clusters.map((c) => ({ id: `hub:${c.id}`, kind: 'hub', cluster: c.id, color: c.color, data: c })),
    ...insights.map((d) => ({ id: d.id, kind: 'insight', cluster: d.cluster, color: colorOf.get(d.cluster), data: d })),
  ];

  const index = new Map();
  nodes.forEach((n, k) => {
    if (index.has(n.id)) throw new Error(`Duplicate id: ${n.id}`);
    if (!n.color) throw new Error(`Unknown big idea "${n.cluster}" on ${n.id}`);
    index.set(n.id, k);
  });

  const edges = [];
  const seen = new Set();
  const add = (a, b, kind) => {
    if (!index.has(a) || !index.has(b)) throw new Error(`Link to unknown id: ${a} <-> ${b}`);
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (a === b || seen.has(key)) return;
    seen.add(key);
    edges.push({ a: index.get(a), b: index.get(b), kind });
  };

  insights.forEach((d) => add(d.id, `hub:${d.cluster}`, 'cluster'));
  links.forEach(([a, b]) => add(a, b, 'linked'));

  insights.forEach((d) => {
    let best = null;
    let bestGap = Infinity;
    for (const o of insights) {
      if (o === d || o.cluster === d.cluster || o.feeling !== d.feeling) continue;
      const gap = Math.abs(Date.parse(o.date) - Date.parse(d.date));
      if (gap < bestGap) {
        best = o;
        bestGap = gap;
      }
    }
    if (best && bestGap <= suggestWithinDays * DAY) add(d.id, best.id, 'suggested');
  });

  nodes.forEach((n) => {
    n.neighbors = [];
  });
  edges.forEach((e) => {
    nodes[e.a].neighbors.push({ index: e.b, kind: e.kind });
    nodes[e.b].neighbors.push({ index: e.a, kind: e.kind });
  });
  nodes.forEach((n) => {
    n.degree = n.neighbors.length;
  });

  return { nodes, edges, index };
}
