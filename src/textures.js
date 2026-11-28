// Canvas drawings used as textures: placeholder thumbnails for ideas, and text labels.
// Colours come from the theme, so in the dark theme every card is a dark "night" card that sits inside
// the starfield (light ink, glowing colour) instead of a white sticker on top of it.
// When real captures exist, swap drawThumb for the actual image (keep it square). For scanned sketches
// or handwriting, run them through inkOnNight() first so the paper disappears and the marks glow.

import { mulberry32, hashString } from './random.js';
import { COLORS } from './theme.js';

export const FONT = '"Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const T = COLORS.card;
const GLOW = COLORS.glow;

// Placeholder thumbnails get a colour from the idea's id, so it never hints at a tag.
const MEDIA_COLORS = ['#2f6fed', '#e0457b', '#17a398', '#f08a24', '#c9a200', '#7b4ae2', '#2e9e5b', '#d6452f'];
export const mediaColor = (id) => MEDIA_COLORS[hashString(id) % MEDIA_COLORS.length];

const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function mix(hexA, hexB, t) {
  const a = rgbOf(hexA);
  const b = rgbOf(hexB);
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// Soft light around whatever is drawn next (dark theme only).
function glow(g, color, blur) {
  if (!GLOW) return;
  g.shadowColor = color;
  g.shadowBlur = blur;
}

function noGlow(g) {
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
}

function wrapText(g, text, x, y, maxWidth, lineHeight, maxLines) {
  // Split on spaces, and break long words (or Chinese text, which has no spaces) into characters.
  const tokens = text.split(/(\s+)/).flatMap((t) => (g.measureText(t).width > maxWidth ? [...t] : [t]));
  const lines = [];
  let line = '';
  for (const t of tokens) {
    if (g.measureText(line + t).width > maxWidth && line.trim()) {
      lines.push(line.trim());
      line = t.trimStart();
    } else {
      line += t;
    }
  }
  if (line.trim()) lines.push(line.trim());
  lines.slice(0, maxLines).forEach((l, k) => {
    const cut = k === maxLines - 1 && lines.length > maxLines;
    g.fillText(cut ? `${l.slice(0, -1)}…` : l, x, y + k * lineHeight);
  });
}

// Each painter draws on a 128 x 128 square.
const PAINTERS = {
  photo(g, d, color, rand) {
    // Dusk tones in the dark theme, daylight in the light theme.
    const sky = g.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, mix(color, T.paper, GLOW ? 0.45 : 0.3));
    sky.addColorStop(1, mix(color, GLOW ? '#ffffff' : T.paper, GLOW ? 0.35 : 0.85));
    g.fillStyle = sky;
    g.fillRect(0, 0, 128, 128);
    glow(g, 'rgba(255, 255, 255, 0.8)', 14);
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    g.beginPath();
    g.arc(30 + rand() * 68, 32 + rand() * 20, 11 + rand() * 8, 0, Math.PI * 2);
    g.fill();
    noGlow(g);
    g.fillStyle = mix(color, GLOW ? '#000000' : '#16171b', GLOW ? 0.7 : 0.55);
    g.beginPath();
    g.moveTo(0, 128);
    const phase = rand() * 6;
    for (let x = 0; x <= 128; x += 16) g.lineTo(x, 84 + Math.sin(x / 20 + phase) * 10 + rand() * 8);
    g.lineTo(128, 128);
    g.closePath();
    g.fill();
  },
  voice(g, d, color, rand) {
    g.fillStyle = GLOW ? T.paperAlt : mix(color, '#ffffff', 0.86);
    g.fillRect(0, 0, 128, 128);
    glow(g, color, 8);
    g.fillStyle = color;
    const bars = 19;
    for (let k = 0; k < bars; k++) {
      const envelope = Math.sin(((k + 0.5) / bars) * Math.PI);
      const h = 8 + envelope * (20 + rand() * 50);
      g.fillRect(14 + k * 5.3, 64 - h / 2, 3.2, h);
    }
    noGlow(g);
  },
  quote(g, d, color) {
    g.fillStyle = T.paper;
    g.fillRect(0, 0, 128, 128);
    glow(g, color, 10);
    g.fillStyle = color;
    g.font = '700 76px Georgia, "Times New Roman", serif';
    g.textBaseline = 'top';
    g.fillText('“', 14, 4);
    noGlow(g);
    g.fillStyle = T.faint;
    [64, 80, 96].forEach((y, k) => g.fillRect(16, y, k === 2 ? 58 : 96, 7));
  },
  note(g, d, color) {
    g.fillStyle = T.paperAlt;
    g.fillRect(0, 0, 128, 128);
    glow(g, color, 6);
    g.fillStyle = color;
    g.fillRect(14, 16, 24, 5);
    noGlow(g);
    g.fillStyle = T.ink;
    g.font = `600 15px ${FONT}`;
    g.textBaseline = 'top';
    wrapText(g, d.title.replace(/^"|"$/g, ''), 14, 30, 100, 18, 5);
  },
  sketch(g, d, color, rand) {
    // Chalk on a night board in the dark theme, pencil on paper in the light theme.
    g.fillStyle = T.paper;
    g.fillRect(0, 0, 128, 128);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      if (k === 0) glow(g, color, 8);
      g.strokeStyle = k === 0 ? color : T.ink;
      g.globalAlpha = k === 0 ? 1 : 0.85;
      g.lineWidth = k === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(14 + rand() * 20, 20 + rand() * 88);
      g.bezierCurveTo(rand() * 128, rand() * 128, rand() * 128, rand() * 128, 94 + rand() * 20, 20 + rand() * 88);
      g.stroke();
      noGlow(g);
    }
    g.globalAlpha = 1;
  },
  palette(g, d, color, rand) {
    g.fillStyle = T.paper;
    g.fillRect(0, 0, 128, 128);
    const hue = rand() * 360;
    for (let k = 0; k < 5; k++) {
      g.fillStyle = `hsl(${(hue + k * 22) % 360}, ${50 + rand() * 30}%, ${30 + k * 11}%)`;
      g.fillRect(12 + k * 21, 14, 19, 100);
    }
  },
  video(g, d, color, rand) {
    g.fillStyle = '#0d0e13';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = mix(color, '#0d0e13', 0.55);
    g.fillRect(12, 104, 104, 6);
    g.fillStyle = color;
    g.fillRect(12, 104, 20 + rand() * 70, 6);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(52, 38);
    g.lineTo(84, 58);
    g.lineTo(52, 78);
    g.closePath();
    g.fill();
  },
};

