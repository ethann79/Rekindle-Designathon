// Entry point: build the graph from the sample data, lay it out, then start the scene and UI.

import { CLUSTERS, PLACES, INSIGHTS, LINKS } from './data.js';
import { buildGraph } from './graph.js';
import { graphLayout, placeLayout, placeThreads } from './layout.js';
import { HarmonyScene } from './scene.js';
import { createUI } from './ui.js';

// Labels are drawn onto canvases, so wait (briefly) for the web font first.
await Promise.race([
  document.fonts ? document.fonts.load('600 44px "Instrument Sans"') : Promise.resolve(),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]).catch(() => {});

const graph = buildGraph({ clusters: CLUSTERS, insights: INSIGHTS, links: LINKS });
const ideasPos = graphLayout(graph.nodes, graph.edges);
const places = { list: PLACES, threads: placeThreads(graph.nodes), ...placeLayout(graph.nodes, PLACES) };

let scene = null;
const ui = createUI({
  clusters: CLUSTERS,
  places: PLACES,
  graph,
  onMode: (mode) => scene.setMode(mode),
  onToggleCluster: (id, visible) => scene.setClusterVisible(id, visible),
  onPick: (id) => scene.select(graph.index.get(id)),
  onClose: () => scene.select(-1),
});

scene = new HarmonyScene(document.getElementById('stage'), {
  graph,
  ideasPos,
  places,
  onHover: ui.hover,
  onSelect: (node) => (node ? ui.showNode(node) : ui.hidePanel()),
});

// Handy for poking at things from the browser console.
window.harmony = { scene, graph };
