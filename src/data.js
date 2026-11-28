// Sample data for the Harmony prototype: one bilingual songwriter's captures over ~2 years.
// Swap this file for real captures later. Each insight needs:
//   id       unique string
//   cluster  id of the big idea / inspiration direction it belongs to (CLUSTERS)
//   type     voice | photo | quote | note | sketch | video  (decides the thumbnail drawing)
//   title    short label shown on hover
//   place    id from PLACES (where it was captured)
//   date     'YYYY-MM-DD'
//   feeling  one word; insights with the same feeling get "suggested" links across big ideas
//   body     optional longer text for the detail panel
//   lang     'en' or 'zh' (the language it was captured in)

export const CLUSTERS = [
  { id: 'transit', name: 'Night transit', color: '#2f6fed' },
  { id: 'home', name: 'Home in two languages', color: '#e0457b' },
  { id: 'winter', name: 'Winter light', color: '#17a398' },
  { id: 'hands', name: 'Hands & making', color: '#f08a24' },
  { id: 'renao', name: 'Crowds & noise (热闹)', color: '#c9a200' },
  { id: 'letters', name: 'Unsent letters', color: '#7b4ae2' },
];

export const PLACES = [
  { id: 'desk', name: 'Bedroom desk' },
  { id: 'streetcar', name: '501 streetcar' },
  { id: 'cafe', name: 'Kensington café' },
  { id: 'kitchen', name: "Grandma's kitchen" },
  { id: 'park', name: 'Trinity Bellwoods' },
  { id: 'practice', name: 'Practice room' },
];

const i = (id, cluster, type, title, place, date, feeling, body = '', lang = 'en') =>
  ({ id, cluster, type, title, place, date, feeling, body, lang });

