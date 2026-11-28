// Entry point: load the sample data and tags, lay out the cloud, then start the scene and UI.

import { TAGS, TAG_PALETTE, PLACES, INSIGHTS } from './data.js';
import { createStore } from './store.js';
import { cloudLayout } from './layout.js';
import { PointcloudScene } from './scene.js';
import { createUI } from './ui.js';
import { createGalaxy } from './galaxy.js';
import { THEME, COLORS, GALAXY_OPTIONS } from './theme.js';

document.documentElement.dataset.theme = THEME;
const galaxy = createGalaxy(document.getElementById('galaxy'), GALAXY_OPTIONS);

// Labels are drawn onto canvases, so wait (briefly) for the web font first.
await Promise.race([
  document.fonts ? document.fonts.load('600 44px "Instrument Sans"') : Promise.resolve(),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]).catch(() => {});

const PLACE_COLOR = COLORS.place;
const store = createStore({ tags: TAGS, insights: INSIGHTS, palette: TAG_PALETTE });
const indexOf = new Map(INSIGHTS.map((d, k) => [d.id, k]));
const basePos = cloudLayout(INSIGHTS);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

// One string per tag, members oldest to newest, as indices into INSIGHTS.
const tagStrings = () =>
  store.strings().map((s) => ({ key: s.key, name: s.name, color: s.color, members: s.ids.map((id) => indexOf.get(id)) }));

// Turn a search ({ kind: 'tag' | 'place', key }) into the ideas it matches.
function resolve(query) {
  if (!query) return null;
  if (query.kind === 'tag') {
    const tag = store.tag(query.key);
    if (!tag) return null;
    return { kind: 'tag', key: tag.key, label: tag.name, color: tag.color, members: store.members(tag.key).map((id) => indexOf.get(id)) };
  }
  const place = PLACES.find((p) => p.id === query.key);
  if (!place) return null;
  const members = INSIGHTS.filter((d) => d.place === place.id).sort(byDate).map((d) => indexOf.get(d.id));
  return { kind: 'place', key: place.id, label: place.name, color: PLACE_COLOR, members };
}

let scene = null;
let search = null;

function applySearch(query, { keepCamera = false } = {}) {
  const result = resolve(query);
  const found = result && result.members.length ? result : null;
  const changed = (found ? `${found.kind}:${found.key}` : '') !== (search ? `${search.kind}:${search.key}` : '');
  search = found ? { kind: found.kind, key: found.key } : null;
  scene.setQuery(found, { keepCamera: keepCamera && !!found });
  if (changed) galaxy.warp(); // the starfield jumps forward while the cloud reforms
  ui.setSearch(found);
}

const ui = createUI({
  insights: INSIGHTS,
  places: PLACES,
  store,
  onSearch: (query) => applySearch(query),
  onClearSearch: () => applySearch(null),
  onSelectId: (id) => scene.select(indexOf.get(id)),
  onPreviewTag: (key) => scene.previewTag(key),
  onClose: () => scene.clearSelection(false),
  onZoom: (factor) => scene.zoomBy(factor),
  onRecenter: () => scene.recenter(),
});

scene = new PointcloudScene(document.getElementById('stage'), {
  insights: INSIGHTS,
  basePos,
  onHover: ui.hover,
  onSelect: (d) => (d ? ui.showInsight(d.id) : ui.hidePanel()),
  onEscape: () => applySearch(null),
});
scene.setStrings(tagStrings());

// When tags change: redraw strings, and re-run the active search so the centre group stays right.
store.subscribe(() => {
  scene.setStrings(tagStrings());
  if (search) applySearch(search, { keepCamera: true });
  ui.refresh();
});

// Handy for poking at things from the browser console.
window.pointcloud = { scene, store, galaxy, search: (kind, key) => applySearch({ kind, key }) };
