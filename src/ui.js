// Everything outside the canvas: search box, tag + place lists, hover tooltip and the idea panel.

import { drawThumb, mediaColor } from './textures.js';

const TYPE_NAMES = { sketch: 'Sketch', photo: 'Photo', palette: 'Colour study', note: 'Writing', quote: 'Quote', voice: 'Voice note', video: 'Video' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDate = (d) => new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function createUI({ insights, places, store, onSearch, onClearSearch, onSelectId, onPreviewTag, onClose, onZoom, onRecenter }) {
  const byId = new Map(insights.map((d) => [d.id, d]));
  const placeById = new Map(places.map((p) => [p.id, p]));
  const placeCount = (id) => insights.filter((d) => d.place === id).length;
  let current = null; // id of the idea open in the panel
  let search = null; // { kind, key } of the active search
  let refocusInput = false;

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
    const placeOptions = places.map((p) => ({ kind: 'place', key: p.id, name: p.name, color: null, count: placeCount(p.id), score: score(p.name) }));
    return [...tagOptions, ...placeOptions].filter((o) => o.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
  }

  function renderSuggest() {
    options = matches(input.value);
    highlighted = 0;
    if (!options.length) {
      suggest.innerHTML = '<li class="none">No tag or place matches</li>';
    } else {
      suggest.innerHTML = options
        .map((o, k) => `
          <li role="option" id="opt-${k}" data-k="${k}" aria-selected="${k === highlighted}">
            <span class="dot${o.kind === 'place' ? ' place' : ''}" style="--c:${esc(o.color || '#16171b')}"></span>
            <span class="opt-name">${esc(o.name)}</span>
            <span class="opt-kind">${o.kind === 'tag' ? 'Tag' : 'Place'} · ${o.count}</span>
          </li>`)
        .join('');
    }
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

  function renderLists() {
    const tags = store.tags();
    const lit = new Set(current ? store.tagsOf(current).map((t) => t.key) : []);
    const pressed = (kind, key) => String(!!search && search.kind === kind && search.key === key);
    tagList.innerHTML = tags.length
      ? tags.map((t) => `
          <li><button type="button" class="row${lit.has(t.key) ? ' lit' : ''}" style="--c:${esc(t.color)}" data-kind="tag" data-key="${esc(t.key)}" aria-pressed="${pressed('tag', t.key)}">
            <span class="dot" style="--c:${esc(t.color)}"></span><span class="row-name">${esc(t.name)}</span><span class="count">${t.count}</span>
          </button></li>`).join('')
      : '<li class="empty">No tags yet. Open an idea to add one.</li>';
    placeList.innerHTML = places
      .map((p) => `
        <li><button type="button" class="row" data-kind="place" data-key="${esc(p.id)}" aria-pressed="${pressed('place', p.id)}">
          <span class="dot place"></span><span class="row-name">${esc(p.name)}</span><span class="count">${placeCount(p.id)}</span>
        </button></li>`).join('');
    datalist.innerHTML = tags.map((t) => `<option value="${esc(t.name)}"></option>`).join('');
  }

  const listClick = (e) => {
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
  document.getElementById('reset-tags').addEventListener('click', () => store.reset());

  // ---------- view controls ----------
  document.querySelector('[data-zoom=in]').addEventListener('click', () => onZoom(0.75));
  document.querySelector('[data-zoom=out]').addEventListener('click', () => onZoom(1.33));
  document.querySelector('[data-recenter]').addEventListener('click', () => onRecenter());

  // ---------- tooltip ----------
  const tip = document.getElementById('tip');
  function hover(d, pointer) {
    if (!d) {
      tip.hidden = true;
      return;
    }
    const html = `<strong>${esc(d.title)}</strong><small>${esc(TYPE_NAMES[d.type] || d.type)} · ${esc(placeById.get(d.place)?.name || d.place)}</small>`;
    if (tip.innerHTML !== html) tip.innerHTML = html;
    tip.hidden = false;
    tip.style.transform = `translate(${pointer[0] + 16}px, ${pointer[1] + 16}px)`;
  }

  // ---------- idea panel ----------
  const panel = document.getElementById('panel');
  const body = document.getElementById('panel-body');
  panel.querySelector('.close').addEventListener('click', () => onClose());

  body.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-remove]');
    if (remove && current) {
      store.remove(current, remove.dataset.remove);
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
    e.preventDefault();
    const field = e.target.querySelector('input');
    if (!field || !current) return;
    refocusInput = true;
    if (!store.add(current, field.value)) refocusInput = false;
  });
  body.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && e.target.matches('input')) e.target.blur();
  });

  const neighbour = (id, arrow) => {
    if (!id) return `<span class="muted">${arrow === '←' ? 'Start of string' : 'End of string'}</span>`;
    const d = byId.get(id);
    return `<button type="button" class="link" data-id="${esc(id)}">${arrow === '←' ? '← ' : ''}${esc(d.title)}${arrow === '→' ? ' →' : ''}</button>`;
  };

  function showInsight(id, { keepScroll = false } = {}) {
    const d = byId.get(id);
    if (!d) return;
    current = id;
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
    const scroll = panel.scrollTop;
    body.innerHTML = `
      <div class="thumb"></div>
      <p class="kind">${esc(TYPE_NAMES[d.type] || d.type)} ·
        <button type="button" class="inline-link" data-kind="place" data-key="${esc(d.place)}" title="Search this place">${esc(placeById.get(d.place)?.name || d.place)}</button></p>
      <h2 lang="${d.lang === 'zh' ? 'zh' : 'en'}">${esc(d.title)}</h2>
      ${d.body ? `<p>${esc(d.body)}</p>` : ''}
      <dl class="meta">
        <dt>When</dt><dd>${esc(fmtDate(d.date))}</dd>
        <dt>Feeling</dt><dd>${esc(d.feeling)}</dd>
        <dt>Language</dt><dd>${d.lang === 'zh' ? 'Mandarin' : 'English'}</dd>
      </dl>
      <h3>Your tags</h3>
      <div class="chips">${chips || '<span class="muted">No tags yet.</span>'}</div>
      <form class="add-tag" autocomplete="off">
        <input name="tag" list="tag-options" maxlength="32" placeholder="Add a tag, press Enter" aria-label="Add a tag">
        <button type="submit">Add</button>
      </form>
      ${strings ? `<h3>Along its strings</h3><ul class="strings">${strings}</ul>` : ''}`;
    body.querySelector('.thumb').append(drawThumb(d, mediaColor(d.id), 512));
    panel.hidden = false;
    panel.scrollTop = keepScroll ? scroll : 0;
    renderLists();
  }

  function hidePanel() {
    current = null;
    panel.hidden = true;
    renderLists();
  }

  // Re-render after tags change, keeping the panel where it was.
  function refresh() {
    if (current) showInsight(current, { keepScroll: true });
    else renderLists();
    if (refocusInput) body.querySelector('.add-tag input')?.focus();
    refocusInput = false;
  }

  renderLists();
  return { hover, showInsight, hidePanel, refresh, setSearch };
}