export const INSIGHTS = [
  // Night transit
  i('bell', 'transit', 'voice', 'Hum: 3am streetcar bell', 'streetcar', '2026-02-11', 'restless', 'Melody idea. The bell lands on the off-beat.'),
  i('fog-window', 'transit', 'photo', 'Fogged window on Queen St', 'streetcar', '2025-11-03', 'calm'),
  i('small-goodbye', 'transit', 'quote', '"Every stop is a small goodbye."', 'streetcar', '2026-03-20', 'bittersweet', 'Wrote this on my hand between stops.'),
  i('chorus-pages', 'transit', 'note', 'Chorus: lights pass like pages turning', 'desk', '2026-02-12', 'restless', 'lights pass like pages turning / nobody here is going home'),
  i('rain-tracks', 'transit', 'video', 'Tracks in the rain, 12s', 'streetcar', '2025-10-18', 'calm'),
  i('route-staff', 'transit', 'sketch', 'Night route drawn as a music staff', 'desk', '2026-04-02', 'electric', 'Each stop is a note on the bar.'),
  i('doors', 'transit', 'voice', 'Field recording: doors closing', 'streetcar', '2026-01-09', 'calm'),
  i('last-train', 'transit', 'note', '末班车 (last train)', 'desk', '2026-05-14', 'bittersweet', 'Title idea. 末班车 sounds softer than "last train".', 'zh'),
  i('driver', 'transit', 'photo', "Driver's reflection", 'streetcar', '2026-06-21', 'tender'),

  // Home in two languages
  i('counting', 'home', 'voice', 'Grandma counting dumplings in Mandarin', 'kitchen', '2025-02-09', 'tender', '', 'zh'),
  i('only-chinese', 'home', 'note', 'Words I only know in Chinese', 'desk', '2025-03-01', 'homesick', '热闹, 乡愁, 缘分. None of them translate cleanly.'),
  i('steam', 'home', 'photo', 'Steam on the kitchen window', 'kitchen', '2025-12-24', 'tender'),
  i('chifan', 'home', 'quote', '"你吃饭了吗?" is how she says I love you', 'kitchen', '2026-01-28', 'tender', '', 'zh'),
  i('half-half', 'home', 'voice', 'Verse sketch, half English half Mandarin', 'practice', '2026-02-02', 'bittersweet'),
  i('rhyme-map', 'home', 'sketch', 'Two-language rhyme map', 'desk', '2026-02-03', 'electric'),
  i('switch', 'home', 'note', 'Bridge: switch languages when the feeling switches', 'practice', '2026-03-11', 'restless'),
  i('recipe-card', 'home', 'photo', 'Her handwriting on a recipe card', 'kitchen', '2026-04-05', 'homesick'),
  i('mahjong', 'home', 'video', 'Mahjong tiles, 20s', 'kitchen', '2026-01-29', 'electric'),

  // Winter light
  i('snowbank', 'winter', 'photo', '4:30pm sun on the snowbank', 'park', '2025-12-15', 'calm'),
  i('dflat', 'winter', 'voice', 'Hum: slow piano in D flat', 'desk', '2025-12-16', 'calm'),
  i('colour-notes', 'winter', 'note', 'Blue at 5pm, orange at the streetlights', 'park', '2026-01-07', 'bittersweet', 'Nothing in between. That gap is the song.'),
  i('light-leaves', 'winter', 'quote', '"The light leaves before you do."', 'desk', '2026-01-08', 'bittersweet'),
  i('ice', 'winter', 'video', 'Ice cracking on the pond', 'park', '2026-02-14', 'calm'),
  i('white-cover', 'winter', 'sketch', 'Album cover thumbnail, white on white', 'cafe', '2026-02-20', 'calm'),
  i('breath', 'winter', 'photo', 'Breath in the cold', 'park', '2026-02-21', 'tender'),
  i('snow-tempo', 'winter', 'voice', 'Crunch of snow, tempo about 72', 'park', '2026-01-19', 'calm'),
  i('dongzhi', 'winter', 'note', '冬至 (winter solstice)', 'kitchen', '2025-12-21', 'homesick', 'Longest night. We eat tangyuan. A song about waiting for the light.', 'zh'),

  // Hands & making
  i('folding', 'hands', 'video', 'Folding dumplings, hands close up', 'kitchen', '2026-01-28', 'tender'),
  i('smells-right', 'hands', 'note', 'Until it smells right', 'kitchen', '2026-01-30', 'tender', 'She never measures. A lyric about knowing without numbers.'),
  i('muted-riff', 'hands', 'voice', 'Guitar riff, muted strings', 'practice', '2026-03-03', 'electric'),
  i('callus', 'hands', 'photo', 'Callus on my fingertip', 'practice', '2026-03-04', 'restless'),
  i('chopping', 'hands', 'sketch', 'Rhythm of chopping, written as notation', 'kitchen', '2026-02-01', 'electric'),
  i('hands-remember', 'hands', 'quote', '"Your hands remember before you do."', 'practice', '2026-04-12', 'calm'),
  i('paint-table', 'hands', 'photo', 'Paint on the café table', 'cafe', '2026-05-02', 'electric'),
  i('clap', 'hands', 'voice', 'Clapping pattern for the bridge', 'practice', '2026-05-09', 'electric'),
  i('tools', 'hands', 'note', 'Instruments for the EP', 'desk', '2026-06-01', 'restless', 'Old Casio, kitchen pots, the streetcar bell.'),

  // Crowds & noise
  i('market', 'renao', 'voice', 'Kensington Market on a Saturday', 'cafe', '2026-06-13', 'electric'),
  i('renao-word', 'renao', 'note', '热闹 (rènao)', 'desk', '2026-06-14', 'electric', 'The warm noise of too many people. The chorus should feel like this.', 'zh'),
  i('night-market', 'renao', 'photo', 'Crowd at the night market', 'cafe', '2026-07-04', 'electric'),
  i('drummer', 'renao', 'video', 'Street drummer, 30s', 'cafe', '2026-07-05', 'electric'),
  i('loud-gentle', 'renao', 'quote', '"Loud can still be gentle."', 'cafe', '2026-07-11', 'tender'),
  i('twelve-voices', 'renao', 'sketch', 'Layering 12 voices, diagram', 'practice', '2026-07-20', 'restless'),
  i('lanterns', 'renao', 'photo', 'Lanterns at Mid-Autumn', 'kitchen', '2025-10-06', 'homesick'),
  i('dinner-noise', 'renao', 'voice', 'Family dinner, everyone talking at once', 'kitchen', '2025-10-06', 'tender'),
  i('one-voice', 'renao', 'note', 'Arrangement: let the crowd in one voice at a time', 'practice', '2026-08-02', 'restless'),

  // Unsent letters
  i('to-twelve', 'letters', 'note', 'Letter to my 12-year-old self', 'desk', '2026-08-19', 'bittersweet'),
  i('voicemail', 'letters', 'voice', 'Voicemail I never sent', 'desk', '2026-09-02', 'bittersweet'),
  i('kept-number', 'letters', 'quote', '"I kept your number, not your voice."', 'streetcar', '2026-09-10', 'bittersweet'),
  i('envelope', 'letters', 'photo', 'Envelope with no stamp', 'desk', '2026-09-11', 'homesick'),
  i('her-s', 'letters', 'sketch', 'Handwriting study: her "s" and mine', 'desk', '2026-09-25', 'tender'),
  i('to-grandma', 'letters', 'note', '给外婆 (to grandma)', 'desk', '2026-10-03', 'homesick', 'A letter in the Chinese I have, not the Chinese I wish I had.', 'zh'),
  i('leaves', 'letters', 'video', 'Leaves on the path, 8s', 'park', '2026-10-20', 'calm'),
  i('lullaby', 'letters', 'voice', 'Hum: the lullaby she used to sing', 'kitchen', '2026-10-21', 'tender'),
  i('outro', 'letters', 'note', 'Outro: end on the streetcar bell', 'practice', '2026-11-12', 'bittersweet'),
];

// Links the artist made by hand ("this reminds me of that").
export const LINKS = [
  ['outro', 'bell'],
  ['tools', 'bell'],
  ['smells-right', 'folding'],
  ['renao-word', 'only-chinese'],
  ['dongzhi', 'counting'],
  ['to-grandma', 'recipe-card'],
  ['her-s', 'recipe-card'],
  ['lullaby', 'counting'],
  ['chopping', 'clap'],
  ['last-train', 'kept-number'],
  ['white-cover', 'snowbank'],
  ['dinner-noise', 'mahjong'],
];
