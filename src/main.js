import { createStore, today } from './store.js';
import { placement, seed, slotOf, worldPosition } from './collection.js';
import { hasPhoto, preview } from './artwork.js';
import { AnimusScene } from './scene.js';

const $ = selector => document.querySelector(selector);
const store = createStore({ seed, palette: ['#9c958a', '#a49d8e', '#979889'] });
const spotlight = $('#spotlight'), composer = $('#composer'), reader = $('#reader');
const query = $('#query'), capture = $('#capture'), results = $('#matches');
const categories = [['Recent', 'recent'], ['Photos', 'photo'], ['Notes', 'note'], ['Places', 'place']];
let category = 'Recent', mode = 'note', selectedPhoto = null, uploadVersion = 0;
let memoName = '', recording = false;
let activeFilter = null, readerThread = null, timer;
const dateFormatter = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});
const formatDay = iso => dateFormatter.format(new Date(iso + 'T12:00:00'));
const placeName = idea => store.place(idea.place)?.name || '';
const kindName = idea => idea.type === 'voice' ? 'Voice memo' : hasPhoto(idea) ? 'Photo' : 'Note';
const meta = idea => [kindName(idea), placeName(idea)].filter(Boolean).join(' · ');

function icon(name) {
  const img = new Image();
  img.src = 'assets/icons/' + name + '.svg';
  img.alt = '';
  return img;
}

function notice(text) {
  $('#notice').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { $('#notice').textContent = ''; }, 2600);
}

// Follow the active tag in the same date order as its connecting line.
function nextConnection(idea, tags) {
  const preferred = readerThread || activeFilter?.tag;
  const ordered = [...tags].sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred));
  for (const tag of ordered) {
    const ids = store.members(tag.key);
    if (ids.length > 1) {
      const next = ids[(ids.indexOf(idea.id) + 1) % ids.length];
      return { idea: store.idea(next), tag: tag.key, reason: 'Shared tag · ' + tag.name };
    }
  }
  if (!idea.place) return null;
  const atPlace = store.ideas().filter(item => item.place === idea.place)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  if (atPlace.length < 2) return null;
  const next = atPlace[(atPlace.findIndex(item => item.id === idea.id) + 1) % atPlace.length];
  return { idea: next, reason: 'Shared place · ' + placeName(idea) };
}

function showIdea(idea) {
  if (!idea) return;
  if (spotlight.open) spotlight.close();
  $('#idea-title').textContent = idea.title;
  $('#idea-meta').textContent = meta(idea) + ' · Added ' + formatDay(idea.date);
  $('#idea-caption').textContent = idea.caption === idea.title ? '' : idea.caption;
  const tags = store.tagsOf(idea.id);
  $('#idea-tags').replaceChildren(...tags.map(tag => {
    const chip = document.createElement('button');
    chip.textContent = '#' + tag.name;
    chip.onclick = () => {
      reader.close();
      applyFilter({ tag: tag.key, term: tag.name });
    };
    return chip;
  }));
  const next = nextConnection(idea, tags);
  const arrow = $('#next-related');
  arrow.hidden = !next;
  if (next) {
    $('#shared-context').textContent = 'Next related idea · ' + next.reason;
    $('#related-title').textContent = next.idea.title;
    arrow.onclick = () => {
      readerThread = next.tag;
      scene.select(scene.indexOf(next.idea.id));
    };
  }
  $('#idea-body').textContent = idea.body === idea.title ? '' : idea.body;
  // Ideas without a photo of their own show the photo of the place they came from, labelled with it.
  const place = store.place(idea.place);
  const placePhoto = hasPhoto(idea) ? null : place?.photo;
  $('#detail-image').hidden = !hasPhoto(idea) && !placePhoto;
  preview($('#detail-image'), idea, placePhoto);
  if (placePhoto) {
    const label = document.createElement('span');
    label.className = 'place-label';
    label.append(icon('place'), place.name);
    $('#detail-image').append(label);
  }
  if (!reader.open) reader.showModal();
}

