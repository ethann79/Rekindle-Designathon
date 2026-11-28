// Resting positions from the Figma spatial collection in its 1440 × 900 viewport.
// Each row gives the left, top, width, height, depth, tilt, and opacity of one idea.
export const placement = [
  [550.83, 293.42, 75, 102.5, 220, -3.4, 0.98],
  [906.22, 125.11, 62, 62, -500, -1.7, 0.78],
  [1030.75, 344.75, 82.5, 82.5, -120, 0, 0.98],
  [698.29, 533.91, 109.2, 62.4, 320, 1.7, 0.98],
  [229.6, 168.5, 55.8, 63, -450, 3.4, 0.78],
  [-42.99, 480.46, 69.6, 88.8, -650, -3.4, 0.6],
  [415.5, 613.06, 117, 93, 160, -1.7, 0.98],
  [1309.61, 584.82, 63, 64.8, -350, 0, 0.78],
  [892.73, 690.97, 131.2, 86.4, 150, 1.7, 0.98],
  [633.5, 374.5, 68, 76, -900, 3.4, 0.6],
  [833.77, 218.48, 55.8, 52.2, -750, -3.4, 0.6],
  [1251.67, 133.36, 80, 48, -650, -1.7, 0.6],
  [295.7, 671.8, 73.6, 98.9, 250, 0, 0.98],
  [1032.61, 885.67, 117, 75, 130, 1.7, 0.98],
  [538.28, 912.81, 64, 68, -650, 3.4, 0.6],
  [763.5, 871.75, 108, 99, -150, -3.4, 0.98],
  [456, 882.13, 72, 98.4, 280, -1.7, 0.98],
  [1452.89, 1294, 62, 62, -700, 0, 0.6],
  [635.96, 1143.73, 79.2, 79.2, -200, 1.7, 0.98],
  [75.63, 1348.6, 92.4, 52.8, -420, 3.4, 0.78],
  [847.77, 1094.44, 86.8, 98, 220, -3.4, 0.98],
  [473.78, 1639.67, 58, 74, -500, -1.7, 0.78],
  [1071.81, 1551.69, 93.6, 74.4, -250, 0, 0.98],
  [684.5, 1353.6, 98, 100.8, 180, 1.7, 0.98],
  [-12.14, 209.08, 78.72, 51.84, -350, 3.4, 0.78],
  [1203.58, 368.28, 59.84, 66.88, 220, -3.4, 0.98],
  [596.2, 702.35, 57.04, 53.36, -650, -1.7, 0.6],
  [328.4, 408.37, 83.2, 49.92, -200, 0, 0.98],
  [1061.33, 520.33, 64, 86, -600, 1.7, 0.78],
  [412.58, 97.67, 59.28, 38, -700, 3.4, 0.6],
  [847.18, 842.94, 51.2, 54.4, -950, -3.4, 0.6],
  [168.32, 1020.96, 63.36, 58.08, -600, -1.7, 0.78],
  [641.07, 160.1, 91.2, 79.8, -200, 0, 0.98],
  [1180.84, 751.66, 91.2, 79.8, -320, 1.7, 0.78],
  [207.73, 532.32, 91.2, 79.8, -200, 3.4, 0.98],
  [882, 1078.83, 96, 84, -300, -3.4, 0.78]
];

const photos = [
  "Afternoon light",
  "Ceramic forms",
  "Shadows are drawings",
  "A little blue",
  "Poppy studies",
  "Leaf geometry",
  "Soft folds",
  "Blossom season",
  "Edges of the coast",
  "Concrete and quiet",
  "Texture notes",
  "Pink hour",
  "A softer staircase",
  "Layers of distance",
  "Everyday rituals",
  "Blue meets yellow"
];
const notes = [
  "Light changes everything",
  "A quieter kind of colour",
  "Objects that listen",
  "Collect first, connect later"
];
const places = ['Toronto', 'Kyoto'];
const threads = [
  [24, 4], [27, 0, 9, 10, 32], [2, 28, 3, 26], [34, 6, 12],
  [14, 30], [33, 8, 15], [17, 7, 23], [19, 21, 5], [13, 31, 35], [16, 18, 20, 22],
];
const themes = ['colour', 'light', 'rhythm', 'texture', 'clay', 'coast', 'spring', 'botanical', 'distance', 'form'];
export const seed = {
  places: places.map(name => ({ id: name, name })),
  tags: themes.map(name => ({name, color: '#9c958a'})),
  ideas: placement.map((_, index) => ({
    id: 'folio-' + index,
    type: index < 32 ? 'photo' : 'note',
    title: index < 32 ? photos[index % 16] : notes[index - 32],
    place: places[index % 4 === 1 ? 1 : 0],
    body: index < 32 ? '' : notes[index - 32],
    date: '2026-11-' + String(28 - Math.floor(index / 2)).padStart(2, '0'),
    tags: themes.filter((_, i) => threads[i].includes(index)),
  })),
};

export function slotOf(idea) {
  const match = /^folio-(\d+)$/.exec(idea.id);
  return match && placement[Number(match[1])] ? Number(match[1]) : -1;
}
