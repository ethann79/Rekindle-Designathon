# Animus (Rekindle Designathon)

A 3D prototype of an idea archive for **illustrators, visual artists and writers**. Every captured idea (sketch, photo, colour study, piece of writing, quote, voice note) is a card floating in a point cloud.

- **You group ideas, not AI.** Ideas are grouped only by tags the artist makes. Nothing is clustered or linked automatically.
- **Strings show what's connected.** Ideas that share a tag are tied together by a coloured string, oldest to newest. The cloud is loosely arranged so these strings stay readable, but it is deliberately not sorted into neat groups. You can explore it without searching.
- **Search to reform.** Search (or click) a tag or a place. The cloud reforms: everything with that tag, or captured at that place, gathers in the centre on a single string, spiralling from oldest (bottom) to newest (top). The camera zooms in on it. Everything else stays right around it, dimmed, so you still see the rest of the cloud.

- **Make it yours.** **+ Add idea** opens a form: pick what it is (sketch, photo, colour study, writing, quote, voice note), upload an image, write or paste text, choose or create a place, set the date and add tags. Uploaded sketches and handwriting can have their paper turned dark so the marks glow like the rest of the cloud. New ideas fly into the cloud near ideas that share their tags.
- **Delete with undo.** Every idea's panel has **Delete idea**, with an Undo toast for a few seconds. Empty places can be deleted from the list, and a tag disappears once no idea uses it.

The background is the **Particles** effect from [React Bits](https://reactbits.dev), ported to plain JavaScript (`src/particles.js`). A ripple of light runs through it whenever the cloud reforms or a new idea is added. Its settings, and a one-line switch between the dark theme and a light "ink on paper" version, are in `src/theme.js`.

Everything is saved in the browser (localStorage), including uploaded images, which are shrunk to 384 px. **Reset to the sample ideas** at the bottom of the list starts over.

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
| Add an idea | **+ Add idea** (top right) |
| Tag an idea | In its panel, type a tag and press Enter. A new name creates a new tag. Click × on a tag to remove it. |
| Delete an idea | **Delete idea** at the bottom of its panel (Undo appears for a few seconds) |
| Add / delete a place | Type in **+ Add a place** under the places list; × deletes a place with no ideas |
| Go back | Esc (closes the idea first, then clears the search), or Recenter |

## Files

```
index.html        page shell + import map (three.js version is pinned here)
style.css         UI around the canvas (search, lists, panel, tooltip), dark and light colours
src/main.js       entry: loads the store, wires search, scene, UI and background together
src/data.js       sample ideas, tags and places (used the first time, and on reset)
src/store.js      the artist's ideas, places, tags and cloud positions: add / delete / undo, saved to localStorage
src/layout.js     cloud positions, where new ideas go, and the search reform (centre spiral + shell)
src/scene.js      three.js scene: cards appearing / leaving, strings, rotation, zoom, picking, reform animation
src/textures.js   idea cards (uploads or placeholders), inkOnNight() for sketches, text labels
src/ui.js         search, tag/place lists, idea panel (tags, delete), add-idea form, undo toast
src/random.js     seeded random so the cloud looks the same on every load
src/particles.js  Particles background (React Bits port, no React needed) + src/particles.css
src/theme.js      dark / light switch, scene colours and Particles settings
```

`window.animus` exposes `{ scene, store, particles, search(kind, key) }` in the browser console for debugging, e.g. `animus.search('tag', 'grandma')`.

## Changing the sample data

The sample ideas in `src/data.js` load the first time someone opens the app (and after a reset); after that, the browser's saved copy is used. Each sample idea needs an `id`, `type`, `title`, `place`, `date` (`YYYY-MM-DD`), `feeling` and `tags` (an array of tag names, can be empty). `body` and `lang` are optional. Starting tags and their colours are in `TAGS`, and places are in `PLACES`. To see edits to the sample data, click **Reset to the sample ideas**.

## Next steps for whoever picks this up

- [ ] **Edit an idea** after adding it (title, text, place, date, image).
- [ ] **Voice notes**: record or upload audio and play it in the panel (voice notes are a placeholder card for now).
- [ ] **Accounts / sync**: ideas only live in one browser. A backend (or export/import as a file) would let artists move between devices; localStorage also fills up after a lot of images.
- [ ] **Time search**: reform by date range ("everything from last winter").
- [ ] **Rename / recolour / merge tags** from the tag list.
- [ ] **Resurfacing**: an "On this spot" or "One year ago" card that reforms around an old idea.
- [ ] **Look and feel**: final palette and type, and maybe a subtle background (contour lines, grain).
- [ ] If the project grows, move to Vite (`npm create vite@latest`, `npm i three`) and delete the import map. Imports already use the bare `three` name.
