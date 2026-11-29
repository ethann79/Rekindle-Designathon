import { adoptOwnIdeas, createStore, hasSaved, today } from './store.js';
import { seed, slotOf } from './collection.js';
import { hasPhoto, preview } from './artwork.js';
import { AnimusScene } from './scene.js';
import { SquishSwitch } from './squish-switch.js';
import { createDither } from './dither.js';

const $ = selector => document.querySelector(selector);
const palette = ['#9c958a', '#a49d8e', '#979889'];
// In the full web each tag's string gets its own colour (a search keeps its single highlight colour): the
// accent and muted tones from the collection's photos, handed out in the order tags were first used, so a
// tag keeps its colour as new ones are added.
const stringColors = ['#c9573d', '#6f8f6a', '#5b7fa6', '#c08a2c', '#8a5a83', '#3f8a86', '#b86b77', '#8a8a3a'];
const stringColor = tag => stringColors[tag.order % stringColors.length];

// Two collections: the demo (the sample, never saved, so it opens the same way every time) and the artist's
// own canvas (empty to start, saved in this browser). The app always opens on the demo.
const CANVAS_KEY = 'animus.canvas.v1';
const blankCanvas = { version: 'canvas-1', places: [], tags: [], ideas: [] };
const openCanvas = () => createStore({ seed: blankCanvas, palette, key: CANVAS_KEY });
const movedIdeas = adoptOwnIdeas(CANVAS_KEY); // ideas added before the demo was separate
const demo = createStore({ seed, palette, storage: null });
let mine = hasSaved(CANVAS_KEY) ? openCanvas() : null;
let store = demo;
const spotlight = $('#spotlight'), composer = $('#composer'), reader = $('#reader');
const launcher = $('.launcher');
const query = $('#query'), capture = $('#capture'), results = $('#matches');
const searchSuggestion = $('#show-web');
const categories = [['Recent', 'recent'], ['Photos', 'photo'], ['Notes', 'note'], ['Places', 'place']];
let category = 'Recent', mode = 'note', selectedPhoto = null, uploadVersion = 0;
let memoName = '', recording = false;
let activeFilter = null, readerThread = null, readerId = null, timer;
const tagInput = $('#idea-tag-input');
const drafts = new Map();
const editFields = {
  title: $('#idea-title'), caption: $('#idea-caption'), body: $('#idea-body'),
  placeName: $('#idea-location'), tags: tagInput,
  // About the idea's place: its description, and a new photo of it (a data URL) when one was chosen.
  placeDescription: $('#idea-place-description'), placeImage: $('#idea-place-image'),
};
let placePhoto = null, placeTouched = false; // the add-idea form's place photo, and whether it was edited
let readerPlaceEdited = false; // the reader's place description or photo was changed by hand

// A place's photo: one the artist added, or the one shipped with the demo.
const placeImageOf = place => place?.image || place?.photo || null;
// The place with this name (any capitalisation), if there is one.
function placeNamed(name) {
  const key = name.trim().toLocaleLowerCase();
  return key ? store.places().find(place => place.name.toLocaleLowerCase() === key) || null : null;
}
function showPlaceTile(img, prompt, src, text = 'Add a photo') {
  img.hidden = !src;
  if (src) img.src = src;
  else img.removeAttribute('src');
  prompt.hidden = Boolean(src);
  prompt.textContent = text;
}

// Photos are shrunk to at most 720px and saved as JPEG, so many fit in the browser's storage.
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 720 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const dateFormatter = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});
const editFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const formatDay = iso => dateFormatter.format(new Date(iso + 'T12:00:00'));
const placeName = idea => store.place(idea.place)?.name || '';
const kindName = idea => idea.type === 'voice' ? 'Voice memo' : hasPhoto(idea) ? 'Photo' : 'Note';
const meta = idea => [kindName(idea), placeName(idea)].filter(Boolean).join(' · ');

// Timeline: null shows the web as it is now; a date (YYYY-MM-DD) shows only the ideas added up to then.
let viewDate = null;
let timeStops = []; // every date an idea was added, oldest first, ending with today ("now")
let playTimer = 0;
const shown = idea => viewDate === null || idea.date <= viewDate;
const visibleIdeas = () => store.ideas().filter(shown);
const visibleMembers = key => store.members(key).filter(id => shown(store.idea(id)));

function icon(name) {
  const img = new Image();
  img.src = 'assets/icons/' + name + '.svg';
  img.alt = '';
  return img;
}

