# Animus

Animus is a 3D idea archive for writers and illustrators, built as a team prototype for the Rekindle Designathon. It helps artists revisit sketches, photos, and writing fragments and find connections between ideas captured weeks or months apart.

[Try the live demo](https://animus-neon.vercel.app/)

## Explore the archive

- **Connect ideas.** Shared tags link cards in the 3D view. Search by tag or place to bring matching ideas into a chronological spiral.
- **Revisit a moment.** Scrub or play the timeline to see how the archive looked on an earlier date. Open a card to read the idea and see where it was captured.
- **Add your own ideas.** Capture text or images with a date, place, and tags. You can add a place photo or undo a deletion. The browser saves the archive locally, and you can reset it to the sample collection.

## Run locally

From the repository root, serve the files and open [localhost:8000](http://localhost:8000).

```bash
python -m http.server 8000
```

The app uses JavaScript, HTML, CSS, and three.js. The browser loads three.js from a CDN, so there is no build step.

## Code map

- [`src/scene.js`](src/scene.js) and [`src/layout.js`](src/layout.js) handle the 3D scene, card positions, and search animations.
- [`src/store.js`](src/store.js) manages ideas, tags, places, and browser storage. [`src/data.js`](src/data.js) defines the sample collection.
- [`src/main.js`](src/main.js) and [`src/ui.js`](src/ui.js) connect the interface, scene, and store.

The background adapts the [React Bits](https://reactbits.dev/) Particles effect for plain JavaScript.
