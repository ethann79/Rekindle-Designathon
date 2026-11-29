// Everything the artist owns: their ideas, places, tags (which ideas carry which tag) and where each idea
// floats in the cloud. Tags and groupings are only ever made by the user, never automatically.
// Saved in this browser's localStorage (under its own key, so the demo and the artist's own canvas stay
// apart) so work survives a reload; reset() goes back to the sample data. With storage: null nothing is
// saved, which is how the demo stays the same every time the app opens.
// When the sample data changes (seed.version), saved work moves onto the new sample and keeps only the
// ideas the artist added themselves.

import { cloudLayout, withinGlobe, placeNewIdea } from './layout.js';
import { hashString } from './random.js';

export const TYPES = ['sketch', 'photo', 'palette', 'note', 'quote', 'voice'];
export const LANGS = ['en', 'zh', 'fr', 'other'];

const HEX = /^#[0-9a-f]{6}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STORAGE_KEY = 'animus.v2'; // where the collection lived before there was a separate demo
const OLD_TAG_KEYS = ['animus.tags.v1', 'pointcloud.tags.v1']; // tag edits for a sample that no longer exists
const PHOTO_PATH = /^assets\/[\w-]+(\/[\w-]+)*\.(jpe?g|png|webp)$/i; // a location photo shipped with the app

export const cleanName = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 32);
export const keyOf = (name) => cleanName(name).toLocaleLowerCase();
const cleanLine = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanBlock = (text, max) => String(text ?? '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function browserStorage() {
  try {
    const storage = globalThis.localStorage;
    storage.getItem('animus-check');
    return storage;
  } catch {
    return null; // blocked (private mode, sandboxed frame) or not a browser
  }
}

// A place: its name, and optionally a photo of it and a description of what it's like. photo is a photo
// shipped with the app (the demo's places); image is one the artist added (a small JPEG, as a data URL).
const PLACE_IMAGE_MAX = 1_500_000;
const placeImage = (value) => (typeof value === 'string' && value.startsWith('data:image/') && value.length <= PLACE_IMAGE_MAX ? value : null);
function cleanPlace(raw) {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null;
  const name = cleanLine(raw.name, 40);
  if (!name) return null;
  const place = { id: raw.id.slice(0, 80), name };
  if (typeof raw.photo === 'string' && PHOTO_PATH.test(raw.photo)) place.photo = raw.photo;
  const image = placeImage(raw.image);
  if (image) place.image = image;
  const description = typeof raw.description === 'string' ? cleanBlock(raw.description, 600) : '';
  if (description) place.description = description;
  return place;
}

// Sets a place's description and/or photo ({ description, image }); returns whether anything changed.
// A description of '' clears it; an image is only ever replaced, not removed.
function applyPlaceDetails(place, details) {
  if (!place || !details) return false;
  let changed = false;
  if (typeof details.description === 'string') {
    const description = cleanBlock(details.description, 600);
    if (description !== (place.description || '')) {
      if (description) place.description = description;
      else delete place.description;
      changed = true;
    }
  }
  const image = placeImage(details.image);
  if (image && image !== place.image) {
    place.image = image;
    changed = true;
  }
  return changed;
}

const validPosition = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => typeof v === 'number' && Number.isFinite(v));