function notice(text, undo) {
  const message = $('#notice');
  message.textContent = text;
  if (undo) {
    const button = document.createElement('button');
    button.textContent = 'Undo';
    button.onclick = undo;
    message.append(button);
  }
  clearTimeout(timer);
  timer = setTimeout(() => { message.textContent = ''; }, undo ? 10000 : 2600);
}

function relatedThread(idea) {
  if (activeFilter) {
    const ids = filteredIdeas(activeFilter).map(item => item.id);
    if (ids.includes(idea.id)) return ids.length > 1 ? { ids } : null;
  }
  const placeMembers = () => visibleIdeas().filter(item => item.place === idea.place)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map(item => item.id);
  if (idea.place && readerThread?.place === idea.place) {
    const ids = placeMembers();
    if (ids.length > 1) return { place: idea.place, ids };
  }
  const preferred = readerThread?.tag || activeFilter?.tag;
  const tags = store.tagsOf(idea.id).sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred));
  for (const tag of tags) {
    const ids = visibleMembers(tag.key);
    if (ids.length > 1) return { tag: tag.key, ids };
  }
  if (idea.place) {
    const ids = placeMembers();
    if (ids.length > 1) return { place: idea.place, ids };
  }
  return null;
}

function renderTags(id) {
  const tags = store.tagsOf(id);
  $('#edit-tags').textContent = tags.length ? 'Edit tags' : 'Add tags';
  $('#idea-tags').replaceChildren(...tags.map(tag => {
    const chip = document.createElement('button');
    chip.textContent = '#' + tag.name;
    chip.onclick = () => {
      scene.clearSelection();
      applyFilter({ tag: tag.key, term: tag.name });
    };
    return chip;
  }));
}

function renderEditor(idea) {
  editFields.title.setCustomValidity('');
  const saved = { ...idea, placeName: placeName(idea), tags: store.tagsOf(idea.id).map(t => t.name).join(', '),
    placeDescription: store.place(idea.place)?.description || '', placeImage: '' };
  const draft = drafts.get(idea.id);
  for (const [key, field] of Object.entries(editFields)) {
    field.defaultValue = saved[key];
    field.value = draft ? draft[key] : saved[key];
  }
  $('#reader-actions').hidden = !draft;
  readerPlaceEdited = Boolean(draft) && (draft.placeDescription !== saved.placeDescription || Boolean(draft.placeImage));
  renderReaderPlace();
  tagInput.hidden = tagInput.value === tagInput.defaultValue;
  $('#tag-tools').hidden = !tagInput.hidden;
  renderTags(idea.id);
  $('#reader-heading').textContent = idea.title;
  $('#reader-nav').hidden = !relatedThread(idea);
  renderEdited(idea);
}

function updateDraft() {
  if (!readerId) return;
  editFields.title.setCustomValidity('');
  const dirty = Object.values(editFields).some(field => field.value !== field.defaultValue);
  if (dirty) {
    const draft = Object.fromEntries(Object.entries(editFields).map(([key, field]) => [key, field.value]));
    drafts.set(readerId, draft);
  } else {
    drafts.delete(readerId);
  }
  $('#reader-actions').hidden = !dirty;
}

$('#save-edits').onclick = () => {
  const draft = drafts.get(readerId);
  if (!draft) return;
  if (!draft.title.trim()) {
    editFields.title.focus();
    editFields.title.setCustomValidity('Enter a title.');
    editFields.title.reportValidity();
    return;
  }
  store.updateIdea(readerId, { ...draft, tags: draft.tags.split(','),
    placeDetails: { description: draft.placeDescription, image: draft.placeImage || null } });
  finishEditing();
};
$('#discard-edits').onclick = finishEditing;
function finishEditing() {
  drafts.delete(readerId);
  const idea = store.idea(readerId);
  renderEditor(idea);
  showPhoto(idea); // the place, or its photo, may have changed
  $('#reader-heading').focus({ preventScroll: true });
}

function renderEdited(idea) {
  $('#edited-line').hidden = !idea.editedAt;
  const time = $('#idea-edited');
  time.dateTime = idea.editedAt || '';
  time.textContent = idea.editedAt ? editFormatter.format(new Date(idea.editedAt)) : '';
}