// The card for an idea. Ideas with an uploaded image show it (once it has loaded, onReady is called so
// a texture can refresh); the rest get a placeholder drawn for their type.
export function drawThumb(insight, color, size = 128, onReady) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.save();
  g.scale(size / 128, size / 128);
  const paint = PAINTERS[insight.type] || PAINTERS.note;
  paint(g, insight, color, mulberry32(hashString(insight.id)));
  g.lineWidth = 2;
  g.strokeStyle = T.border;
  g.strokeRect(1, 1, 126, 126);
  g.restore();
  if (insight.image) {
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, size, size);
      g.lineWidth = Math.max(2, size / 64);
      g.strokeStyle = T.border;
      g.strokeRect(0, 0, size, size);
      onReady?.();
    };
    img.src = insight.image;
  }
  return canvas;
}

// For uploaded photos and colour studies: a square crop from the middle, with the card's border.
export function squareImage(source, size = 384) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const w = source.naturalWidth || source.videoWidth || source.width;
  const h = source.naturalHeight || source.videoHeight || source.height;
  const scale = Math.max(size / w, size / h);
  g.fillStyle = T.paper;
  g.fillRect(0, 0, size, size);
  g.drawImage(source, (size - w * scale) / 2, (size - h * scale) / 2, w * scale, h * scale);
  g.lineWidth = Math.max(2, size / 64);
  g.strokeStyle = T.border;
  g.strokeRect(0, 0, size, size);
  return canvas;
}

