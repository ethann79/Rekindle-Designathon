// Sample data for the Pointcloud prototype: one bilingual illustrator and writer in Toronto,
// working on a zine and short stories, capturing ideas over ~2 years.
//
// Tags are made by the artist, never by AI. An idea can have any number of tags, or none.
// Ideas that share a tag get tied together by a "string", threaded in the order they were captured.
//
// Each insight needs:
//   id       unique string
//   type     sketch | photo | palette | note | quote | voice  (decides the placeholder thumbnail)
//   title    short label shown on hover
//   place    id from PLACES (where it was captured)
//   date     'YYYY-MM-DD'
//   feeling  one word
//   tags     tag names the artist gave it (any text; new names become new tags)
//   body     optional longer text for the detail panel
//   lang     'en' or 'zh' (the language it was written in)

// Colours handed out to tags, in order. New tags take the next unused one.
export const TAG_PALETTE = [
  '#2f6fed', '#e0457b', '#17a398', '#f08a24', '#c9a200',
  '#7b4ae2', '#2e9e5b', '#d6452f', '#3a9bd5', '#b5559c',
];

export const TAGS = [
  { name: 'night rides', color: '#2f6fed' },
  { name: 'grandma', color: '#e0457b' },
  { name: 'winter light', color: '#17a398' },
  { name: 'hands', color: '#f08a24' },
  { name: '热闹', color: '#c9a200' },
  { name: 'unsent letters', color: '#7b4ae2' },
  { name: 'zine no. 2', color: '#2e9e5b' },
  { name: 'mandarin', color: '#d6452f' },
  { name: 'colour studies', color: '#3a9bd5' },
];

export const PLACES = [
  { id: 'desk', name: 'Bedroom desk' },
  { id: 'streetcar', name: '501 streetcar' },
  { id: 'cafe', name: 'Kensington café' },
  { id: 'kitchen', name: "Grandma's kitchen" },
  { id: 'park', name: 'Trinity Bellwoods' },
  { id: 'library', name: 'Reference Library' },
];

const i = (id, type, title, place, date, feeling, tags, body = '', lang = 'en') =>
  ({ id, type, title, place, date, feeling, tags, body, lang });