// The idea's own photo, or else the photo of the place it came from, labelled with that place.
function showPhoto(idea) {
  const place = store.place(idea.place);
  const placePhoto = hasPhoto(idea) ? null : placeImageOf(place);
  $('#detail-image').hidden = !hasPhoto(idea) && !placePhoto;
  preview($('#detail-image'), idea, placePhoto);
  $('#detail-image').dataset.place = idea.place;
  if (!placePhoto) return;
  const label = document.createElement('span');
  label.className = 'place-label';
  label.append(icon('place'), place.name);
  $('#detail-image').append(label);
}

function showIdea(idea) {
  readerId = idea?.id || null;
  if (!idea) {
    const hadFocus = reader.contains(document.activeElement);
    reader.hidden = true;
    readerThread = null;
    if (hadFocus) $('#search-open').focus({ preventScroll: true });
    return;
  }
  if (spotlight.open) spotlight.close();
  renderEditor(idea);
  $('#idea-meta').textContent = kindName(idea);
  $('#idea-date').dateTime = idea.date;
  $('#idea-date').textContent = formatDay(idea.date);
  showPhoto(idea);
  reader.hidden = false;
  reader.scrollTop = 0;
  $('#reader-heading').focus({ preventScroll: true });
}

function navigateRelated(direction) {
  readerThread = relatedThread(store.idea(readerId));
  if (!readerThread) return;
  const ids = readerThread.ids;
  const next = (ids.indexOf(readerId) + direction + ids.length) % ids.length;
  scene.select(scene.indexOf(ids[next]));
  $(direction > 0 ? '#next-related' : '#prev-related').focus({ preventScroll: true });
}
$('#prev-related').onclick = () => navigateRelated(-1);
$('#next-related').onclick = () => navigateRelated(1);
$('#edit-tags').onclick = () => {
  $('#tag-tools').hidden = true;
  tagInput.hidden = false;
  tagInput.focus();
};
tagInput.onblur = () => {
  if (tagInput.value === tagInput.defaultValue) {
    tagInput.hidden = true;
    $('#tag-tools').hidden = false;
  }
};
reader.addEventListener('input', updateDraft);
reader.addEventListener('change', updateDraft);
reader.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && event.target.matches('input')) {
    event.preventDefault();
    const target = drafts.has(readerId) ? $('#save-edits') : $('#reader-heading');
    target.focus();
  } else if (event.key === 'Escape' && event.target.matches('input, textarea')) {
    event.stopPropagation();
    scene.clearSelection();
  }
});

