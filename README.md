# Animus (Rekindle Designathon)

A 3D prototype of an idea archive for **illustrators, visual artists and writers**. Every captured idea (sketch, photo, colour study, piece of writing, quote, voice note) is a card floating in a point cloud.

- **You group ideas, not AI.** Ideas are grouped only by tags the artist makes. Nothing is clustered or linked automatically.
- **Strings show what's connected.** Ideas that share a tag are tied together by a coloured string, oldest to newest. The cloud is loosely arranged so these strings stay readable, but it is deliberately not sorted into neat groups. You can explore it without searching.
- **Search to reform.** Search (or click) a tag or a place. The cloud reforms: everything with that tag, or captured at that place, gathers in the centre on a single string, spiralling from oldest (bottom) to newest (top). The camera zooms in on it. Everything else stays right around it, dimmed, so you still see the rest of the cloud.

The background is the **Galaxy** starfield from [React Bits](https://reactbits.dev), ported to plain JavaScript (`src/galaxy.js`). The stars jump to warp whenever the cloud reforms. Its settings, and a one-line switch between the dark starfield and a light "ink on paper" version, are in `src/theme.js`.

The data is sample content for one bilingual illustrator and writer in Toronto (`src/data.js`).

## Run it

No install and no build step. three.js loads from a CDN, so you just need any static file server:

```bash
# from the repo folder
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also use VS Code's **Live Server** extension, or `npx serve`. Opening `index.html` straight from the file system won't work, because browsers block ES modules on `file://`.

To share a live link: in the repo, go to **Settings → Pages** and deploy from the branch you want, root folder.

## Controls

| Action | How |
| --- | --- |
| Rotate up / down | Scroll up / down (or drag, or arrow keys) |
| Rotate left / right | Scroll sideways (trackpad, or Shift + scroll on a mouse) |
| Zoom | Pinch, Ctrl/⌘ + scroll, the − / + buttons, or the - / = keys |
| Search a tag or place | Type in the search box, or click one in the lists on the left |
| Preview a tag's string | Hover the tag in the list |
| Open an idea | Click its card. The cloud turns it to face you and its panel opens. |
| Tag an idea | In its panel, type a tag and press Enter. A new name creates a new tag. Click × on a tag to remove it. |
| Go back | Esc (closes the idea first, then clears the search), or Recenter |

Tag edits are saved in the browser (localStorage). **Reset demo tags** puts the sample tags back.

## Files

```
index.html        page shell + import map (three.js version is pinned here)
style.css         UI around the canvas (search, lists, panel, tooltip), dark and light colours
src/main.js       entry: loads data + tags, lays out the cloud, wires search, scene and UI together
src/data.js       sample ideas, tags and places  ← edit this first
src/store.js      the user's tags: add / remove, which ideas carry them, saved to localStorage
src/layout.js     cloud positions (default) and the search reform (centre spiral + outer shell)
src/scene.js      three.js scene: cards, strings, rotation, zoom, picking, reform animation
src/textures.js   placeholder thumbnails + text labels drawn on canvas
src/ui.js         search box, tag/place lists, tooltip, idea panel with the tag editor
src/random.js     seeded random so the cloud looks the same on every load
src/galaxy.js     Galaxy starfield background (React Bits port, no React needed) + src/galaxy.css
src/theme.js      dark / light switch, scene colours and Galaxy settings
```

`window.animus` exposes `{ scene, store, galaxy, search(kind, key) }` in the browser console for debugging, e.g. `animus.search('tag', 'grandma')`.

## Adding or changing data

Add ideas to `INSIGHTS` in `src/data.js`. Each one needs an `id`, `type`, `title`, `place`, `date` (`YYYY-MM-DD`), `feeling` and `tags` (an array of tag names, can be empty). `body` and `lang` are optional. Starting tags and their colours are in `TAGS`, and places are in `PLACES`.

## Next steps for whoever picks this up

- [ ] **Capture flow**: a "+" button and a quick-capture sheet (photo / sketch upload / text, then tags) that adds a card live.
- [ ] **Real media**: replace `drawThumb` in `src/textures.js` with real images (keep them square). For scanned sketches or photos of handwriting, use `inkOnNight(image)` from the same file: the paper drops out and the marks become light ink on a dark card, so uploads blend into the starfield. Typed writing can reuse the `note` card style (light text on a dark card).
- [ ] **Time search**: reform by date range ("everything from last winter").
- [ ] **Rename / recolour / merge tags** from the tag list.
- [ ] **Resurfacing**: an "On this spot" or "One year ago" card that reforms around an old idea.
- [ ] **Look and feel**: final palette and type, and maybe a subtle background (contour lines, grain).
- [ ] If the project grows, move to Vite (`npm create vite@latest`, `npm i three`) and delete the import map. Imports already use the bare `three` name.
