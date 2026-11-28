// One place to switch the look.
//   'dark'  = Galaxy starfield behind the cloud; panels and idea cards are dark so they sit inside it (default)
//   'light' = the Galaxy's ink stars on paper
// The CSS colours for each theme live in style.css under :root and :root[data-theme="light"].
export const THEME = 'dark';

const THEMES = {
  dark: {
    bg: '#05060a',
    ink: '#eef0f5',
    place: '#eef0f5',
    dust: '#aab3c8',
    dustOpacity: 0.3,
    glow: true, // strings add light like the stars do
    card: { paper: '#0b0d15', paperAlt: '#10131e', ink: '#e8ebf4', faint: 'rgba(232, 235, 244, 0.26)', border: 'rgba(255, 255, 255, 0.16)' },
    label: { bg: 'rgba(6, 7, 12, 0.84)', text: '#eef0f5' },
  },
  light: {
    bg: '#f4f4f1',
    ink: '#16171b',
    place: '#16171b',
    dust: '#8d93a1',
    dustOpacity: 0.45,
    glow: false,
    card: { paper: '#ffffff', paperAlt: '#fffdf7', ink: '#16171b', faint: '#c9cbd1', border: 'rgba(22, 23, 27, 0.16)' },
    label: { bg: 'rgba(255, 255, 255, 0.92)', text: '#16171b' },
  },
};

export const COLORS = THEMES[THEME];

// Settings for the Galaxy background (same names as the React Bits <Galaxy /> props).
export const GALAXY_OPTIONS = {
  density: 1,
  glowIntensity: 0.3,
  flareIntensity: 1,
  starSpeed: 0.5,
  mouseRepulsion: true,
  // Clicking and dragging are used to pick and rotate ideas, so warp is triggered by searches instead.
  clickWarp: false,
  transparent: true,
  lightMode: THEME === 'light',
  backgroundColor: COLORS.bg,
  dpr: 1.5,
};