let backdrop = null; // the dithered background, made below
const scene = new AnimusScene($('#stage'), {
  onSelect: showIdea,
  onView: view => backdrop?.setView(view),
  onHover(idea, pointer) {
    const tip = $('#tip');
    tip.hidden = !idea || Boolean(document.querySelector('dialog[open]'));
    if (tip.hidden) return;
    tip.textContent = idea.title;
    tip.style.left = Math.min(pointer[0] + 14, innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = Math.min(pointer[1] + 14, innerHeight - 38) + 'px';
  },
  onEscape: () => applyFilter(null),
});
$('#close-reader').onclick = () => scene.clearSelection();
// Back to an upright view of the whole web (or of the search result, during a search).
$('#recenter').onclick = () => scene.recenter();

// ---------- timeline ----------
// A vertical slider on the left that rebuilds the web as it was on any day: ideas appear in the order
// they were added, with their strings. In the past there's nothing to add to, so Add idea steps away.
const timeTrack = $('#time-track');
const dayMs = iso => Date.parse(iso + 'T12:00:00');

// Where a date sits on the track, from 0 (the first idea) to 1 (now), by actual time, so gaps show.
function timeFraction(date) {
  const first = dayMs(timeStops[0]), last = dayMs(timeStops[timeStops.length - 1]);
  return last > first ? (dayMs(date) - first) / (last - first) : 1;
}

function renderTimeline() {
  const now = today();
  const dates = store.ideas().map(idea => idea.date);
  timeStops = [...new Set([...dates, now])].sort();
  if (viewDate !== null && viewDate >= timeStops[timeStops.length - 1]) viewDate = null;
  const past = viewDate !== null;
  // Only worth showing once ideas were added on more than one day.
  $('#timeline').hidden = new Set(dates).size < 2 && !past;
  document.body.classList.toggle('in-past', past);
  $('#back-to-now').hidden = !past;
  const current = past ? viewDate : timeStops[timeStops.length - 1];
  const index = timeStops.indexOf(current);
  timeTrack.style.setProperty('--t', timeFraction(current));
  // Dots for each day with ideas, except under and right around the thumb.
  const span = Math.max(1, timeTrack.clientHeight - 24);
  const nearThumb = date => Math.abs(timeFraction(date) - timeFraction(current)) * span < 13;
  $('#time-ticks').replaceChildren(...timeStops.slice(0, -1).filter(date => !nearThumb(date)).map(date => {
    const tick = document.createElement('i');
    tick.style.setProperty('--t', timeFraction(date));
    if (date <= current) tick.className = 'past';
    return tick;
  }));
  $('#time-start').textContent = timeStops[0].slice(0, 4); // the year of the first idea
  const count = store.ideas().filter(idea => idea.date <= current).length;
  const label = past ? formatDay(viewDate) : 'Now';
  $('#time-label').replaceChildren(label, Object.assign(document.createElement('small'), { textContent: `· ${count} ${count === 1 ? 'idea' : 'ideas'}` }));
  timeTrack.setAttribute('aria-valuemin', 0);
  timeTrack.setAttribute('aria-valuemax', timeStops.length - 1);
  timeTrack.setAttribute('aria-valuenow', index);
  timeTrack.setAttribute('aria-valuetext', `${label}, ${count} ${count === 1 ? 'idea' : 'ideas'}`);
}

// Show the web as it was on a date (null, or the last stop, is now).
function showTime(date) {
  const next = date === null || date >= timeStops[timeStops.length - 1] ? null : date;
  if (next === viewDate) return;
  viewDate = next;
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  sync();
}

function stepTime(steps) {
  const index = viewDate === null ? timeStops.length - 1 : timeStops.indexOf(viewDate);
  showTime(timeStops[Math.max(0, Math.min(timeStops.length - 1, index + steps))]);
}

// The stop closest to a point on the track.
function timeAtPointer(event) {
  const rect = timeTrack.getBoundingClientRect();
  const t = Math.max(0, Math.min(1, (rect.bottom - 12 - event.clientY) / Math.max(1, rect.height - 24)));
  let best = timeStops[0];
  for (const date of timeStops) if (Math.abs(timeFraction(date) - t) < Math.abs(timeFraction(best) - t)) best = date;
  return best;
}

timeTrack.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  stopReplay();
  try { timeTrack.setPointerCapture(event.pointerId); } catch { /* not a capturable pointer */ }
  timeTrack.classList.add('dragging');
  showTime(timeAtPointer(event));
});
timeTrack.addEventListener('pointermove', event => {
  if (timeTrack.classList.contains('dragging')) showTime(timeAtPointer(event));
});
for (const type of ['pointerup', 'pointercancel']) timeTrack.addEventListener(type, () => timeTrack.classList.remove('dragging'));
timeTrack.addEventListener('keydown', event => {
  const steps = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[event.key];
  if (steps) stepTime(steps);
  else if (event.key === 'Home') showTime(timeStops[0]);
  else if (event.key === 'End') showTime(null);
  else return;
  event.preventDefault();
  stopReplay();
});

// Replay: from the first idea up to now, one day of ideas at a time (about eight seconds in all).
function stopReplay() {
  clearInterval(playTimer);
  playTimer = 0;
  $('#time-play img').src = 'assets/icons/play.svg';
  $('#time-play').setAttribute('aria-label', 'Replay your web over time');
}
$('#time-play').onclick = () => {
  if (playTimer) return stopReplay();
  scene.clearSelection();
  applyFilter(null);
  if (viewDate === null) showTime(timeStops[0]);
  $('#time-play img').src = 'assets/icons/pause.svg';
  $('#time-play').setAttribute('aria-label', 'Pause the replay');
  playTimer = setInterval(() => {
    stepTime(1);
    if (viewDate === null) stopReplay();
  }, Math.max(160, Math.min(650, 8000 / timeStops.length)));
};
$('#back-to-now').onclick = () => {
  stopReplay();
  showTime(null);
};
const deleteDialog = $('#delete-dialog');
$('#delete-idea').onclick = () => {
  const idea = store.idea(readerId);
  if (!idea) return;
  deleteDialog.dataset.ideaId = idea.id;
  $('#delete-description').textContent = `Remove “${idea.title}” and its version history from your collection?`;
  deleteDialog.showModal();
};
$('#confirm-delete').onclick = () => {
  const id = deleteDialog.dataset.ideaId;
  deleteDialog.close();
  drafts.delete(id);
  store.deleteIdea(id);
};

