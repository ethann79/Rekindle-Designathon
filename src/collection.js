import { GLOBE_RADIUS, cloudPoint, spreadOut } from './layout.js';

// Resting positions from the Figma spatial collection in its 1440 × 900 viewport.
// Each row gives the left, top, width, height, depth, tilt, and opacity of one idea.
const collage = [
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

// Writing ideas gathered at five places. Each place keeps the photo taken there, and the ideas
// themselves show the writing symbol in the collection.
// Rows: title, date (MM/DD/YYYY), context, tags, resting pose (same columns as the collage above).
const memoryPlaces = [
  {
    id: 'place-stairs', name: 'Wooden stairs and ping-pong table', photo: 'assets/places/stairs.jpg',
    memories: [
      ["Footsteps on the stairs", "11/28/2026", "Someone came down the stairs two at a time. I looked up before I remembered you don’t come here anymore.", "sound · absence · familiarity", [264.35, 293.61, 58, 50.8, -350, -3.4, 0.78]],
      ["Under the ping-pong table", "11/05/2026", "The ball rolled under the table and we kept arguing about whose point it was. I think we both wanted an excuse to keep playing.", "play · friendship", [86.75, 116.82, 66, 54.1, -350, -3.4, 0.78]],
      ["The glowing handrail", "05/28/2026", "The light follows every turn in the handrail. Draw it continuing past the top step, up to a floor nobody else can see.", "light · architecture · illustration", [256.87, 427.5, 78, 64, 40, -1.7, 0.98]],
      ["Stool by the window", "12/01/2025", "I put my bag on the stool beside me. When someone asked if the seat was taken, I almost said yes.", "waiting · absence · empty seats", [1440.24, 107.99, 66, 66, -420, -1.7, 0.78]],
      ["Foosball players", "09/30/2026", "Draw the foosball table after the room closes. The little players finally turn their heads and look at the people they’ve stood next to for years.", "play · strangers · illustration", [536.92, 453.99, 58, 58, -200, 3.4, 0.78]],
      ["Quantum communication poster", "07/24/2026", "The poster says ‘Quantum Communication.’ I’ve spent ten minutes trying to text ‘Are you still coming?’ without sounding like I’ve spent ten minutes trying.", "waiting · communication · awkwardness", [333.58, 797.18, 62, 50.8, -200, -1.7, 0.78]],
      ["Warm stairs, blue windows", "10/03/2025", "The stairs are orange and the windows are winter blue. Paint someone standing right where the two colours meet.", "light · colour · illustration", [898.02, 615.58, 70, 57.4, 40, 3.4, 0.98]],
    ],
  },
  {
    id: 'place-atrium', name: 'Glass atrium', photo: 'assets/places/atrium.jpg',
    memories: [
      ["The second ceiling", "11/20/2026", "The glass wall reflects the whole steel roof. Draw somebody walking through the atrium whose reflection stops halfway to look up.", "reflections · architecture · illustration", [646.74, 930.81, 66, 57.8, 120, 3.4, 0.98]],
      ["A laugh from downstairs", "11/11/2025", "Someone downstairs laughed exactly like my sister. I knew she was hours away and still leaned over to check.", "sound · family · familiarity", [625.57, 1295.83, 62, 54.2, -120, -3.4, 0.98]],
      ["Pink jacket", "01/02/2026", "All that grey stone, then one person in a bright pink jacket. Try that in an illustration where someone spots the person they’ve been waiting for.", "colour · waiting · illustration", [263.76, 926.87, 74, 64.8, 120, 0, 0.98]],
      ["Light by the doors", "01/31/2026", "The sunlight moved a whole floor tile while I sat here. Use the same panel twice in a comic and change only where the light falls.", "light · time passing · comics", [400.83, 1070.17, 78, 68.2, 200, -1.7, 0.98]],
      ["Holding the door", "10/29/2026", "From up here I can see someone holding the door for a person still halfway across the atrium. There’s a distance where walking turns into a little apology jog.", "strangers · small gestures · awkwardness", [765.43, 1326.55, 70, 61.2, -280, 3.4, 0.78]],
    ],
  },
  {
    id: 'place-lecture-hall', name: 'Lecture hall', photo: 'assets/places/lecture-hall.jpg',
    memories: [
      ["The last slice", "06/06/2026", "Three people checked the pizza box and closed it again. Write a group of friends who show they care by refusing to take the last slice.", "friendship · small gestures · writing", [1016.03, 1093.69, 66, 57.8, 200, 3.4, 0.98]],
      ["Blue coat on the desk", "07/09/2026", "From the back row, the blue coat looked like someone had put their head down. I caught myself lowering my voice.", "absence · quiet · mistaken identity", [1293.24, 1244.88, 66, 54.1, -120, 3.4, 0.98]],
      ["Same room, different seat", "12/08/2025", "Comic idea. Same student, same lecture hall. Front row in September, next to a friend by October, alone by the door in December.", "empty seats · time passing · comics", [1288.89, 1000.78, 62, 54.2, -200, -1.7, 0.78]],
    ],
  },
  {
    id: 'place-path', name: 'Tree-lined path and bench', photo: 'assets/places/path.jpg',
    memories: [
      ["The wooden arch", "05/01/2025", "I still take the path under the arch, even when the other way is quicker. Give a character a route they keep taking for a reason they’ve never told anyone.", "routine · familiarity · writing", [228.41, 1439.65, 74, 64.8, 40, -3.4, 0.98]],
      ["The last brown leaves", "11/15/2026", "There’s one little bunch of leaves still hanging on. I want to draw just those in colour and do the rest of the tree in pencil.", "colour · seasons · illustration", [641.41, 1819.37, 62, 62, -350, -3.4, 0.78]],
      ["Cold bench", "02/12/2026", "I sat down and immediately wished I’d brought gloves. Remember how you used to bring a second pair because you knew I’d forget.", "absence · small gestures · cold", [424.64, 1354.73, 78, 78, 200, -1.7, 0.98]],
      ["Plaque on the boulder", "02/28/2026", "I’ve walked past that rock for months. Today I noticed the plaque. There’s something nice about putting a name where people only find it if they slow down.", "memory · noticing · routine", [261.47, 1181, 74, 60.7, 260, -1.7, 0.98]],
      ["Windows through the branches", "04/09/2026", "Now that the leaves are down, I can see how many windows face this bench. I wonder how many people have been looking at this same spot from the other side all semester.", "perspective · seasons · strangers", [548.74, 1446.57, 74, 64.8, 40, -3.4, 0.98]],
    ],
  },
  {
    id: 'place-lounge', name: 'Lounge with couches', photo: 'assets/places/lounge.jpg',
    memories: [
      ["Past, Present, Future", "11/25/2026", "The display case says ‘Past Present Future.’ Draw this lounge in three different years and leave the same dent in the couch cushion.", "memory · time passing · comics", [895.25, 1558.12, 66, 66, -350, 3.4, 0.78]],
      ["Through the glass", "11/20/2026", "From the couch, the window frames divide the hallway into little rectangles. Draw someone rehearsing what they’re about to say as they pass through each one.", "communication · architecture · comics", [1031.86, 1420.99, 70, 61.2, 200, -3.4, 0.98]],
      ["Cup ring on the table", "12/12/2025", "There’s a ring on the table from somebody else’s coffee. For a scene where someone arrives too late, leave the ring, the chair pulled out, and the rest of the table empty.", "absence · empty seats · writing", [900.33, 1459.04, 74, 64.8, 200, 1.7, 0.98]],
      ["Pink carpet squares", "05/29/2026", "The pink tiles are too far apart to step between. My brother and I would’ve argued about the rules for five minutes before either of us touched the floor.", "childhood · family · play", [1330.75, 1647.48, 58, 50.8, -200, 1.7, 0.78]],
      ["After most people left", "08/31/2026", "Our group was still on the couches after everyone else left. It was quiet enough to tell who’d stopped typing without looking up. A minute later, I realized everyone was waiting for me to say something.", "quiet · sound · waiting", [1353.79, 1517.66, 70, 57.4, -350, -1.7, 0.78]],
    ],
  },
];

const memories = memoryPlaces.flatMap(({ id: place, memories }) => memories.map(([title, day, context, tags, pose]) => ({
  id: 'memory-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  type: 'note',
  title,
  place,
  body: context,
  date: day.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$1-$2'),
  tags: tags.split(' · '),
  pose,
})));

// Collage poses first (folio-0 … folio-35), then one pose per memory.
export const placement = [...collage, ...memories.map(memory => memory.pose)];
const memorySlots = new Map(memories.map((memory, i) => [memory.id, collage.length + i]));

// Use the collage depths to distribute the collection through the cloud.
const byDepth = [...placement].sort((a, b) => a[4] - b[4]);
const spread = spreadOut(byDepth.map((pose, i) => cloudPoint(i, byDepth.length, GLOBE_RADIUS)));
const positions = new Map(byDepth.map((pose, i) => [pose, spread[i]]));

export const seed = {
  // Bump when the sample ideas change, so browsers with saved data pick up the new ones.
  version: 2,
  places: [
    ...places.map(name => ({ id: name, name })),
    ...memoryPlaces.map(({ id, name, photo }) => ({ id, name, photo })),
  ],
  tags: themes.map(name => ({name, color: '#9c958a'})),
  ideas: [
    ...collage.map((pose, index) => ({
      id: 'folio-' + index,
      type: index < 32 ? 'photo' : 'note',
      title: index < 32 ? photos[index % 16] : notes[index - 32],
      place: places[index % 4 === 1 ? 1 : 0],
      body: index < 32 ? '' : notes[index - 32],
      date: '2026-11-' + String(28 - Math.floor(index / 2)).padStart(2, '0'),
      tags: themes.filter((_, i) => threads[i].includes(index)),
      position: positions.get(pose),
    })),
    ...memories.map(({ pose, ...memory }) => ({ ...memory, position: positions.get(pose) })),
  ],
};

export function slotOf(idea) {
  const match = /^folio-(\d+)$/.exec(idea.id);
  if (match) return Number(match[1]) < collage.length ? Number(match[1]) : -1;
  return memorySlots.get(idea.id) ?? -1;
}

// The memories are writing ideas: their cards show the writing symbol instead of text.
export const isWriting = idea => memorySlots.has(idea.id);
