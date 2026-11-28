// Everything outside the canvas: search box, tag + place lists, hover tooltip, the idea panel,
// the "add an idea" form, and the undo toast after deleting.

import { drawThumb, mediaColor, inkOnNight, squareImage } from './textures.js';
import { TYPES, today } from './store.js';

const TYPE_NAMES = { sketch: 'Sketch', photo: 'Photo', palette: 'Colour study', note: 'Writing', quote: 'Quote', voice: 'Voice note', video: 'Video' };
const LANG_NAMES = { en: 'English', zh: 'Mandarin', fr: 'French', other: 'Other' };
const IMAGE_TYPES = new Set(['sketch', 'photo', 'palette']);
const WRITING_TYPES = new Set(['note', 'quote']);
const UNDO_SECONDS = 8;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDate = (d) => new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be opened as an image.'));
    };
    img.src = url;
  });
}

export function createUI({ store, onSearch, onClearSearch, onSelectId, onPreviewTag, onClose, onZoom, onRecenter, onAdded }) {
  const placeName = (id) => store.place(id)?.name || 'No place';
  let current = null; // id of the idea open in the panel
  let mode = null; // 'idea' | 'add' | null
  let search = null; // { kind, key } of the active search
  let refocusInput = false;

  const panel = document.getElementById('panel');
  const body = document.getElementById('panel-body');

  // ---------- search ----------
  const input = document.getElementById('search');
  const suggest = document.getElementById('suggest');
  const active = document.getElementById('active-search');
  let options = [];
  let highlighted = 0;

  function matches(text) {
    const t = text.trim().toLocaleLowerCase();
    const score = (name) => {
      const n = name.toLocaleLowerCase();
      if (!t) return 1;
      if (n === t) return 3;
      if (n.startsWith(t)) return 2;
      return n.includes(t) ? 1 : 0;
    };
    const tagOptions = store.tags().map((tag) => ({ kind: 'tag', key: tag.key, name: tag.name, color: tag.color, count: tag.count, score: score(tag.name) }));
    const placeOptions = store.places().map((p) => ({ kind: 'place', key: p.id, name: p.name, color: null, count: p.count, score: score(p.name) }));
    return [...tagOptions, ...placeOptions].filter((o) => o.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
  }

  function renderSuggest() {
    options = matches(input.value);
    highlighted = 0;
    suggest.innerHTML = options.length
      ? options
        .map((o, k) => `
          <li role="option" id="opt-${k}" data-k="${k}" aria-selected="${k === highlighted}">
            <span class="dot${o.kind === 'place' ? ' place' : ''}" style="--c:${esc(o.color || '#ffffff')}"></span>
            <span class="opt-name">${esc(o.name)}</span>
            <span class="opt-kind">${o.kind === 'tag' ? 'Tag' : 'Place'} · ${o.count}</span>
          </li>`)
        .join('')
      : '<li class="none">No tag or place matches</li>';
    suggest.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function closeSuggest() {
    suggest.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  }

  function moveHighlight(step) {
    if (!options.length) return;
    highlighted = (highlighted + step + options.length) % options.length;
    suggest.querySelectorAll('[role=option]').forEach((li, k) => li.setAttribute('aria-selected', String(k === highlighted)));
    input.setAttribute('aria-activedescendant', `opt-${highlighted}`);
  }

  function choose(option) {
    if (!option) return;
    input.value = '';
    closeSuggest();
    input.blur();
    onSearch({ kind: option.kind, key: option.key });
  }

  input.addEventListener('focus', renderSuggest);
  input.addEventListener('input', renderSuggest);
  input.addEventListener('blur', () => setTimeout(closeSuggest, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveHighlight(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveHighlight(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(options[highlighted]); }
    else if (e.key === 'Escape') { input.value = ''; closeSuggest(); input.blur(); }
  });
  // mousedown (not click) so the input doesn't lose focus first
  suggest.addEventListener('mousedown', (e) => {
    const li = e.target.closest('[data-k]');
    if (!li) return;
    e.preventDefault();
    choose(options[Number(li.dataset.k)]);
  });
  active.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear]')) onClearSearch();
  });

  // Called by main.js after a search is applied (or cleared).
  function setSearch(result) {
    search = result ? { kind: result.kind, key: result.key } : null;
    if (!result) {
      active.hidden = true;
      active.innerHTML = '';
    } else {
      active.style.setProperty('--c', result.color);
      active.innerHTML = `
        <span class="dot${result.kind === 'place' ? ' place' : ''}" style="--c:${esc(result.color)}"></span>
        <span><strong>${esc(result.label)}</strong> · ${result.kind === 'tag' ? 'tag' : 'place'} · ${plural(result.members.length, 'idea')}</span>
        <button type="button" data-clear aria-label="Clear search">×</button>`;
      active.hidden = false;
    }
    renderLists();
  }

  // ---------- tag + place lists ----------
  const tagList = document.getElementById('tag-list');
  const placeList = document.getElementById('place-list');
  const datalist = document.getElementById('tag-options');
  const placeForm = document.getElementById('add-place');

  function renderLists() {
    const tags = store.tags();
    const lit = new Set(current && mode === 'idea' ? store.tagsOf(current).map((t) => t.key) : []);
    const pressed = (kind, key) => String(!!search && search.kind === kind && search.key === key);
    tagList.innerHTML = tags.length
      ? tags.map((t) => `
          <li><button type="button" class="row${lit.has(t.key) ? ' lit' : ''}" style="--c:${esc(t.color)}" data-kind="tag" data-key="${esc(t.key)}" aria-pressed="${pressed('tag', t.key)}">
            <span class="dot" style="--c:${esc(t.color)}"></span><span class="row-name">${esc(t.name)}</span><span class="count">${t.count}</span>
          </button></li>`).join('')
      : '<li class="empty">No tags yet. Add one to an idea.</li>';
    placeList.innerHTML = store.places()
      .map((p) => `
        <li class="place-item">
          <button type="button" class="row" data-kind="place" data-key="${esc(p.id)}" aria-pressed="${pressed('place', p.id)}">
            <span class="dot place"></span><span class="row-name">${esc(p.name)}</span><span class="count">${p.count}</span>
          </button>
          ${p.count === 0 ? `<button type="button" class="row-x" data-delete-place="${esc(p.id)}" aria-label="Delete place ${esc(p.name)}" title="Delete this empty place">×</button>` : ''}
        </li>`).join('');
    datalist.innerHTML = tags.map((t) => `<option value="${esc(t.name)}"></option>`).join('');
  }

  const listClick = (e) => {
    const del = e.target.closest('[data-delete-place]');
    if (del) {
      store.deletePlace(del.dataset.deletePlace);
      return;
    }
    const row = e.target.closest('[data-kind]');
    if (!row) return;
    if (row.getAttribute('aria-pressed') === 'true') onClearSearch();
    else onSearch({ kind: row.dataset.kind, key: row.dataset.key });
  };
  tagList.addEventListener('click', listClick);
  placeList.addEventListener('click', listClick);
  tagList.addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-kind=tag]');
    if (row) onPreviewTag(row.dataset.key);
  });
  tagList.addEventListener('mouseleave', () => onPreviewTag(null));
  placeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = placeForm.querySelector('input');
    if (store.addPlace(field.value)) field.value = '';
  });
  document.getElementById('reset-tags').addEventListener('click', () => {
    store.reset();
    toast('Back to the sample ideas.');
  });

  // ---------- top bar buttons ----------
  document.querySelector('[data-zoom=in]').addEventListener('click', () => onZoom(0.75));
  document.querySelector('[data-zoom=out]').addEventListener('click', () => onZoom(1.33));
  document.querySelector('[data-recenter]').addEventListener('click', () => onRecenter());
  document.getElementById('add-idea').addEventListener('click', () => showAddForm());

  // ---------- toast (with an optional action, e.g. Undo) ----------
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  let toastAction = null;
  function toast(message, action = null, seconds = 4) {
    clearTimeout(toastTimer);
    toastAction = action;
    toastEl.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button" data-toast-action>${esc(action.label)}</button>` : ''}`;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
      toastAction = null;
    }, seconds * 1000);
  }
  toastEl.addEventListener('click', (e) => {
    if (!e.target.closest('[data-toast-action]') || !toastAction) return;
    const run = toastAction.run;
    toastEl.hidden = true;
    toastAction = null;
    clearTimeout(toastTimer);
    run();
  });

  // ---------- tooltip ----------
  const tip = document.getElementById('tip');
  function hover(d, pointer) {
    if (!d) {
      tip.hidden = true;
      return;
    }
    const html = `<strong>${esc(d.title)}</strong><small>${esc(TYPE_NAMES[d.type] || d.type)} · ${esc(placeName(d.place))}</small>`;
    if (tip.innerHTML !== html) tip.innerHTML = html;
    tip.hidden = false;
    tip.style.transform = `translate(${pointer[0] + 16}px, ${pointer[1] + 16}px)`;
  }

  // ---------- panel: one idea ----------
  panel.querySelector('.close').addEventListener('click', () => {
    if (mode === 'add') hidePanel();
    else onClose();
  });

  body.addEventListener('click', (e) => {
    if (mode !== 'idea') return;
    const remove = e.target.closest('[data-remove]');
    if (remove && current) {
      store.remove(current, remove.dataset.remove);
      return;
    }
    if (e.target.closest('[data-delete-idea]') && current) {
      const title = store.idea(current)?.title || 'Idea';
      const snapshot = store.deleteIdea(current);
      if (snapshot) toast(`Deleted "${title}"`, { label: 'Undo', run: () => store.restoreIdea(snapshot) }, UNDO_SECONDS);
      return;
    }
    const searchButton = e.target.closest('[data-kind]');
    if (searchButton) {
      onSearch({ kind: searchButton.dataset.kind, key: searchButton.dataset.key });
      return;
    }
    const go = e.target.closest('[data-id]');
    if (go) onSelectId(go.dataset.id);
  });
  body.addEventListener('submit', (e) => {
    if (mode !== 'idea' || !e.target.matches('.add-tag')) return;
    e.preventDefault();
    const field = e.target.querySelector('input');
    if (!field || !current) return;
    refocusInput = true;
    if (!store.add(current, field.value)) refocusInput = false;
  });
  body.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && e.target.matches('input, textarea, select')) e.target.blur();
  });

  const neighbour = (id, arrow) => {
    if (!id) return `<span class="muted">${arrow === '←' ? 'Start of string' : 'End of string'}</span>`;
    const d = store.idea(id);
    return `<button type="button" class="link" data-id="${esc(id)}">${arrow === '←' ? '← ' : ''}${esc(d.title)}${arrow === '→' ? ' →' : ''}</button>`;
  };

  function showInsight(id, { keepScroll = false } = {}) {
    const d = store.idea(id);
    if (!d) return;
    current = id;
    mode = 'idea';
    const tags = store.tagsOf(id);
    const chips = tags
      .map((t) => `
        <span class="chip" style="--c:${esc(t.color)}">
          <button type="button" class="chip-name" data-kind="tag" data-key="${esc(t.key)}" title="Search this tag">${esc(t.name)}</button>
          <button type="button" class="chip-x" data-remove="${esc(t.key)}" aria-label="Remove tag ${esc(t.name)}">×</button>
        </span>`)
      .join('');
    const strings = tags
      .map((t) => {
        const ids = store.members(t.key);
        const k = ids.indexOf(id);
        return `
          <li>
            <p class="string-name"><span class="dot" style="--c:${esc(t.color)}"></span>${esc(t.name)} <span class="count">${k + 1} of ${ids.length}</span></p>
            ${neighbour(ids[k - 1], '←')}
            ${neighbour(ids[k + 1], '→')}
          </li>`;
      })
      .join('');
    const place = d.place
      ? `<button type="button" class="inline-link" data-kind="place" data-key="${esc(d.place)}" title="Search this place">${esc(placeName(d.place))}</button>`
      : 'No place';
    const scroll = panel.scrollTop;
    body.innerHTML = `
      <div class="thumb"></div>
      <p class="kind">${esc(TYPE_NAMES[d.type] || d.type)} · ${place}</p>
      <h2 lang="${d.lang === 'zh' ? 'zh' : d.lang === 'fr' ? 'fr' : 'en'}">${esc(d.title)}</h2>
      ${d.body ? `<p class="body-text">${esc(d.body)}</p>` : ''}
      <dl class="meta">
        <dt>When</dt><dd>${esc(fmtDate(d.date))}</dd>
        ${d.feeling ? `<dt>Feeling</dt><dd>${esc(d.feeling)}</dd>` : ''}
        <dt>Language</dt><dd>${esc(LANG_NAMES[d.lang] || 'English')}</dd>
      </dl>
      <h3>Your tags</h3>
      <div class="chips">${chips || '<span class="muted">No tags yet.</span>'}</div>
      <form class="add-tag" autocomplete="off">
        <input name="tag" list="tag-options" maxlength="32" placeholder="Add a tag, press Enter" aria-label="Add a tag">
        <button type="submit">Add</button>
      </form>
      ${strings ? `<h3>Along its strings</h3><ul class="strings">${strings}</ul>` : ''}
      <div class="danger-zone"><button type="button" class="danger" data-delete-idea>Delete idea</button></div>`;
    body.querySelector('.thumb').append(drawThumb(d, mediaColor(d.id), 512));
    panel.hidden = false;
    panel.scrollTop = keepScroll ? scroll : 0;
    renderLists();
  }

  // ---------- panel: add an idea ----------
  function showAddForm() {
    onClose(); // let go of any selected idea first
    current = null;
    mode = 'add';
    const placeOptions = store.places().map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    body.innerHTML = `
      <h2>New idea</h2>
      <form class="idea-form" autocomplete="off" novalidate>
        <fieldset class="types">
          <legend>What is it?</legend>
          ${TYPES.map((t, k) => `
            <label class="type-option"><input type="radio" name="type" value="${t}" ${k === 0 ? 'checked' : ''}><span>${esc(TYPE_NAMES[t])}</span></label>`).join('')}
        </fieldset>

        <div class="field image-field">
          <label for="f-image">Image</label>
          <input id="f-image" name="image" type="file" accept="image/*">
          <div class="preview" hidden></div>
          <label class="check"><input type="checkbox" name="night" checked> Make the paper dark (for sketches and handwriting on paper)</label>
        </div>

        <div class="field">
          <label for="f-title">Title</label>
          <input id="f-title" name="title" maxlength="120" required placeholder="What would you call it?">
        </div>

        <div class="field">
          <label for="f-body" data-body-label>Notes</label>
          <textarea id="f-body" name="body" rows="3" maxlength="2000" placeholder="Optional"></textarea>
        </div>

        <div class="field">
          <label for="f-place">Place</label>
          <select id="f-place" name="place">
            ${placeOptions}
            <option value="">No place</option>
            <option value="__new">New place…</option>
          </select>
          <input name="placeName" maxlength="40" placeholder="Name the new place" aria-label="New place name" hidden>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="f-date">Date</label>
            <input id="f-date" name="date" type="date" value="${today()}">
          </div>
          <div class="field">
            <label for="f-lang">Language</label>
            <select id="f-lang" name="lang">
              ${Object.entries(LANG_NAMES).map(([code, name]) => `<option value="${code}">${esc(name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="f-feeling">Feeling</label>
          <input id="f-feeling" name="feeling" maxlength="30" placeholder="Optional, one word">
        </div>

        <div class="field">
          <label for="f-tags">Tags</label>
          <div class="chips form-chips"></div>
          <input id="f-tags" name="tagInput" list="tag-options" maxlength="32" placeholder="Type a tag, press Enter">
        </div>

        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="primary">Add to the cloud</button>
          <button type="button" data-cancel>Cancel</button>
        </div>
      </form>`;
    panel.hidden = false;
    panel.scrollTop = 0;
    renderLists();
    wireAddForm(body.querySelector('.idea-form'));
    body.querySelector('#f-title').focus();
  }

  function wireAddForm(form) {
    const tags = [];
    const chipBox = form.querySelector('.form-chips');
    const tagInput = form.elements.tagInput;
    const imageField = form.querySelector('.image-field');
    const preview = form.querySelector('.preview');
    const night = form.elements.night;
    const error = form.querySelector('.form-error');
    let image = null; // the loaded <img>

    const typeNow = () => form.querySelector('input[name=type]:checked').value;
    const syncType = () => {
      const type = typeNow();
      imageField.hidden = !IMAGE_TYPES.has(type);
      night.checked = type === 'sketch';
      form.querySelector('[data-body-label]').textContent = WRITING_TYPES.has(type) ? 'The writing' : 'Notes';
      form.elements.body.placeholder = WRITING_TYPES.has(type) ? 'Paste or write it here' : 'Optional';
      form.elements.body.rows = WRITING_TYPES.has(type) ? 6 : 3;
      renderPreview();
    };

    const renderChips = () => {
      chipBox.innerHTML = tags
        .map((name, k) => {
          const color = store.tag(name.toLocaleLowerCase())?.color || '#8b92a6';
          return `<span class="chip" style="--c:${esc(color)}"><span class="chip-name">${esc(name)}</span><button type="button" class="chip-x" data-untag="${k}" aria-label="Remove tag ${esc(name)}">×</button></span>`;
        })
        .join('');
    };
    const addTag = () => {
      const name = tagInput.value.trim().replace(/\s+/g, ' ').slice(0, 32);
      if (name && !tags.some((t) => t.toLocaleLowerCase() === name.toLocaleLowerCase())) tags.push(name);
      tagInput.value = '';
      renderChips();
    };
    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addTag();
      }
    });
    chipBox.addEventListener('click', (e) => {
      const x = e.target.closest('[data-untag]');
      if (!x) return;
      tags.splice(Number(x.dataset.untag), 1);
      renderChips();
    });

    form.elements.place.addEventListener('change', () => {
      const isNew = form.elements.place.value === '__new';
      form.elements.placeName.hidden = !isNew;
      if (isNew) form.elements.placeName.focus();
    });

    function renderPreview() {
      preview.innerHTML = '';
      if (!image || imageField.hidden) {
        preview.hidden = true;
        return;
      }
      preview.append(night.checked ? inkOnNight(image, 384) : squareImage(image, 384));
      preview.hidden = false;
    }
    form.elements.image.addEventListener('change', async () => {
      error.hidden = true;
      const file = form.elements.image.files[0];
      image = null;
      if (file) {
        try {
          image = await loadImage(file);
        } catch (err) {
          error.textContent = err.message;
          error.hidden = false;
        }
      }
      renderPreview();
    });
    night.addEventListener('change', renderPreview);
    form.querySelector('.types').addEventListener('change', syncType);
    syncType();

    form.querySelector('[data-cancel]').addEventListener('click', () => hidePanel());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (tagInput.value.trim()) addTag(); // a tag typed but not yet entered still counts
      const title = form.elements.title.value.trim();
      if (!title) {
        error.textContent = 'Give the idea a title.';
        error.hidden = false;
        form.elements.title.focus();
        return;
      }
      const placeValue = form.elements.place.value;
      const newPlace = placeValue === '__new' ? form.elements.placeName.value.trim() : '';
      if (placeValue === '__new' && !newPlace) {
        error.textContent = 'Name the new place, or pick another one.';
        error.hidden = false;
        form.elements.placeName.focus();
        return;
      }
      const type = typeNow();
      let imageData = null;
      if (image && IMAGE_TYPES.has(type)) {
        const canvas = night.checked ? inkOnNight(image, 384) : squareImage(image, 384);
        imageData = canvas.toDataURL('image/jpeg', 0.86);
      }
      const id = store.addIdea({
        type,
        title,
        body: form.elements.body.value,
        place: newPlace ? '' : placeValue,
        placeName: newPlace,
        date: form.elements.date.value,
        feeling: form.elements.feeling.value,
        lang: form.elements.lang.value,
        image: imageData,
        tags,
      });
      if (id) onAdded(id);
    });
  }

  function hidePanel() {
    current = null;
    mode = null;
    panel.hidden = true;
    renderLists();
  }

  // Re-render after data changes, keeping the panel where it was. The add form is left alone.
  function refresh() {
    if (mode === 'idea' && current) {
      if (store.idea(current)) showInsight(current, { keepScroll: true });
      else hidePanel();
    } else {
      renderLists();
    }
    if (refocusInput) body.querySelector('.add-tag input')?.focus();
    refocusInput = false;
  }

  renderLists();
  return { hover, showInsight, hidePanel, refresh, setSearch, toast, isAdding: () => mode === 'add' };
}