$('#open-history').onclick = () => {
  const versions = store.versions(readerId);
  const list = $('#versions');
  list.replaceChildren();
  versions.reverse().forEach((version, index) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const time = document.createElement('time');
    time.dateTime = version.savedAt;
    time.textContent = version.savedAt.length === 10 ? formatDay(version.savedAt) : editFormatter.format(new Date(version.savedAt));
    summary.append(`Version ${versions.length - index}${index === 0 ? ' · Current' : ''}`, time);
    const fields = document.createElement('dl');
    for (const [label, value] of [
      ['Title', version.title], ['Caption', version.caption], ['Content', version.body],
      ['Location', version.placeName], ['Tags', version.tags.join(', ')],
    ]) {
      if (!value) continue;
      const term = document.createElement('dt'), description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      fields.append(term, description);
    }
    details.open = index === 0;
    details.append(summary, fields);
    list.append(details);
  });
  $('#history-dialog').showModal();
};

function sync() {
  renderTimeline();
  const ideas = visibleIdeas();
  const indices = new Map(ideas.map((idea, i) => [idea.id, i]));
  scene.setIdeas(ideas, ideas.map(idea => store.positionOf(idea.id)));
  scene.setStrings(store.strings().map(tag => ({ ...tag, color: stringColor(tag),
    members: tag.ids.filter(id => indices.has(id)).map(id => indices.get(id)) })));
  $('#known-places').replaceChildren(...store.places().map(place => new Option(place.name)));
  $('#empty-canvas').hidden = store !== mine || store.ideas().length > 0;
  if (activeFilter) applyFilter(activeFilter, { keepCamera: true });
}

function inCategory(idea, cat) {
  if (cat === 'Photos') return hasPhoto(idea);
  if (cat === 'Notes') return kindName(idea) === 'Note';
  return true;
}

function matching(cat, term) {
  const words = term.toLocaleLowerCase().trim().split(/\s+/);
  return visibleIdeas().filter(idea => {
    if (!inCategory(idea, cat)) return false;
    if (cat === 'Places') {
      const place = placeName(idea).toLocaleLowerCase();
      return Boolean(place) && words.every(word => place.includes(word));
    }
    const tags = store.tagsOf(idea.id).map(tag => tag.key);
    const text = [idea.title, idea.caption, idea.body, idea.date, placeName(idea), ...tags].join(' ').toLocaleLowerCase();
    return words.every(word => word.startsWith('#')
      ? tags.some(tag => tag.includes(word.slice(1)))
      : text.includes(word));
  }).sort((a,b) => b.date.localeCompare(a.date));
}

function filteredIdeas(filter) {
  if (filter.place) return visibleIdeas().filter(idea => idea.place === filter.place);
  if (filter.tag) return visibleMembers(filter.tag).map(id => store.idea(id)).filter(idea => inCategory(idea, filter.category));
  return matching(filter.category, filter.term);
}

function applyFilter(filter, { keepCamera = false } = {}) {
  const list = filter && filteredIdeas(filter);
  if (filter && !list.length) {
    if (keepCamera) applyFilter(null, { keepCamera });
    return;
  }
  activeFilter = filter;
  launcher.classList.remove('intro');
  launcher.classList.toggle('filtered', Boolean(filter));
  const label = filter && (filter.term || filter.category);
  scene.setQuery(filter ? { kind: filter.tag ? 'tag' : 'search', key: filter.tag || label, label, color: '#a99580', members: list.map(idea => scene.indexOf(idea.id)) } : null, { keepCamera });
  $('#search-open span').textContent = filter ? label + ' · ' + list.length + (list.length === 1 ? ' idea' : ' ideas') : 'Search your ideas…';
  $('#search-open').setAttribute('aria-label', filter ? 'Search your ideas, filtered by ' + label : 'Search your ideas');
  $('#clear-filter').hidden = !filter;
  if (spotlight.open) spotlight.close();
}

function resultRow(title, subtitle, idea, action, placePhoto = null) {
  const button = document.createElement('button');
  button.className = 'row';
  const thumb = document.createElement('span');
  thumb.className = 'thumb';
  if (placePhoto) preview(thumb, {}, placePhoto);
  else if (idea) preview(thumb, idea);
  const copy = document.createElement('span'), small = document.createElement('small');
  copy.textContent = title;
  small.textContent = subtitle;
  copy.append(small);
  button.append(thumb, copy, icon('arrow'));
  button.onclick = action;
  return button;
}

