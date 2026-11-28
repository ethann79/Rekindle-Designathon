# Harmony: insight map (Rekindle Designathon)

A 3D prototype of Harmony's insight map. Every captured idea (voice memo, photo, quote, note, sketch, video) is a card floating in space. Cards cluster around their **big idea** (the coloured spheres, sized by how many ideas connect to them), and lines show how ideas relate. You can orbit, zoom and fly through the cloud.

Two views:

- **Ideas**: a force-directed graph of big ideas and the insights around them.
- **Places × time** (the "tesseract" idea): every place is a pillar on a ring, and each insight sits on its place's pillar at the height of when it was captured. Insights from the same place are threaded together in date order, so you can revisit one place across time.

The data is sample content for one bilingual songwriter (`src/data.js`).

## Run it

No install and no build step. three.js loads from a CDN, so you just need any static file server:

```bash
# from the repo folder
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also use VS Code's **Live Server** extension, or `npx serve`. Opening `index.html` straight from the file system won't work, because browsers block ES modules on `file://`.

To share a live link: in the repo, go to **Settings → Pages** and deploy from the `main` branch, root folder.

## Controls

| Action | How |
| --- | --- |
| Orbit | Drag |
| Pan | Right-drag (or two-finger drag) |
| Zoom toward the cursor | Scroll / pinch |
| Fly through the cloud | W A S D, Q / E for down / up, hold Shift to go faster |
| Open an idea | Click a card or sphere (the camera flies to it, details open on the right) |
| Close | Esc, or click empty space |
| Hide a big idea | Click it in the legend |
| Switch views | "Ideas" / "Places × time" at the top |

## Files

```
index.html        page shell + import map (three.js version is pinned here)
style.css         UI around the canvas (top bar, legend, panel, tooltip)
src/main.js       entry: builds the graph, lays it out, starts the scene and UI
src/data.js       sample big ideas, places, insights and hand-made links  ← edit this first
src/graph.js      turns data into nodes + edges (cluster / linked / suggested)
src/layout.js     positions for both views (pure JS, no three.js)
src/scene.js      three.js scene: cards, spheres, lines, camera, picking, view morph
src/textures.js   placeholder thumbnails + text labels drawn on canvas
src/ui.js         legend, tooltip, detail panel
src/random.js     seeded random so the layout is the same on every load
```

`window.harmony` exposes `{ scene, graph }` in the browser console for debugging.

## Adding or changing data

Add insights to `INSIGHTS` in `src/data.js`. Each one needs an `id`, `cluster`, `type`, `title`, `place`, `date` (`YYYY-MM-DD`) and `feeling`. `body` and `lang` are optional. Hand-made links go in `LINKS` as `[idA, idB]` pairs. **Suggested** links are generated automatically for insights with the same feeling in different big ideas, captured within 45 days of each other (`src/graph.js`).

## Next steps for whoever picks this up

- [ ] **Capture flow**: a "+" button and a quick-capture sheet (record / photo / text, then one tap for feeling) that adds a node live.
- [ ] **Real media**: replace `drawThumb` in `src/textures.js` with real photos, video frames or waveforms (keep them square). Play audio in the detail panel.
- [ ] **Resurfacing**: an "On this spot" or "One year ago" card that flies the camera to an old idea.
- [ ] **Languages**: link insights by meaning across English and Mandarin, and show both versions in the panel.
- [ ] **Search / filter** by feeling, place or date range.
- [ ] **Look and feel**: pick the final palette and type, and add a subtle background (contour lines, grain).
- [ ] If the project grows, move to Vite (`npm create vite@latest`, `npm i three`) and delete the import map. Imports already use the bare `three` name.