export const INSIGHTS = [
  i('riders', 'sketch', 'Gesture sketches of late-night riders', 'streetcar', '2025-11-03', 'calm', ['night rides']),
  i('fog-window', 'photo', 'Fogged window on Queen St', 'streetcar', '2025-11-04', 'calm', ['night rides', 'colour studies']),
  i('small-goodbye', 'quote', '"Every stop is a small goodbye."', 'streetcar', '2026-03-20', 'bittersweet', ['night rides', 'zine no. 2'], "Overheard, or did I write it? Either way it's the zine's opening line."),
  i('sodium', 'palette', 'Sodium-lamp orange and streetcar red', 'streetcar', '2026-01-09', 'electric', ['night rides', 'colour studies']),
  i('route-spine', 'sketch', 'The 501 route drawn as a spine', 'desk', '2026-04-02', 'restless', ['night rides', 'zine no. 2'], "Each stop becomes a vertebra. Could be the zine's centre spread."),
  i('driver', 'photo', "Driver's reflection in the windshield", 'streetcar', '2026-06-21', 'tender', ['night rides']),
  i('last-train', 'note', '末班车 (last train)', 'desk', '2026-05-14', 'bittersweet', ['night rides', 'mandarin'], 'Title for a short story. 末班车 sounds softer than "last train".', 'zh'),
  i('rain-tracks', 'photo', 'Tracks in the rain', 'streetcar', '2025-10-18', 'calm', []),
  i('warm-seat', 'note', 'Poem draft: the seat still warm', 'streetcar', '2026-02-11', 'tender', ['night rides'], 'someone was just here / the seat still warm / like a sentence left open'),

  i('counting', 'voice', 'Grandma counting dumplings in Mandarin', 'kitchen', '2025-02-09', 'tender', ['grandma', 'mandarin'], 'Voice note to transcribe for the story.', 'zh'),
  i('only-chinese', 'note', 'Words I only know in Chinese', 'desk', '2025-03-01', 'homesick', ['mandarin', 'zine no. 2'], '热闹, 乡愁, 缘分. None of them translate cleanly. A glossary page for the zine?'),
  i('steam', 'photo', 'Steam on the kitchen window', 'kitchen', '2025-12-24', 'tender', ['grandma', 'colour studies']),
  i('chifan', 'quote', '"你吃饭了吗?" is how she says I love you', 'kitchen', '2026-01-28', 'tender', ['grandma', 'mandarin'], '', 'zh'),
  i('apron', 'sketch', "Grandma's apron, three ways", 'kitchen', '2026-01-29', 'tender', ['grandma', 'hands']),
  i('recipe-card', 'photo', 'Her handwriting on a recipe card', 'kitchen', '2026-04-05', 'homesick', ['grandma', 'unsent letters']),
  i('mahjong', 'sketch', 'Mahjong table from above', 'kitchen', '2026-01-30', 'electric', ['grandma', '热闹']),
  i('jade', 'palette', 'Jade bracelet greens', 'kitchen', '2026-02-02', 'calm', ['grandma', 'colour studies']),
  i('two-voices', 'note', 'Story structure: switch language when the feeling switches', 'library', '2026-03-11', 'restless', ['mandarin', 'zine no. 2']),

  i('snowbank', 'photo', '4:30pm sun on the snowbank', 'park', '2025-12-15', 'calm', ['winter light', 'colour studies']),
  i('blue-hour', 'palette', 'Blue hour, five swatches', 'park', '2025-12-16', 'calm', ['winter light', 'colour studies']),
  i('colour-notes', 'note', 'Blue at 5pm, orange at the streetlights', 'park', '2026-01-07', 'bittersweet', ['winter light'], 'Nothing in between. That gap is the whole illustration.'),
  i('light-leaves', 'quote', '"The light leaves before you do."', 'desk', '2026-01-08', 'bittersweet', ['winter light', 'zine no. 2']),
  i('ice-map', 'photo', 'Ice on the pond, cracked like a map', 'park', '2026-02-14', 'calm', []),
  i('white-cover', 'sketch', 'Cover idea: white ink on white paper', 'cafe', '2026-02-20', 'calm', ['winter light', 'zine no. 2']),
  i('breath', 'sketch', 'Breath in the cold, ink wash', 'park', '2026-02-21', 'tender', ['winter light']),
  i('scarf', 'photo', 'Red scarf against a grey sky', 'park', '2026-01-19', 'calm', ['winter light', 'colour studies']),
  i('dongzhi', 'note', '冬至 (winter solstice)', 'kitchen', '2025-12-21', 'homesick', ['winter light', 'grandma', 'mandarin'], 'Longest night. We eat tangyuan. A comic about waiting for the light.', 'zh'),

  i('folding', 'photo', 'Folding dumplings, hands close up', 'kitchen', '2026-01-28', 'tender', ['hands', 'grandma']),
  i('smells-right', 'note', 'Until it smells right', 'kitchen', '2026-01-30', 'tender', ['hands', 'grandma'], 'She never measures. A story about knowing without numbers.'),
  i('hand-studies', 'sketch', '30 hand studies in one sitting', 'library', '2026-03-03', 'restless', ['hands']),
  i('ink-fingers', 'photo', 'Ink on my fingertips', 'desk', '2026-03-04', 'restless', ['hands']),
  i('two-hands', 'sketch', 'Old hands, young hands: hers and mine', 'kitchen', '2026-02-01', 'tender', ['hands', 'grandma']),
  i('hands-remember', 'quote', '"Your hands remember before you do."', 'library', '2026-04-12', 'calm', []),
  i('gouache', 'photo', 'Gouache spills on the café table', 'cafe', '2026-05-02', 'electric', ['colour studies']),
  i('linocut', 'sketch', 'Linocut test: hands holding a bowl', 'desk', '2026-05-09', 'electric', ['hands', 'zine no. 2']),
  i('materials', 'note', 'Materials for the zine', 'desk', '2026-06-01', 'restless', ['zine no. 2'], 'Risograph pink and teal, kraft paper, one fold.'),

  i('market', 'sketch', 'Kensington Market on a Saturday, crowd thumbnails', 'cafe', '2026-06-13', 'electric', ['热闹']),
  i('renao-word', 'note', '热闹 (rènao)', 'desk', '2026-06-14', 'electric', ['热闹', 'mandarin'], 'The warm noise of too many people. The spread should feel like this.', 'zh'),
  i('night-market', 'photo', 'Crowd at the night market', 'cafe', '2026-07-04', 'electric', ['热闹', 'colour studies']),
  i('busker', 'sketch', 'Street drummer, quick gesture', 'cafe', '2026-07-05', 'electric', ['热闹']),
  i('loud-gentle', 'quote', '"Loud can still be gentle."', 'cafe', '2026-07-11', 'tender', []),
  i('forty-faces', 'sketch', 'Spread layout: 40 faces, one empty chair', 'library', '2026-07-20', 'restless', ['热闹', 'zine no. 2']),
  i('lanterns', 'photo', 'Lanterns at Mid-Autumn', 'kitchen', '2025-10-06', 'homesick', ['热闹', 'grandma', 'colour studies']),
  i('dinner-noise', 'voice', 'Family dinner, everyone talking at once', 'kitchen', '2025-10-06', 'tender', ['热闹', 'grandma']),
  i('overheard', 'note', 'Overheard lines from the café', 'cafe', '2026-08-02', 'restless', ['热闹'], 'Collected eight good lines today. Two might become dialogue.'),

  i('to-twelve', 'note', 'Letter to my 12-year-old self', 'desk', '2026-08-19', 'bittersweet', ['unsent letters']),
  i('read-aloud', 'voice', 'Voice note: reading a letter out loud', 'desk', '2026-09-02', 'bittersweet', ['unsent letters']),
  i('kept-number', 'quote', '"I kept your number, not your voice."', 'streetcar', '2026-09-10', 'bittersweet', ['unsent letters', 'zine no. 2']),
  i('envelope', 'photo', 'Envelope with no stamp', 'desk', '2026-09-11', 'homesick', ['unsent letters']),
  i('her-s', 'sketch', 'Handwriting study: her "s" and mine', 'library', '2026-09-25', 'tender', ['unsent letters', 'grandma']),
  i('to-grandma', 'note', '给外婆 (to grandma)', 'desk', '2026-10-03', 'homesick', ['unsent letters', 'grandma', 'mandarin'], 'A letter in the Chinese I have, not the Chinese I wish I had.', 'zh'),
  i('red-leaves', 'photo', 'Leaves on the path, almost red', 'park', '2026-10-20', 'calm', ['colour studies']),
  i('lullaby', 'voice', 'Voice note: the lullaby she used to sing', 'kitchen', '2026-10-21', 'tender', ['grandma']),
  i('last-page', 'note', 'Last page: end on the streetcar bell', 'library', '2026-11-12', 'bittersweet', ['zine no. 2', 'unsent letters']),
];
