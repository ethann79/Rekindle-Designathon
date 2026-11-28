// One place to switch the look.
//   'dark'  = glowing Particles behind the cloud; panels and idea cards are dark so they sit inside it (default)
//   'light' = the Particles drawn as ink on paper
// The CSS colours for each theme live in style.css under :root and :root[data-theme="light"].
export const THEME = 'light';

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
    bg: '#faf9f6',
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

// Settings for the Particles background (same names as the React Bits <Particles /> props).
export const PARTICLE_OPTIONS = {
  particleColors: ['#ffffff'],
  particleCount: 200,
  particleSpread: 10,
  speed: 0.1,
  particleBaseSize: 100,
  glow: 0.5,
  twinkle: 0.3,
  moveParticlesOnHover: true,
  hoverEffect: 'parallax',
  // Clicking and dragging are used to pick and rotate ideas, so bursts of light come from searches
  // and new ideas instead of every click.
  clickBurst: false,
  lightMode: THEME === 'light',
  pixelRatio: 1.5,
};
