// Entry point: load the artist's ideas (or the sample ones), then start the background, scene and UI.

import { TAGS, TAG_PALETTE, PLACES, INSIGHTS } from './data.js';
import { createStore } from './store.js';
import { AnimusScene } from './scene.js';
import { createUI } from './ui.js';
import { createParticles } from './particles.js';
import { THEME, COLORS, PARTICLE_OPTIONS } from './theme.js';

document.documentElement.dataset.theme = THEME;
const particles = createParticles(document.getElementById('particles'), PARTICLE_OPTIONS);

// Labels are drawn onto canvases, so wait (briefly) for the web font first.
await Promise.race([
  document.fonts ? document.fonts.load('600 44px "Instrument Sans"') : Promise.resolve(),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]).catch(() => {});

const PLACE_COLOR = COLORS.place;
const store = createStore({ seed: { tags: TAGS, places: PLACES, ideas: INSIGHTS }, palette: TAG_PALETTE });
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

let scene = null;
let search = null; // { kind: 'tag' | 'place', key }
let lastSaved = true; // false when the browser refused the last save
let indexOf = new Map(); // idea id -> index in the scene

// One string per tag, members oldest to newest, as indices into the scene's ideas.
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
  const place = store.place(query.key);
  if (!place) return null;
  const members = store.ideas().filter((d) => d.place === place.id).sort(byDate).map((d) => indexOf.get(d.id));
  return { kind: 'place', key: place.id, label: place.name, color: PLACE_COLOR, members };
}

function applySearch(query, { keepCamera = false } = {}) {
  const result = resolve(query);
  const found = result && result.members.length ? result : null;
  const changed = (found ? `${found.kind}:${found.key}` : '') !== (search ? `${search.kind}:${search.key}` : '');
  search = found ? { kind: found.kind, key: found.key } : null;
  scene.setQuery(found, { keepCamera: keepCamera && !!found });
  ui.setSearch(found);
  if (changed) particles.burst(); // a ripple of light while the cloud reforms
  if (query && !found && !keepCamera) ui.toast('Nothing there yet. Add an idea to that place first.');
}

// Push the store's current ideas, positions and strings into the scene.
function syncScene() {
  const ideas = store.ideas();
  indexOf = new Map(ideas.map((d, k) => [d.id, k]));
  scene.setIdeas(ideas, ideas.map((d) => store.positionOf(d.id)));
  scene.setStrings(tagStrings());
  if (search) applySearch(search, { keepCamera: true });
}

const ui = createUI({
  store,
  onSearch: (query) => applySearch(query),
  onClearSearch: () => applySearch(null),
  onSelectId: (id) => scene.select(indexOf.get(id)),
  onPreviewTag: (key) => scene.previewTag(key),
  onClose: () => scene.clearSelection(false),
  onZoom: (factor) => scene.zoomBy(factor),
  onRecenter: () => scene.recenter(),
  onAdded: (id) => {
    scene.select(indexOf.get(id)); // fly to the new card and open it
    particles.burst();
    if (lastSaved) ui.toast('Added to the cloud.');
  },
});

scene = new AnimusScene(document.getElementById('stage'), {
  onHover: ui.hover,
  onSelect: (d) => (d ? ui.showInsight(d.id) : ui.hidePanel()),
  onEscape: () => applySearch(null),
});
syncScene();

// When anything changes (ideas, tags, places): redraw, and warn if the browser couldn't save.
store.subscribe(({ saved }) => {
  lastSaved = saved;
  syncScene();
  ui.refresh();
  if (!saved) ui.toast("Couldn't save in this browser (storage is full). This change stays until you reload.", null, 7);
});

// Handy for poking at things from the browser console.
window.animus = { scene, store, particles, search: (kind, key) => applySearch(kind ? { kind, key } : null) };
