// Everything outside the canvas: layout toggle, legend, hover tooltip and the detail panel.

import { drawThumb } from './textures.js';

const TYPE_NAMES = { voice: 'Voice memo', photo: 'Photo', quote: 'Quote', note: 'Note', sketch: 'Sketch', video: 'Video' };
const EDGE_NAMES = { cluster: 'big idea', linked: 'you linked', suggested: 'suggested' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDate = (d) => new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function createUI({ clusters, places, graph, onMode, onToggleCluster, onPick, onClose }) {
  const clusterById = new Map(clusters.map((c) => [c.id, c]));
  const placeById = new Map(places.map((p) => [p.id, p]));

  // Layout toggle
  const modeButtons = document.querySelectorAll('[data-mode]');
  modeButtons.forEach((button) =>
    button.addEventListener('click', () => {
      modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      onMode(button.dataset.mode);
    }),
  );

  // Legend: click a big idea to hide / show it
  const legend = document.getElementById('legend-list');
  legend.innerHTML = clusters
    .map((c) => `<li><button type="button" class="key" data-cluster="${esc(c.id)}" aria-pressed="true"><span class="dot" style="--c:${esc(c.color)}"></span>${esc(c.name)}</button></li>`)
    .join('');
  legend.addEventListener('click', (e) => {
    const button = e.target.closest('[data-cluster]');
    if (!button) return;
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    onToggleCluster(button.dataset.cluster, on);
  });

  // Tooltip
  const tip = document.getElementById('tip');
  function hover(node, pointer) {
    if (!node) {
      tip.hidden = true;
      return;
    }
    const sub = node.kind === 'hub'
      ? `Big idea · ${node.degree} insights`
      : `${TYPE_NAMES[node.data.type] || node.data.type} · ${placeById.get(node.data.place)?.name || node.data.place}`;
    const html = `<strong>${esc(node.kind === 'hub' ? node.data.name : node.data.title)}</strong><small>${esc(sub)}</small>`;
    if (tip.innerHTML !== html) tip.innerHTML = html;
    tip.hidden = false;
    tip.style.transform = `translate(${pointer[0] + 16}px, ${pointer[1] + 16}px)`;
  }

  // Detail panel
  const panel = document.getElementById('panel');
  const body = document.getElementById('panel-body');
  panel.querySelector('.close').addEventListener('click', () => onClose());
  body.addEventListener('click', (e) => {
    const button = e.target.closest('[data-id]');
    if (button) onPick(button.dataset.id);
  });

  const linkButton = (node, tag) => `
    <li><button type="button" class="link" data-id="${esc(node.id)}">
      <span class="dot" style="--c:${esc(node.color)}"></span>
      <span class="link-title">${esc(node.kind === 'hub' ? node.data.name : node.data.title)}</span>
      ${tag ? `<span class="tag">${esc(tag)}</span>` : ''}
    </button></li>`;

  function showNode(node) {
    const cluster = clusterById.get(node.cluster);
    if (node.kind === 'hub') {
      const members = node.neighbors.map((n) => graph.nodes[n.index]);
      body.innerHTML = `
        <p class="kind"><span class="dot" style="--c:${esc(cluster.color)}"></span>Big idea</p>
        <h2>${esc(cluster.name)}</h2>
        <p class="muted">${members.length} insights captured in this direction.</p>
        <ul class="links">${members.map((m) => linkButton(m, TYPE_NAMES[m.data.type])).join('')}</ul>`;
    } else {
      const d = node.data;
      const links = node.neighbors.map((n) => linkButton(graph.nodes[n.index], EDGE_NAMES[n.kind]));
      body.innerHTML = `
        <div class="thumb"></div>
        <p class="kind"><span class="dot" style="--c:${esc(cluster.color)}"></span>${esc(TYPE_NAMES[d.type] || d.type)} · ${esc(cluster.name)}</p>
        <h2 lang="${d.lang === 'zh' ? 'zh' : 'en'}">${esc(d.title)}</h2>
        ${d.body ? `<p>${esc(d.body)}</p>` : ''}
        <dl class="meta">
          <dt>Where</dt><dd>${esc(placeById.get(d.place)?.name || d.place)}</dd>
          <dt>When</dt><dd>${esc(fmtDate(d.date))}</dd>
          <dt>Feeling</dt><dd>${esc(d.feeling)}</dd>
          <dt>Language</dt><dd>${d.lang === 'zh' ? 'Mandarin' : 'English'}</dd>
        </dl>
        <h3>Connected</h3>
        <ul class="links">${links.join('')}</ul>`;
      body.querySelector('.thumb').append(drawThumb(d, node.color, 512));
    }
    panel.hidden = false;
    panel.scrollTop = 0;
  }

  function hidePanel() {
    panel.hidden = true;
  }

  return { hover, showNode, hidePanel };
}
