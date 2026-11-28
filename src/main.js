import { createStore, today } from './store.js';
import { placement, seed, slotOf, worldPosition } from './collection.js';
import { hasPhoto, preview } from './artwork.js';
import { AnimusScene } from './scene.js';

const $ = selector => document.querySelector(selector);
const store = createStore({ seed, palette: ['#9c958a', '#a49d8e', '#979889'] });
const spotlight = $('#spotlight'), composer = $('#composer'), reader = $('#reader');
const launcher = $('.launcher');
const query = $('#query'), capture = $('#capture'), results = $('#matches');
const categories = [['Recent', 'recent'], ['Photos', 'photo'], ['Notes', 'note'], ['Places', 'place']];
let category = 'Recent', mode = 'note', selectedPhoto = null, uploadVersion = 0;
let memoName = '', recording = false;
let activeFilter = null, readerThread = null, readerId = null, timer;
const tagInput = $('#idea-tag-input');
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

function relatedThread(idea) {
  const placeMembers = () => store.ideas().filter(item => item.place === idea.place)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map(item => item.id);
  if (idea.place && readerThread?.place === idea.place) {
    const ids = placeMembers();
    if (ids.length > 1) return { place: idea.place, ids };
  }
  const preferred = readerThread?.tag || activeFilter?.tag;
  const tags = store.tagsOf(idea.id).sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred));
  for (const tag of tags) {
    const ids = store.members(tag.key);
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
  tagInput.value = tags.map(tag => tag.name).join(', ');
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

function saveReader() {
  if (!readerId) return;
  store.updateIdea(readerId, {
    title: $('#idea-title').value, caption: $('#idea-caption').value,
    body: $('#idea-body').value, placeName: $('#idea-location').value,
    tags: tagInput.value.split(','),
  });
  const idea = store.idea(readerId);
  if (idea.place !== $('#detail-image').dataset.place) showPhoto(idea); // the place was changed
  $('#reader-heading').textContent = $('#idea-title').value = idea.title;
  $('#idea-caption').value = idea.caption;
  $('#idea-body').value = idea.body;
  $('#idea-location').value = placeName(idea);
  $('#reader-nav').hidden = !relatedThread(idea);
}

// The idea's own photo, or else the photo of the place it came from, labelled with that place.
function showPhoto(idea) {
  const place = store.place(idea.place);
  const placePhoto = hasPhoto(idea) ? null : place?.photo;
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
  saveReader();
  readerId = idea?.id || null;
  if (!idea) {
    const hadFocus = reader.contains(document.activeElement);
    reader.hidden = true;
    readerThread = null;
    if (hadFocus) $('#search-open').focus({ preventScroll: true });
    return;
  }
  if (spotlight.open) spotlight.close();
  $('#reader-heading').textContent = $('#idea-title').value = idea.title;
  $('#idea-meta').textContent = kindName(idea);
  $('#idea-date').dateTime = idea.date;
  $('#idea-date').textContent = formatDay(idea.date);
  $('#idea-caption').value = idea.caption;
  $('#idea-body').value = idea.body;
  $('#idea-location').value = placeName(idea);
  tagInput.hidden = true;
  $('#tag-tools').hidden = false;
  renderTags(idea.id);
  $('#reader-nav').hidden = !relatedThread(idea);
  showPhoto(idea);
  reader.hidden = false;
  reader.scrollTop = 0;
  $('#reader-heading').focus({ preventScroll: true });
}

function navigateRelated(direction) {
  saveReader();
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
  if (!readerId || tagInput.hidden) return;
  saveReader();
  renderTags(readerId);
  tagInput.hidden = true;
  $('#tag-tools').hidden = false;
};
reader.addEventListener('change', saveReader);
reader.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing && event.target.matches('input')) {
    event.preventDefault();
    event.target.blur();
    (event.target === tagInput ? $('#edit-tags') : $('#reader-heading')).focus();
  } else if (event.key === 'Escape' && event.target.matches('input, textarea')) {
    event.stopPropagation();
    scene.clearSelection();
  }
});
window.addEventListener('pagehide', saveReader);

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
$('#close-reader').onclick = () => scene.clearSelection();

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
  $('#known-places').replaceChildren(...store.places().map(place => new Option(place.name)));
  if (activeFilter) applyFilter(activeFilter, { keepCamera: true });
}

function inCategory(idea, cat) {
  if (cat === 'Photos') return hasPhoto(idea);
  if (cat === 'Notes') return kindName(idea) === 'Note';
  return true;
}

function matching(cat, term) {
  const words = term.toLocaleLowerCase().trim().split(/\s+/);
  return store.ideas().filter(idea => {
    if (!inCategory(idea, cat)) return false;
    const tags = store.tagsOf(idea.id).map(tag => tag.key);
    const text = [idea.title, idea.caption, idea.body, idea.date, placeName(idea), ...tags].join(' ').toLocaleLowerCase();
    return words.every(word => word.startsWith('#')
      ? tags.some(tag => tag.includes(word.slice(1)))
      : text.includes(word));
  }).sort((a,b) => b.date.localeCompare(a.date));
}

function applyFilter(filter, { keepCamera = false } = {}) {
  const list = filter && (filter.tag
    ? store.members(filter.tag).map(id => store.idea(id)).filter(idea => inCategory(idea, filter.category))
    : matching(filter.category, filter.term));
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
  if (category === 'Places' && !term) {
    $('#result-label').textContent = 'Places';
    for (const place of store.places().filter(p => p.count)) {
      const idea = store.ideas().find(i => i.place === place.id);
      results.append(resultRow(place.name, place.count + ' ideas', idea, () => applyFilter({ category, term: place.name }), place.photo));
    }
  } else {
    let ideas = matching(category, term);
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
launcher.classList.add('intro');
$('#clear-filter').onclick = () => applyFilter(null);
query.oninput = renderSearch;
query.onkeydown = event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    spotlight.close();
    return;
  }
  if (event.key === 'ArrowDown') { event.preventDefault(); spotlight.querySelector('.results button')?.focus(); }
  if (event.key === 'Enter' && matching(category, query.value).length) {
    const term = query.value.trim();
    const exactTag = [...$('#tag-matches').children].find(chip => chip.textContent.toLocaleLowerCase() === term.toLocaleLowerCase());
    if (exactTag) exactTag.click();
    else if (category === 'Places' && !term) results.querySelector('button')?.click();
    else applyFilter({ category, term });
  }
};
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (spotlight.open) spotlight.close();
    else if (!composer.open) openSearch();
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
store.subscribe(({saved}) => { sync(); notice(saved ? 'Idea saved' : 'Saved for this visit only'); });
// Canvas text needs the actual face loaded before the note textures are painted.
await Promise.race([
  document.fonts.load('italic 15px "Instrument Serif"').catch(() => {}),
  new Promise(resolve => setTimeout(resolve, 900)),
]);
sync();