// Turns anything idea-shaped into a clean idea, or null if it has no title.
function cleanIdea(raw, placeIds) {
  if (!raw || typeof raw !== 'object') return null;
  const title = cleanLine(raw.title, 120);
  if (!title) return null;
  const date = typeof raw.date === 'string' && DATE.test(raw.date) && !Number.isNaN(Date.parse(raw.date)) ? raw.date : today();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 80) : newId('idea'),
    type: TYPES.includes(raw.type) ? raw.type : 'note',
    title,
    caption: cleanLine(raw.caption, 120),
    body: cleanBlock(raw.body, 2000),
    place: placeIds.has(raw.place) ? raw.place : '',
    date,
    editedAt: typeof raw.editedAt === 'string' && Number.isFinite(Date.parse(raw.editedAt)) ? raw.editedAt : null,
    history: Array.isArray(raw.history) ? raw.history.filter(v => v &&
      typeof v.savedAt === 'string' && Number.isFinite(Date.parse(v.savedAt)) &&
      [v.title, v.caption, v.body, v.placeName].every(value => typeof value === 'string') &&
      Array.isArray(v.tags) && v.tags.every(tag => typeof tag === 'string')) : [],
    feeling: cleanLine(raw.feeling, 30),
    lang: LANGS.includes(raw.lang) ? raw.lang : 'en',
    image: typeof raw.image === 'string' && raw.image.startsWith('data:image/') ? raw.image : null,
  };
}

// Whether this browser has a collection saved under the key.
export function hasSaved(key) {
  try {
    return browserStorage()?.getItem(key) != null;
  } catch {
    return false;
  }
}

// Before the demo was separate, the ideas people added lived next to the sample in STORAGE_KEY. Moves those
// ideas (with their tags and places) into the artist's own canvas at toKey, then clears the old copy.
// Does nothing if that canvas already exists or the browser won't save. Returns how many ideas moved.
export function adoptOwnIdeas(toKey, { fromKey = STORAGE_KEY, storage = browserStorage() } = {}) {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(fromKey);
    if (raw === null || storage.getItem(toKey) !== null) return 0;
    const data = JSON.parse(raw);
    const own = (Array.isArray(data?.ideas) ? data.ideas : []).filter((d) => typeof d?.id === 'string' && d.id.startsWith('idea-'));
    if (own.length) {
      // Saved without a sample version, so the canvas sorts it out on load: it keeps only these ideas.
      delete data.seed;
      storage.setItem(toKey, JSON.stringify(data));
    }
    storage.removeItem(fromKey);
    OLD_TAG_KEYS.forEach((k) => storage.removeItem(k));
    return own.length;
  } catch {
    return 0;
  }
}

