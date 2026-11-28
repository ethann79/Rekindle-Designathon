// Canvas drawings used as textures: placeholder thumbnails for ideas, and text labels.
// When real captures exist, replace drawThumb with the actual image (keep it square).

import { mulberry32, hashString } from './random.js';

export const FONT = '"Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = '#16171b';

// Placeholder thumbnails get a colour from the idea's id, so it never hints at a tag.
const MEDIA_COLORS = ['#2f6fed', '#e0457b', '#17a398', '#f08a24', '#c9a200', '#7b4ae2', '#2e9e5b', '#d6452f'];
export const mediaColor = (id) => MEDIA_COLORS[hashString(id) % MEDIA_COLORS.length];

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ch = (v, shift) => (v >> shift) & 255;
  const lerp = (shift) => Math.round(ch(a, shift) + (ch(b, shift) - ch(a, shift)) * t);
  return `rgb(${lerp(16)}, ${lerp(8)}, ${lerp(0)})`;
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
    const sky = g.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, mix(color, '#ffffff', 0.3));
    sky.addColorStop(1, mix(color, '#ffffff', 0.85));
    g.fillStyle = sky;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.arc(30 + rand() * 68, 32 + rand() * 20, 11 + rand() * 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = mix(color, INK, 0.55);
    g.beginPath();
    g.moveTo(0, 128);
    const phase = rand() * 6;
    for (let x = 0; x <= 128; x += 16) g.lineTo(x, 84 + Math.sin(x / 20 + phase) * 10 + rand() * 8);
    g.lineTo(128, 128);
    g.closePath();
    g.fill();
  },
  voice(g, d, color, rand) {
    g.fillStyle = mix(color, '#ffffff', 0.86);
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = color;
    const bars = 19;
    for (let k = 0; k < bars; k++) {
      const envelope = Math.sin(((k + 0.5) / bars) * Math.PI);
      const h = 8 + envelope * (20 + rand() * 50);
      g.fillRect(14 + k * 5.3, 64 - h / 2, 3.2, h);
    }
  },
  quote(g, d, color) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = color;
    g.font = '700 76px Georgia, "Times New Roman", serif';
    g.textBaseline = 'top';
    g.fillText('“', 14, 4);
    g.fillStyle = '#c9cbd1';
    [64, 80, 96].forEach((y, k) => g.fillRect(16, y, k === 2 ? 58 : 96, 7));
  },
  note(g, d, color) {
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = color;
    g.fillRect(14, 16, 24, 5);
    g.fillStyle = INK;
    g.font = `600 15px ${FONT}`;
    g.textBaseline = 'top';
    wrapText(g, d.title.replace(/^"|"$/g, ''), 14, 30, 100, 18, 5);
  },
  sketch(g, d, color, rand) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = k === 0 ? color : '#2a2c33';
      g.lineWidth = k === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(14 + rand() * 20, 20 + rand() * 88);
      g.bezierCurveTo(rand() * 128, rand() * 128, rand() * 128, rand() * 128, 94 + rand() * 20, 20 + rand() * 88);
      g.stroke();
    }
  },
  palette(g, d, color, rand) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    const hue = rand() * 360;
    for (let k = 0; k < 5; k++) {
      g.fillStyle = `hsl(${(hue + k * 22) % 360}, ${50 + rand() * 30}%, ${30 + k * 11}%)`;
      g.fillRect(12 + k * 21, 14, 19, 100);
    }
  },
  video(g, d, color, rand) {
    g.fillStyle = '#17181c';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = mix(color, '#17181c', 0.55);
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

export function drawThumb(insight, color, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.scale(size / 128, size / 128);
  const paint = PAINTERS[insight.type] || PAINTERS.note;
  paint(g, insight, color, mulberry32(hashString(insight.id)));
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(22, 23, 27, 0.16)';
  g.strokeRect(1, 1, 126, 126);
  return canvas;
}

export function drawLabel(text, { color = INK, background = null, px = 44, weight = 600 } = {}) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = `${weight} ${px}px ${FONT}`;
  g.font = font;
  const padX = px * 0.5;
  canvas.width = Math.ceil(g.measureText(text).width + padX * 2);
  canvas.height = Math.ceil(px * 1.7);
  g.font = font; // resizing the canvas resets the context
  g.textBaseline = 'middle';
  if (background) {
    g.fillStyle = background;
    g.beginPath();
    if (g.roundRect) g.roundRect(0, 0, canvas.width, canvas.height, canvas.height / 2);
    else g.rect(0, 0, canvas.width, canvas.height);
    g.fill();
  }
  g.fillStyle = color;
  g.fillText(text, padX, canvas.height / 2);
  return canvas;
}
