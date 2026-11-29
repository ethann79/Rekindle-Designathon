import { isWriting, placement, slotOf } from './collection.js';

const atlasUrl = new URL('../assets/photos.png', import.meta.url).href;
const images = new Map();
const paper = ['#eee9de', '#f5e7de', '#ece8dc', '#e5ebdf'];
// The "Write" icon from assets/icons/note.svg (16 × 16), so writing cards match the rest of the interface.
const writingIcon = 'M13.3333 6L9.33333 2H4C3.64638 2 3.30724 2.14048 3.05719 2.39052C2.80714 2.64057 2.66667 2.97971 2.66667 3.33333V12.6667C2.66667 13.0203 2.80714 13.3594 3.05719 13.6095C3.30724 13.8595 3.64638 14 4 14H12C12.3536 14 12.6928 13.8595 12.9428 13.6095C13.1929 13.3594 13.3333 13.0203 13.3333 12.6667V6ZM9.33333 2V6H13.3333M5.33333 8.66667H10.6667M5.33333 11.3333H8.66667';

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

// Fill the canvas with one cell of an image, cropped from the middle.
function drawCover(ctx, source, [x, y, cellWidth, cellHeight], width, height) {
  const scale = Math.max(width / cellWidth, height / cellHeight);
  const sw = width / scale, sh = height / scale;
  ctx.drawImage(source, x + (cellWidth - sw) / 2, y + (cellHeight - sh) / 2, sw, sh, 0, 0, width, height);
}

// Use the same atlas crop in the webring, the search list, and the reader.
async function drawPhoto(ctx, idea, width, height) {
  const tile = slotOf(idea) % 16;
  const source = await loadImage(idea.image || atlasUrl);
  const cell = idea.image
    ? [0, 0, source.width, source.height]
    : [tile % 4 * source.width / 4, Math.floor(tile / 4) * source.height / 4, source.width / 4, source.height / 4];
  drawCover(ctx, source, cell, width, height);
}

// A photo of the idea itself, or else the photo of the place it came from (a path like assets/places/…,
// or a photo the artist added, as a data URL).
// Writing ideas without either show the writing icon in small thumbnails.
export function preview(element, idea, placePhoto = null) {
  element.replaceChildren();
  const own = hasPhoto(idea);
  element.classList.toggle('writing', !own && !placePhoto && idea.type === 'note');
  if (!own && !placePhoto) return;
  const canvas = document.createElement('canvas');
  canvas.width = element.classList.contains('thumb') ? 96 : 800;
  canvas.height = element.classList.contains('thumb') ? 96 : 576; // the reader's 1.39 frame
  element.append(canvas);
  const ctx = canvas.getContext('2d');
  const drawn = own
    ? drawPhoto(ctx, idea, canvas.width, canvas.height)
    : loadImage(placePhoto.startsWith('data:') ? placePhoto : new URL('../' + placePhoto, import.meta.url).href)
      .then(source => drawCover(ctx, source, [0, 0, source.width, source.height], canvas.width, canvas.height));
  drawn.catch(() => canvas.remove());
}

// A paper card like the written notes, with the writing icon in the middle.
function drawWriting(ctx, index, width, height) {
  ctx.fillStyle = paper[index % paper.length];
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, [40, 17, 4, 20]);
  ctx.fill();
  const size = height * .44, unit = size / 16;
  ctx.save();
  ctx.translate((width - size) / 2, (height - size) / 2);
  ctx.scale(unit, unit);
  ctx.strokeStyle = '#30352f';
  ctx.lineWidth = 1.1; // a touch finer than the 16px UI icon, since it's drawn larger here
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(writingIcon));
  ctx.restore();
}

export function nodeArt(idea, ready) {
  const index = slotOf(idea);
  const [, , w, h] = placement[index] || [0, 0, 74, 68];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(300 * w / h);
  canvas.height = 300;
  const ctx = canvas.getContext('2d'), width = canvas.width, height = canvas.height;
  if (isWriting(idea)) {
    drawWriting(ctx, index, width, height);
    return canvas;
  }
  if (hasPhoto(idea)) {
    const mask = new URL('../assets/masks/' + (index >= 0 && index < 32 ? index : 6) + '.svg', import.meta.url);
    Promise.all([drawPhoto(ctx, idea, width, height), loadImage(mask.href)]).then(([, image]) => {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(image, 0, 0, width, height);
      ready();
    }).catch(() => ready());
    return canvas;
  }
  ctx.fillStyle = paper[Math.max(index - 32, 0) % 4];
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, [40, 17, 4, 20]);
  ctx.fill();
  ctx.fillStyle = '#393c34';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 55px "Instrument Serif", Georgia, serif';
  const seedLines = [['light changes', 'everything'], ['a quieter', 'kind', 'of colour'], ['objects', 'that listen'], ['collect first,', 'connect later']];
  const text = (idea.body || idea.title).toLowerCase();
  const original = seedLines[index - 32];
  const lines = original?.join(' ') === text ? original : [''];
  for (const word of (lines === original ? [] : text.split(/\s+/))) {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (ctx.measureText(next).width > width * .84 && lines.at(-1)) {
      if (lines.length === 3) { lines[2] += '…'; break; }
      lines.push(word);
    } else lines[lines.length - 1] = next;
  }
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * 55, width * .87));
  return canvas;
}