// seed: { version, tags, places, ideas } sample data. palette: colours handed out to new tags.
// key: where in localStorage this collection is saved.
export function createStore({ seed, palette, storage = browserStorage(), key = STORAGE_KEY }) {
  const seedVersion = seed.version ?? 1;
  const listeners = new Set();
  let ideas = []; // in the order they were added
  let byId = new Map();
  let places = []; // { id, name }
  let tagMap = new Map(); // key -> { key, name, color }
  let assign = new Map(); // idea id -> [tag keys]
  let positions = new Map(); // idea id -> [x, y, z] in the cloud

  const placeIds = () => new Set(places.map((p) => p.id));

  function nextColor() {
    const used = new Set([...tagMap.values()].map((t) => t.color.toLowerCase()));
    return palette.find((c) => !used.has(c.toLowerCase())) || palette[tagMap.size % palette.length];
  }

  function ensureTag(name, color) {
    const key = keyOf(name);
    if (!key) return null;
    if (!tagMap.has(key)) {
      tagMap.set(key, { key, name: cleanName(name), color: color && HEX.test(color) ? color : nextColor() });
    }
    return tagMap.get(key);
  }

  // A tag with no ideas left disappears.
  function prune() {
    const used = new Set([...assign.values()].flat());
    for (const key of [...tagMap.keys()]) if (!used.has(key)) tagMap.delete(key);
  }

  function setIdeas(list) {
    ideas = list;
    byId = new Map(ideas.map((d) => [d.id, d]));
  }

  function createPlace(name) {
    const clean = cleanLine(name, 40);
    if (!clean) return null;
    const existing = places.find((p) => p.name.toLocaleLowerCase() === clean.toLocaleLowerCase());
    if (existing) return existing;
    const place = { id: newId('place'), name: clean }; // made by the artist, so no photo
    places.push(place);
    return place;
  }

  function positionFor(id) {
    const keys = assign.get(id) || [];
    const mates = [];
    for (const [other, otherKeys] of assign) {
      if (other !== id && positions.has(other) && otherKeys.some((k) => keys.includes(k))) mates.push(positions.get(other));
    }
    const existing = [...positions.entries()].filter(([other]) => other !== id).map(([, p]) => p);
    return placeNewIdea(existing, mates, { seed: hashString(id) });
  }

  function seedState() {
    places = seed.places.map(cleanPlace).filter(Boolean);
    const ids = placeIds();
    setIdeas(seed.ideas.map((d) => cleanIdea(d, ids)).filter(Boolean));
    tagMap = new Map();
    assign = new Map();
    seed.tags.forEach((t) => ensureTag(t.name, t.color));
    seed.ideas.forEach((d) => {
      const keys = (d.tags || []).map((name) => ensureTag(name)?.key).filter(Boolean);
      assign.set(d.id, [...new Set(keys)]);
    });
    // Sample ideas can bring their own spot in the cloud; the rest get one from the layout.
    const layout = cloudLayout(seed.ideas);
    positions = new Map(seed.ideas.map((d, k) => [d.id, validPosition(d.position) ? d.position : layout[k]]));
  }

  // Saved with an older sample: start from the current one and bring over the ideas the artist added,
  // with their tags and place. They get a fresh spot near their tag-mates, since the cloud around them changed.
  function upgradeSeed() {
    const seedIds = new Set(seed.ideas.map((d) => d.id));
    const own = ideas.filter((d) => d.id.startsWith('idea-') && !seedIds.has(d.id)).map((d) => ({
      idea: d,
      tags: (assign.get(d.id) || []).map((k) => tagMap.get(k)).filter(Boolean),
      place: places.find((p) => p.id === d.place) || null,
    }));
    seedState();
    for (const { idea, tags, place } of own) {
      const kept = place ? createPlace(place.name) : null;
      if (kept && place) applyPlaceDetails(kept, { description: kept.description ? undefined : place.description, image: place.image });
      const placeId = kept?.id || '';
      setIdeas([...ideas, { ...idea, place: placeId }]);
      assign.set(idea.id, [...new Set(tags.map((t) => ensureTag(t.name, t.color)?.key).filter(Boolean))]);
      positions.set(idea.id, positionFor(idea.id));
    }
  }

  // Returns 'saved' when saved work was loaded as it is, 'upgraded' when it was moved onto a newer
  // sample (and should be saved again), or false when there's nothing usable (start from the sample).
  function load() {
    if (!storage) return false;
    try {
      const raw = storage.getItem(key);
      if (raw === null) return false;
      const data = JSON.parse(raw);
      if (!data || data.v !== 2 || !Array.isArray(data.ideas) || !Array.isArray(data.places)) return false;
      const seen = new Set();
      places = data.places.map(cleanPlace).filter((p) => p && !seen.has(p.id) && seen.add(p.id));
      const ids = placeIds();
      seen.clear();
      setIdeas(data.ideas.map((d) => cleanIdea(d, ids)).filter((d) => d && !seen.has(d.id) && seen.add(d.id)));
      tagMap = new Map();
      assign = new Map();
      (Array.isArray(data.tags) ? data.tags : []).forEach((t) => {
        if (t && typeof t.name === 'string') ensureTag(t.name, t.color);
      });
      const saved = data.assign && typeof data.assign === 'object' ? data.assign : {};
      ideas.forEach((d) => {
        const keys = Array.isArray(saved[d.id]) ? saved[d.id] : [];
        assign.set(d.id, [...new Set(keys.filter((k) => typeof k === 'string' && tagMap.has(k)))]);
      });
      const savedPos = data.positions && typeof data.positions === 'object' ? data.positions : {};
      const samplePositions = new Map(seed.ideas.map(d => [d.id, d.position]));
      positions = new Map();
      ideas.forEach((d) => {
        const sample = samplePositions.get(d.id);
        if (validPosition(sample)) positions.set(d.id, sample);
        else if (validPosition(savedPos[d.id])) positions.set(d.id, withinGlobe(savedPos[d.id]));
      });
      ideas.forEach((d) => {
        if (!positions.has(d.id)) positions.set(d.id, positionFor(d.id));
      });
      if (data.seed === seedVersion) return 'saved';
      upgradeSeed();
      return 'upgraded';
    } catch {
      return false;
    }
  }

  // Returns false if the browser refused to save (for example, storage is full of images).
  function save() {
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify({
        v: 2,
        seed: seedVersion,
        ideas,
        places,
        tags: [...tagMap.values()].map(({ name, color }) => ({ name, color })),
        assign: Object.fromEntries(assign),
        positions: Object.fromEntries(positions),
      }));
      return true;
    } catch {
      return false;
    }
  }

  function changed(event = {}) {
    prune();
    const saved = save();
    listeners.forEach((fn) => fn({ saved, ...event }));
  }

  function versionOf(idea) {
    return {
      savedAt: idea.editedAt || idea.date, title: idea.title, caption: idea.caption, body: idea.body,
      placeName: places.find(p => p.id === idea.place)?.name || '',
      tags: (assign.get(idea.id) || []).map(key => tagMap.get(key).name),
    };
  }

  function recordEdit(idea, keys) {
    const previous = byId.get(idea.id);
    const updated = { ...idea, editedAt: new Date().toISOString(), history: [...previous.history, versionOf(previous)] };
    assign.set(idea.id, keys);
    setIdeas(ideas.map(item => item.id === idea.id ? updated : item));
    changed();
  }

  const byDate = (a, b) => {
    const da = byId.get(a)?.date || '';
    const db = byId.get(b)?.date || '';
    if (da !== db) return da < db ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  };

  function tagList() {
    const counts = new Map();
    for (const keys of assign.values()) keys.forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    // order: when the tag was first used (tags keep it across reloads), e.g. for handing out colours.
    return [...tagMap.values()]
      .map((t, order) => ({ ...t, order, count: counts.get(t.key) || 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  function members(key) {
    return ideas.filter((d) => (assign.get(d.id) || []).includes(key)).map((d) => d.id).sort(byDate);
  }

  const loaded = load();
  if (!loaded) seedState();
  prune();
  if (loaded === 'upgraded') save();

  return {
    // ---------- ideas ----------
    ideas: () => ideas.slice(),
    idea: (id) => byId.get(id) || null,
    versions(id) {
      const idea = byId.get(id);
      return idea ? [...idea.history, versionOf(idea)] : [];
    },
    positionOf: (id) => positions.get(id) || null,

    // input: { type, title, caption, body, place (id), placeName (creates a place), date, feeling, lang, image, tags: [names] }
    // Returns the new idea's id, or null if it has no title.
    // placeDetails: { description, image } for the idea's place (see applyPlaceDetails).
    addIdea(input) {
      let placeId = input.place;
      if (input.placeName) {
        const place = createPlace(input.placeName);
        applyPlaceDetails(place, input.placeDetails);
        placeId = place?.id || '';
      }
      const idea = cleanIdea({ ...input, id: newId('idea'), place: placeId }, placeIds());
      if (!idea) return null;
      setIdeas([...ideas, idea]);
      const keys = (input.tags || []).map((name) => ensureTag(name)?.key).filter(Boolean);
      assign.set(idea.id, [...new Set(keys)]);
      positions.set(idea.id, positionFor(idea.id));
      changed();
      return idea.id;
    },

    updateIdea(id, { title, caption, body, placeName, tags, placeDetails }) {
      const current = byId.get(id);
      if (!current) return;
      const place = createPlace(placeName);
      const placeChanged = applyPlaceDetails(place, placeDetails);
      const updated = {
        ...current,
        title: cleanLine(title, 120) || current.title,
        caption: cleanLine(caption, 120),
        body: cleanBlock(body, 2000),
        place: place?.id || '',
      };
      const keys = [...new Set(tags.map(name => ensureTag(name)?.key).filter(Boolean))];
      const oldKeys = assign.get(id) || [];
      if (updated.title === current.title && updated.caption === current.caption &&
          updated.body === current.body && updated.place === current.place &&
          keys.length === oldKeys.length && keys.every((key, i) => key === oldKeys[i])) {
        if (placeChanged) changed(); // only the place's photo or description
        return;
      }
      recordEdit(updated, keys);
    },

    // Changes a place's photo and/or description ({ description, image }).
    updatePlace(id, details) {
      if (applyPlaceDetails(places.find((p) => p.id === id), details)) changed();
    },

    // Removes an idea and returns everything needed to put it back (see restoreIdea).
    deleteIdea(id) {
      const index = ideas.findIndex((d) => d.id === id);
      if (index < 0) return null;
      const snapshot = {
        idea: ideas[index],
        index,
        tags: (assign.get(id) || []).map((k) => tagMap.get(k)).filter(Boolean).map(({ name, color }) => ({ name, color })),
        position: positions.get(id),
      };
      setIdeas(ideas.filter((d) => d.id !== id));
      assign.delete(id);
      positions.delete(id);
      changed({ deleted: snapshot });
      return snapshot;
    },

    restoreIdea(snapshot) {
      if (!snapshot || byId.has(snapshot.idea.id)) return;
      const idea = { ...snapshot.idea, place: placeIds().has(snapshot.idea.place) ? snapshot.idea.place : '' };
      const list = ideas.slice();
      list.splice(Math.min(snapshot.index, list.length), 0, idea);
      setIdeas(list);
      assign.set(idea.id, [...new Set(snapshot.tags.map((t) => ensureTag(t.name, t.color)?.key).filter(Boolean))]);
      positions.set(idea.id, validPosition(snapshot.position) ? snapshot.position : positionFor(idea.id));
      changed();
    },

    // ---------- places ----------
    places: () => places.map((p) => ({ ...p, count: ideas.filter((d) => d.place === p.id).length })),
    place: (id) => places.find((p) => p.id === id) || null,
    addPlace(name) {
      const place = createPlace(name);
      if (place) changed();
      return place;
    },
    // Only places with no ideas can be deleted.
    deletePlace(id) {
      if (!places.some((p) => p.id === id) || ideas.some((d) => d.place === id)) return false;
      places = places.filter((p) => p.id !== id);
      changed();
      return true;
    },

    // ---------- tags ----------
    tags: tagList,
    tag: (key) => tagMap.get(key) || null,
    tagsOf: (id) => (assign.get(id) || []).map((k) => tagMap.get(k)).filter(Boolean),
    // Ideas carrying a tag, oldest first: the order the string is threaded in.
    members,
    strings: () => tagList().map((t) => ({ ...t, ids: members(t.key) })),
    // Add a tag to an idea by name. A new name creates a new tag with the next colour.
    add(id, name) {
      if (!assign.has(id)) return null;
      const tag = ensureTag(name);
      if (!tag) return null;
      const keys = assign.get(id);
      if (!keys.includes(tag.key)) {
        recordEdit(byId.get(id), [...keys, tag.key]);
      }
      return tag;
    },
    remove(id, key) {
      const keys = assign.get(id);
      if (!keys || !keys.includes(key)) return;
      recordEdit(byId.get(id), keys.filter((k) => k !== key));
    },

    // ---------- everything ----------
    // Saves now, even with nothing in it (so a brand new, empty canvas is still there after a reload).
    // Returns false if the browser refused.
    persist: () => save(),
    reset() {
      try {
        storage?.removeItem(key);
      } catch {
        // ignore
      }
      seedState();
      prune();
      listeners.forEach((fn) => fn({ saved: true }));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
