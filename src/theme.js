// One place to switch the look.
//   'dark'  = glowing Galaxy starfield behind the cloud (default)
//   'light' = the Galaxy's ink stars on paper
// The CSS colours for each theme live in style.css under :root and :root[data-theme="light"].
export const THEME = 'dark';

const THEMES = {
  dark: { bg: '#05060a', ink: '#eef0f5', place: '#eef0f5', dust: '#aab3c8', dustOpacity: 0.3 },
  light: { bg: '#f4f4f1', ink: '#16171b', place: '#16171b', dust: '#8d93a1', dustOpacity: 0.45 },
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
