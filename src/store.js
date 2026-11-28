// Tag state: which tags exist and which ideas carry them. Tags are only ever made by the user.
// Edits are kept in this browser's localStorage so a demo survives a reload; reset() goes back to the sample data.

const HEX = /^#[0-9a-f]{6}$/i;
export const cleanName = (name) => String(name).trim().replace(/\s+/g, ' ').slice(0, 32);
export const keyOf = (name) => cleanName(name).toLocaleLowerCase();

function browserStorage() {
  try {
    const storage = globalThis.localStorage;
    storage.getItem('animus-check');
    return storage;
  } catch {
    return null; // blocked (private mode, sandboxed frame) or not a browser
  }
}

// Saved tag edits from before the app was renamed are picked up once and moved to the new key.
const OLD_KEYS = ['pointcloud.tags.v1'];

export function createStore({ tags, insights, palette, storageKey = 'animus.tags.v1', storage = browserStorage() }) {
  const dateOf = new Map(insights.map((d) => [d.id, d.date]));
  const listeners = new Set();
  let tagMap = new Map(); // key -> { key, name, color }
  let assign = new Map(); // insight id -> [tag keys]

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

  function seed() {
    tagMap = new Map();
    assign = new Map();
    tags.forEach((t) => ensureTag(t.name, t.color));
    insights.forEach((d) => {
      const keys = (d.tags || []).map((name) => ensureTag(name)?.key).filter(Boolean);
      assign.set(d.id, [...new Set(keys)]);
    });
  }

  function load() {
    if (!storage) return false;
    try {
      let raw = storage.getItem(storageKey);
      if (raw === null) raw = OLD_KEYS.map((k) => storage.getItem(k)).find((v) => v !== null) ?? null;
      const data = JSON.parse(raw || 'null');
      if (!data || data.v !== 1 || !Array.isArray(data.tags) || !data.assign || typeof data.assign !== 'object') return false;
      tagMap = new Map();
      assign = new Map();
      data.tags.forEach((t) => {
        if (t && typeof t.name === 'string') ensureTag(t.name, t.color);
      });
      insights.forEach((d) => {
        const saved = Array.isArray(data.assign[d.id]) ? data.assign[d.id] : [];
        assign.set(d.id, [...new Set(saved.filter((k) => typeof k === 'string' && tagMap.has(k)))]);
      });
      return true;
    } catch {
      return false;
    }
  }

  function save() {
    if (!storage) return;
    try {
      const tagList = [...tagMap.values()].map(({ name, color }) => ({ name, color }));
      storage.setItem(storageKey, JSON.stringify({ v: 1, tags: tagList, assign: Object.fromEntries(assign) }));
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }

  function changed() {
    prune();
    save();
    listeners.forEach((fn) => fn());
  }

  const byDate = (a, b) => {
    const da = dateOf.get(a);
    const db = dateOf.get(b);
    if (da !== db) return da < db ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  };

  function list() {
    const counts = new Map();
    for (const keys of assign.values()) keys.forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    return [...tagMap.values()]
      .map((t) => ({ ...t, count: counts.get(t.key) || 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  function members(key) {
    return [...assign.entries()].filter(([, keys]) => keys.includes(key)).map(([id]) => id).sort(byDate);
  }

  if (!load()) seed();
  prune();

  return {
    // All tags with how many ideas carry them, biggest first.
    tags: list,
    tag: (key) => tagMap.get(key) || null,
    tagsOf: (id) => (assign.get(id) || []).map((k) => tagMap.get(k)).filter(Boolean),
    // Ideas carrying a tag, oldest first: the order the string is threaded in.
    members,
    strings: () => list().map((t) => ({ ...t, ids: members(t.key) })),
    // Add a tag to an idea by name. A new name creates a new tag with the next colour.
    add(id, name) {
      if (!assign.has(id)) return null;
      const tag = ensureTag(name);
      if (!tag) return null;
      const keys = assign.get(id);
      if (!keys.includes(tag.key)) keys.push(tag.key);
      changed();
      return tag;
    },
    remove(id, key) {
      const keys = assign.get(id);
      if (!keys || !keys.includes(key)) return;
      assign.set(id, keys.filter((k) => k !== key));
      changed();
    },
    reset() {
      try {
        storage?.removeItem(storageKey);
      OLD_KEYS.forEach((k) => storage?.removeItem(k));
      } catch {
        // ignore
      }
      seed();
      prune();
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
