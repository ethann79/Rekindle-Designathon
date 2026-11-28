import { placement, slotOf } from './collection.js';

const atlasUrl = new URL('../assets/photos.png', import.meta.url).href;
const images = new Map();

function loadImage(url) {
  if (!images.has(url)) {
    images.set(url, new Promise((resolve, reject) => {
      const image = new Image();
      // Lets canvases use images served from another origin (some hosts redirect large files),
      // otherwise WebGL refuses the "tainted" canvas and the card stays blank.
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    }));
  }
  return images.get(url);
}

export function hasPhoto(idea) {
  const index = slotOf(idea);
  return Boolean(idea.image) || (index >= 0 && index < 32);
}

// Use the same atlas crop in the webring, the search list, and the reader.
async function drawPhoto(ctx, idea, width, height) {
  const index = slotOf(idea);
  const source = await loadImage(idea.image || atlasUrl);
  const tile = index % 16;
  const cellWidth = idea.image ? source.width : source.width / 4;
  const cellHeight = idea.image ? source.height : source.height / 4;
  const x = idea.image ? 0 : tile % 4 * cellWidth;
  const y = idea.image ? 0 : Math.floor(tile / 4) * cellHeight;
  const scale = Math.max(width / cellWidth, height / cellHeight);
  const sw = width / scale, sh = height / scale;
  ctx.drawImage(source, x + (cellWidth - sw) / 2, y + (cellHeight - sh) / 2, sw, sh, 0, 0, width, height);
}

export function preview(element, idea) {
  element.replaceChildren();
  if (!hasPhoto(idea)) return;
  const canvas = document.createElement('canvas');
  canvas.width = element.classList.contains('thumb') ? 96 : 800;
  canvas.height = element.classList.contains('thumb') ? 96 : 450;
  element.append(canvas);
  drawPhoto(canvas.getContext('2d'), idea, canvas.width, canvas.height).catch(() => canvas.remove());
}

export function nodeArt(idea, ready) {
  const index = slotOf(idea);
  const [, , w, h] = placement[index] || [0, 0, 74, 68];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(300 * w / h);
  canvas.height = 300;
  const ctx = canvas.getContext('2d'), width = canvas.width, height = canvas.height;
  if (hasPhoto(idea)) {
    const mask = new URL('../assets/masks/' + (index >= 0 && index < 32 ? index : 6) + '.svg', import.meta.url);
    Promise.all([drawPhoto(ctx, idea, width, height), loadImage(mask.href)]).then(([, image]) => {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(image, 0, 0, width, height);
      ready();
    }).catch(() => ready());
    return canvas;
  }
  ctx.fillStyle = ['#eee9de', '#f5e7de', '#ece8dc', '#e5ebdf'][Math.max(index - 32, 0) % 4];
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, [40, 17, 4, 20]);
  ctx.fill();
  ctx.fillStyle = '#393c34';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 55px "Instrument Serif", Georgia, serif';
  const seedLines = [['light changes', 'everything'], ['a quieter', 'kind', 'of colour'], ['objects', 'that listen'], ['collect first,', 'connect later']];
  const lines = seedLines[index - 32] || [''];
  for (const word of (seedLines[index - 32] ? [] : (idea.body || idea.title).toLowerCase().split(/\s+/))) {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (ctx.measureText(next).width > width * .84 && lines.at(-1)) {
      if (lines.length === 3) { lines[2] += '…'; break; }
      lines.push(word);
    } else lines[lines.length - 1] = next;
  }
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * 55, width * .87));
  return canvas;
}