const scene = new AnimusScene($('#stage'), {
  onSelect: showIdea,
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
reader.addEventListener('close', () => { readerThread = null; scene.clearSelection(); });
function sync() {
  const ideas = store.ideas();
  const indices = new Map(ideas.map((idea, i) => [idea.id, i]));
  const positions = ideas.map(idea => {
    const pose = placement[slotOf(idea)];
    return pose ? worldPosition(pose) : store.positionOf(idea.id);
  });
  scene.setIdeas(ideas, positions);
  scene.setStrings(store.strings().map(tag => ({ ...tag, members: tag.ids.map(id => indices.get(id)) })));
  $('#count').textContent = ideas.length + ' ideas';
  if (activeFilter) applyFilter(activeFilter);
}

function matching(cat, term) {
  const words = term.toLowerCase().trim().split(/\s+/);
  return store.ideas().filter(idea => {
    if (cat === 'Photos' && !hasPhoto(idea) || cat === 'Notes' && kindName(idea) !== 'Note') return false;
    const text = [idea.title, idea.caption, idea.body, idea.date, placeName(idea), ...store.tagsOf(idea.id).map(t => t.name)].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  }).sort((a,b) => b.date.localeCompare(a.date));
}

function applyFilter(filter) {
  const list = filter && (filter.tag
    ? store.members(filter.tag).map(id => store.idea(id))
    : matching(filter.category, filter.term));
  if (filter && !list.length) return;
  activeFilter = filter;
  const label = filter && (filter.term || filter.category);
  scene.setQuery(filter ? { kind: filter.tag ? 'tag' : 'search', key: filter.tag || label, label, color: '#a99580', members: list.map(idea => scene.indexOf(idea.id)) } : null);
  $('#search-open span').textContent = filter ? label + ' · ' + list.length + ' ideas' : 'Search your ideas…';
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
  results.replaceChildren();
  for (const btn of $('#categories').children) btn.setAttribute('aria-pressed', btn.textContent === category);
  if (category === 'Places' && !term) {
    $('#result-label').textContent = 'Places';
    for (const place of store.places().filter(p => p.count)) {
      const idea = store.ideas().find(i => i.place === place.id);
      results.append(resultRow(place.name, place.count + ' ideas', idea, () => applyFilter({ category, term: place.name }), place.photo));
    }
  } else {
    let ideas = matching(category, term);
    $('#result-label').textContent = term ? ideas.length + ' matching ideas' : category === 'Recent' ? 'Recent ideas' : category;
    if (category === 'Recent' && !term) {
      // The design leads with three distinct recent thumbnails.
      const featured = ['folio-0', 'folio-1', 'folio-10'];
      const captured = ideas.filter(idea => slotOf(idea) < 0);
      const recent = [...captured, ...featured.map(id => store.idea(id)).filter(Boolean), ...ideas];
      ideas = [...new Set(recent)].slice(0, 3);
    }
    for (const idea of ideas) results.append(resultRow(idea.title, meta(idea), idea, () => scene.select(scene.indexOf(idea.id))));
  }
  if (!results.children.length) {
    const empty = document.createElement('p');
    empty.className = 'empty'; empty.textContent = 'No ideas found. Try another word or category.';
    results.append(empty);
  }
}

function openSearch(cat = 'Recent') {
  category = cat;
  query.value = '';
  if (!spotlight.open) spotlight.showModal();
  renderSearch();
  query.focus();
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
$('#clear-filter').onclick = () => applyFilter(null);
query.oninput = renderSearch;
query.onkeydown = event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    spotlight.close();
    return;
  }
  if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('button')?.focus(); }
  if (event.key === 'Enter' && matching(category, query.value).length) {
    if (category === 'Places' && !query.value.trim()) results.querySelector('button')?.click();
    else applyFilter({ category, term: query.value.trim() });
  }
};
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (spotlight.open) spotlight.close();
    else if (!composer.open && !reader.open) openSearch();
  }
});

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
  $('#known-places').replaceChildren(...store.places().map(place => new Option(place.name)));
  selectedPhoto = null;
  $('#photo-preview').hidden = true;
  $('#photo-preview').removeAttribute('src');
  $('#upload-prompt').hidden = false;
  $('#upload-prompt').textContent = 'Choose a photo';
  memoName = '';
  recording = false;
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
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (version !== uploadVersion) return;
    const scale = Math.min(1, 720 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    selectedPhoto = canvas.toDataURL('image/jpeg', .82);
    $('#photo-preview').src = selectedPhoto;
    $('#photo-preview').hidden = false;
    $('#upload-prompt').hidden = true;
  } catch { if (version === uploadVersion) $('#upload-prompt').textContent = 'Choose a different image'; }
  finally { URL.revokeObjectURL(url); updateSave(); }
};
capture.onsubmit = event => {
  event.preventDefault();
  if ($('#save').disabled) return;
  const body = $('#writing').value.trim();
  const caption = $('#caption').value.trim();
  const title = caption || body || (mode === 'voice' ? memoName : 'Untitled photo');
  store.addIdea({ title: title.slice(0, 120), body, caption, type: mode,
    image: mode === 'photo' ? selectedPhoto : null, placeName: $('#location').value,
    tags: $('#tags').value.split(',').map(s => s.trim()).filter(Boolean) });
  composer.close();
};
for (const btn of document.querySelectorAll('[data-close]')) btn.onclick = () => btn.closest('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});
store.subscribe(({saved}) => { sync(); notice(saved ? 'Idea saved' : 'Added for this visit · storage is full'); });
// Canvas text needs the actual face loaded before the note textures are painted.
await Promise.race([
  document.fonts.load('italic 15px "Instrument Serif"').catch(() => {}),
  new Promise(resolve => setTimeout(resolve, 900)),
]);
sync();