function renderSearch() {
  const term = query.value.trim();
  const tagMatches = $('#tag-matches');
  tagMatches.replaceChildren();
  tagMatches.hidden = true;
  results.replaceChildren();
  for (const btn of $('#categories').children) btn.setAttribute('aria-pressed', btn.textContent === category);
  let ideas = matching(category, term);
  searchSuggestion.hidden = !term || !ideas.length;
  searchSuggestion.querySelector('span').textContent = term;
  searchSuggestion.setAttribute('aria-label', 'Search for ' + term);
  if (category === 'Places') {
    $('#result-label').textContent = 'Places';
    const places = new Set(ideas.map(idea => idea.place));
    for (const place of store.places().filter(p => places.has(p.id))) {
      const idea = ideas.find(i => i.place === place.id);
      const count = ideas.filter(i => i.place === place.id).length;
      const about = place.description ? ' · ' + place.description.replace(/\s+/g, ' ').slice(0, 70) : '';
      results.append(resultRow(place.name, count + (count === 1 ? ' idea' : ' ideas') + about, idea,
        () => applyFilter({ category, place: place.id, term: place.name }), placeImageOf(place)));
    }
  } else {
    if (term) {
      const needle = term.replace(/^#/, '').toLocaleLowerCase();
      const visibleTags = new Set(ideas.flatMap(idea => store.tagsOf(idea.id).map(tag => tag.key)));
      for (const tag of store.tags()) {
        if (!visibleTags.has(tag.key) || !tag.key.includes(needle)) continue;
        const chip = document.createElement('button');
        chip.textContent = '#' + tag.name.replace(/^#/, '');
        chip.onclick = () => applyFilter({ category, tag: tag.key, term: chip.textContent });
        tagMatches.append(chip);
      }
      tagMatches.hidden = !tagMatches.childElementCount;
    }
    $('#result-label').textContent = term ? ideas.length + (ideas.length === 1 ? ' matching idea' : ' matching ideas') : category === 'Recent' ? 'Recent ideas' : category;
    if (category === 'Recent' && !term) {
      // The design leads with three distinct recent thumbnails.
      const featured = ['folio-0', 'folio-1', 'folio-10'];
      const captured = ideas.filter(idea => slotOf(idea) < 0);
      const recent = [...captured, ...featured.map(id => store.idea(id)).filter(idea => idea && shown(idea)), ...ideas];
      ideas = [...new Set(recent)].slice(0, 3);
    }
    for (const idea of ideas) results.append(resultRow(idea.title, meta(idea), idea, () => {
      if (term) applyFilter({ category, term });
      scene.select(scene.indexOf(idea.id));
    }));
  }
  if (!results.children.length) {
    const empty = document.createElement('p');
    empty.className = 'empty'; empty.textContent = 'No ideas found. Try another word or category.';
    results.append(empty);
  }
}

function openSearch(cat = 'Recent') {
  const origin = $('#search-open').getBoundingClientRect();
  scene.clearSelection();
  launcher.classList.remove('intro');
  category = cat;
  query.value = '';
  if (!spotlight.open) spotlight.showModal();
  renderSearch();
  query.focus({ preventScroll: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Read the natural result height before animating so every category opens to fit.
  const panel = spotlight.getBoundingClientRect();
  spotlight.animate([
    { width: origin.width + 'px', height: origin.height + 'px', top: origin.top + 'px', borderRadius: '22px' },
    { width: panel.width + 'px', height: panel.height + 'px', top: panel.top + 'px', borderRadius: '24px' },
  ], { duration: 430, easing: 'cubic-bezier(.22,.76,.2,1)' });
}

for (const [label, symbol] of categories) {
  for (const nav of [$('#quick'), $('#categories')]) {
    const btn = document.createElement('button');
    btn.append(icon(symbol), label);
    btn.onclick = () => {
      if (nav.id === 'quick') openSearch(label);
      else { category = label; renderSearch(); query.focus(); }
    };
    nav.append(btn);
  }
}

$('#search-open').onclick = () => openSearch();
$('#search-open').addEventListener('animationend', event => {
  if (event.animationName === 'search-intro') launcher.classList.remove('intro');
});
$('#clear-filter').onclick = () => applyFilter(null);
query.oninput = renderSearch;
function submitSearch() {
  const term = query.value.trim();
  const exactTag = [...$('#tag-matches').children].find(chip => chip.textContent.toLocaleLowerCase() === term.toLocaleLowerCase());
  if (exactTag) exactTag.click();
  else if (category === 'Places' && !term) results.querySelector('button')?.click();
  else applyFilter({ category, term });
}
searchSuggestion.onclick = submitSearch;
query.onkeydown = event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    spotlight.close();
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    const first = searchSuggestion.hidden ? results.querySelector('button') : searchSuggestion;
    first?.focus();
  }
  if (event.key === 'Enter' && !event.isComposing) submitSearch();
};

function updateSave() {
  const ready = { photo: selectedPhoto, note: $('#writing').value.trim(), voice: memoName && !recording };
  $('#save').disabled = !ready[mode];
}
function setMode(next) {
  mode = next;
  if (recording && next !== 'voice') finishRecording();
  $('#voice-fields').hidden = mode !== 'voice';
  $('#photo-fields').hidden = mode !== 'photo';
  for (const btn of $('#modes').children) btn.setAttribute('aria-pressed', btn.dataset.mode === mode);
  updateSave();
}
for (const btn of $('#modes').children) btn.onclick = () => setMode(btn.dataset.mode);
$('#add-open').onclick = () => {
  uploadVersion++;
  capture.reset();
  const day = today();
  $('#capture-date').dateTime = day;
  $('#capture-date').textContent = formatDay(day);
  selectedPhoto = null;
  $('#photo-preview').hidden = true;
  $('#photo-preview').removeAttribute('src');
  $('#upload-prompt').hidden = false;
  $('#upload-prompt').textContent = 'Choose a photo';
  memoName = '';
  recording = false;
  placePhoto = null;
  placeTouched = false;
  fillPlaceFields();
  renderMemo();
  setMode('note');
  composer.showModal();
  $('#writing').focus();
};
function renderMemo() {
  $('#memo-status').textContent = recording ? 'Recording preview…' : memoName || 'Voice memo';
  $('#record-memo').textContent = recording ? 'Stop' : 'Record';
  $('#record-memo').setAttribute('aria-pressed', recording);
  $('#memo-file').disabled = recording;
  updateSave();
}

function finishRecording() {
  recording = false;
  memoName = 'Recorded memo';
  renderMemo();
}

$('#record-memo').onclick = () => {
  if (recording) return finishRecording();
  recording = true;
  $('#memo-file').value = '';
  renderMemo();
};
$('#memo-file').onchange = event => {
  const file = event.target.files[0];
  if (file) memoName = file.name;
  renderMemo();
};
$('#writing').oninput = updateSave;
$('#file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const version = ++uploadVersion;
  selectedPhoto = null;
  $('#photo-preview').hidden = true;
  $('#upload-prompt').hidden = false;
  $('#upload-prompt').textContent = 'Loading photo…';
  updateSave();
  try {
    const photo = await shrinkPhoto(file);
    if (version !== uploadVersion) return;
    selectedPhoto = photo;
    $('#photo-preview').src = selectedPhoto;
    $('#photo-preview').hidden = false;
    $('#upload-prompt').hidden = true;
  } catch { if (version === uploadVersion) $('#upload-prompt').textContent = 'Choose a different image'; }
  finally { updateSave(); }
};

// About this place, in the add-idea form: shown once there's a location. For a place that already has a
// photo or description they're filled in, until the artist changes them.
function fillPlaceFields() {
  const name = $('#location').value.trim();
  $('#place-fields').hidden = !name;
  if (placeTouched) return;
  const place = placeNamed(name);
  $('#place-description').value = place?.description || '';
  showPlaceTile($('#place-preview'), $('#place-prompt'), placeImageOf(place));
}
$('#location').addEventListener('input', fillPlaceFields);
$('#place-description').addEventListener('input', () => { placeTouched = true; });
$('#place-file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  showPlaceTile($('#place-preview'), $('#place-prompt'), null, 'Loading photo…');
  try {
    placePhoto = await shrinkPhoto(file);
    placeTouched = true;
    showPlaceTile($('#place-preview'), $('#place-prompt'), placePhoto);
  } catch {
    showPlaceTile($('#place-preview'), $('#place-prompt'), placePhoto, 'Choose a different image');
  }
};

// About this place, in the reader: the same, saved with the idea's other changes.
function renderReaderPlace() {
  const name = $('#idea-location').value.trim();
  $('#idea-place').hidden = !name;
  const src = $('#idea-place-image').value || placeImageOf(placeNamed(name));
  showPlaceTile($('#idea-place-preview'), $('#idea-place-prompt'), src);
}
$('#idea-location').addEventListener('input', () => {
  // A different place: show what's known about it, unless the artist already wrote something here.
  if (!readerPlaceEdited) $('#idea-place-description').value = placeNamed($('#idea-location').value)?.description || '';
  renderReaderPlace();
});
$('#idea-place-description').addEventListener('input', () => { readerPlaceEdited = true; });
$('#idea-place-file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  showPlaceTile($('#idea-place-preview'), $('#idea-place-prompt'), null, 'Loading photo…');
  try {
    $('#idea-place-image').value = await shrinkPhoto(file);
    readerPlaceEdited = true;
  } catch { /* keep what was there */ }
  renderReaderPlace();
  updateDraft();
};
capture.onsubmit = event => {
  event.preventDefault();
  if ($('#save').disabled) return;
  const body = $('#writing').value.trim();
  const caption = $('#caption').value.trim();
  const title = caption || body || (mode === 'voice' ? memoName : 'Untitled photo');
  store.addIdea({ title: title.slice(0, 120), body, caption, type: mode,
    image: mode === 'photo' ? selectedPhoto : null, placeName: $('#location').value,
    placeDetails: { description: $('#place-description').value, image: placePhoto },
    tags: $('#tags').value.split(',').map(s => s.trim()).filter(Boolean) });
  composer.close();
};
for (const btn of document.querySelectorAll('[data-close]')) btn.onclick = () => btn.closest('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});
function listen(collection) {
  collection.subscribe(({ saved, deleted }) => {
    if (collection !== store) return;
    sync();
    const undo = deleted ? () => collection.restoreIdea(deleted) : null;
    if (collection === demo) notice(deleted ? 'Deleted from the demo' : 'Demo changes reset when you reload', undo);
    else if (deleted) notice(saved ? 'Idea deleted' : 'Deleted for this visit only', undo);
    else notice(saved ? 'Idea saved' : 'Saved for this visit only');
  });
}
listen(demo);
if (mine) listen(mine);

// Switch between the demo and the artist's own canvas (making the canvas the first time).
function useCanvas(name) {
  if (name === 'mine' && !mine) {
    mine = openCanvas();
    mine.persist();
    listen(mine);
  }
  const next = name === 'mine' ? mine : demo;
  if (next === store) return;
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  scene.clearSelection();
  drafts.clear();
  activeFilter = null;
  stopReplay();
  viewDate = null;
  store = next;
  renderCanvasSwitch();
  sync();
  applyFilter(null);
  if (store === mine && !store.ideas().length) notice('Your canvas is ready. Add your first idea.');
}

// The demo switch (React Bits' SquishSwitch): on is the demo, off is your own canvas. It sits next to the
// search button.
const demoSwitch = new SquishSwitch({
  checked: true,
  label: 'Demo',
  onChange: on => useCanvas(on ? 'demo' : 'mine'),
  trackColor: '#dcd9d1', trackOnColor: '#c9573d', thumbColor: '#ffffff', thumbOnColor: '#ffffff',
  width: 40, height: 24, radius: 12, speed: 50, stretch: 36, hoverScale: 1.06, colorDuration: 320,
});
demoSwitch.element.title = 'Turn off the demo to work on your own canvas';
$('#demo-slot').append(demoSwitch.element);

function renderCanvasSwitch() {
  demoSwitch.setChecked(store === demo);
  $('#stage').setAttribute('aria-label', store === demo ? 'Demo collection' : 'Your canvas');
}
renderCanvasSwitch();

// Background: React Bits' Dither, in the paper tones of the cards (from the page colour to the greige of the
// note cards), slowly drifting. The cursor clears a little patch of paper and a click sends a ring out.
backdrop = createDither($('#backdrop'), {
  palette: ['#faf9f6', '#f4f0ea', '#ece6dc', '#e3dccf'],
  ditherMode: 'bayer', pixelSize: 3, scale: 1,
  waveSpeed: 0.03, waveFrequency: 3, waveAmplitude: 0.3, contrast: 1, brightness: 0,
  mouseEffect: 'erase', mouseRadius: 0.22, mouseStrength: 1, trail: 0.5, clickRipple: true, intro: true,
});
if (movedIdeas) notice(`Your ${movedIdeas === 1 ? 'idea is' : movedIdeas + ' ideas are'} in Your canvas now`);
// Canvas text needs the actual face loaded before the note textures are painted.
await Promise.race([
  document.fonts.load('italic 15px "Instrument Serif"').catch(() => {}),
  new Promise(resolve => setTimeout(resolve, 900)),
]);
sync();