// For real uploads: turns a scanned sketch or a photo of handwriting (dark marks on light paper) into a
// square card with light marks on the dark card colour, so it sits in the starfield. The paper drops out,
// pencil and ink become the theme's ink colour. source: an <img>, <canvas>, ImageBitmap or <video>.
export function inkOnNight(source, size = 512, { ink = T.ink, paper = T.paper } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const w = source.naturalWidth || source.videoWidth || source.width;
  const h = source.naturalHeight || source.videoHeight || source.height;
  const scale = Math.max(size / w, size / h); // cover the square, cropping the edges
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  g.drawImage(source, (size - w * scale) / 2, (size - h * scale) / 2, w * scale, h * scale);

  const image = g.getImageData(0, 0, size, size);
  const px = image.data;
  const [ir, ig, ib] = rgbOf(ink);
  const [pr, pg, pb] = rgbOf(paper);
  for (let k = 0; k < px.length; k += 4) {
    const lum = (0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]) / 255;
    // Paper (bright) -> 0, pencil and ink (dark) -> 1, with a soft ramp so shading survives.
    const a = Math.min(1, Math.max(0, (0.9 - lum) / 0.6));
    px[k] = pr + (ir - pr) * a;
    px[k + 1] = pg + (ig - pg) * a;
    px[k + 2] = pb + (ib - pb) * a;
    px[k + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  g.lineWidth = Math.max(2, size / 64);
  g.strokeStyle = T.border;
  g.strokeRect(0, 0, size, size);
  return canvas;
}

// A pill-shaped label: optional glowing dot and thin coloured outline (used for tag and search labels).
export function drawLabel(text, { color = COLORS.label.text, background = COLORS.label.bg, dot = null, border = null, px = 44, weight = 600 } = {}) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = `${weight} ${px}px ${FONT}`;
  g.font = font;
  const padX = px * 0.55;
  const dotR = dot ? px * 0.2 : 0;
  const dotGap = dot ? dotR * 2 + px * 0.32 : 0;
  const margin = GLOW && dot ? px * 0.25 : 0; // room for the dot's glow
  canvas.width = Math.ceil(g.measureText(text).width + padX * 2 + dotGap + margin * 2);
  canvas.height = Math.ceil(px * 1.7 + margin * 2);
  g.font = font; // resizing the canvas resets the context
  g.textBaseline = 'middle';
  const w = canvas.width - margin * 2;
  const h = canvas.height - margin * 2;
  const mid = canvas.height / 2;

  if (background) {
    g.fillStyle = background;
    g.beginPath();
    if (g.roundRect) g.roundRect(margin, margin, w, h, h / 2);
    else g.rect(margin, margin, w, h);
    g.fill();
  }
  if (border) {
    const lw = Math.max(1.5, px * 0.05);
    g.lineWidth = lw;
    g.strokeStyle = border;
    g.globalAlpha = 0.75;
    g.beginPath();
    if (g.roundRect) g.roundRect(margin + lw / 2, margin + lw / 2, w - lw, h - lw, (h - lw) / 2);
    else g.rect(margin + lw / 2, margin + lw / 2, w - lw, h - lw);
    g.stroke();
    g.globalAlpha = 1;
  }
  if (dot) {
    glow(g, dot, px * 0.45);
    g.fillStyle = dot;
    g.beginPath();
    g.arc(margin + padX + dotR, mid, dotR, 0, Math.PI * 2);
    g.fill();
    noGlow(g);
  }
  g.fillStyle = color;
  g.fillText(text, margin + padX + dotGap, mid);
  return canvas;
}
