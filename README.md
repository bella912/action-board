# Action Board

**An actionable vision board.** Collect images that represent your goals, arrange them on an open, zoomable canvas, then break each goal into a checklist and track your progress.

Most vision boards are a pretty collage you post and forget. Here, every picture becomes a goal card with a title, a "why," and steps you can check off.

🔴 Live @https://bella912.github.io/action-board/

<!-- TODO: add a screenshot or GIF, e.g. docs/images/board.png -->

Built with plain HTML, CSS and JavaScript (ES modules). No framework, no build step, no backend.

## Features

- **Open canvas.** Columns appear on demand and grow outward from the center. Zoom with the wheel or pinch; pan with right-drag or a two-finger scroll.
- **Easy image import.** Drag from another tab (Pinterest works well) or your desktop, paste an image or link, or use the **+** button.
- **Drag and drop layout.** Cards slide apart to preview where one will land, then animate into place.
- **Goal cards.** Click a card to add a title, description and checklist. A progress bar and changing header message track completion.
- **Adaptive glow.** Each card glows in the most prominent color of its image.
- **Autosave, export and undo.** Saves to your browser, exports to JSON (Ctrl/Cmd+S), and undoes deletes and edits (Ctrl/Cmd+Z).
- **Friendly errors.** Failed image loads explain what went wrong and what to try.

## Quick start

The app uses ES modules, so it must be served over HTTP (double-clicking `index.html` won't work).

```bash
npx serve .                    # or: python -m http.server 5500
```

Open the printed address in a desktop browser. An internet connection is needed for web fonts (Google Fonts) and icons (Tabler via unpkg).

## Controls

| Action | How |
| --- | --- |
| Add an image | Drag it in, paste (Ctrl/Cmd+V), or press **+** |
| Open a card | Click it |
| Move a card | Click and hold, then drag. Drop past an edge for a new column |
| Zoom / pan | Wheel or pinch / right-drag or two-finger scroll |
| Reset view | `0` |
| Undo | Ctrl/Cmd+Z |
| Export board | Ctrl/Cmd+S |
| Save text | Enter (Shift+Enter for a new line, Esc to cancel) |

## Your data

Everything stays in your browser (`localStorage`). There is no account or server. Images added from links are saved as links, so they can vanish if the source site removes them. Images from files or the clipboard are embedded, which uses more of the ~5 MB storage limit.

To read pixel colors from sites that block it (such as Pinterest's image host), a small copy of the image is fetched through the public proxy [wsrv.nl](https://wsrv.nl). Only used for the glow color; the card still shows the original.

## Technical highlights

- **FLIP layout animations.** One wrapper (`withLayoutAnimation`) measures before and after any layout change and animates every card between the two.
- **Zoom-aware drag and drop.** Pointer math is converted between screen and layout pixels so dragging and drop previews stay accurate at any zoom.
- **Color extraction.** A custom algorithm weighs pixel vividness, edge position and hue preference to pick one glow color from an image.
- **CORS handling.** Loads images with and without CORS and falls back to a proxy for hosts that block pixel reads.
- **Undo without coupling.** Each undo action is a closure that restores its own state, so the undo module knows nothing about the board.
- **Text limits enforced while typing.** Editors measure wrapped lines and reject input over the limit; CSS clamps use the same constants.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.

## Project structure

```text
index.html
css/styles.css            All styling, in 10 numbered sections
js/
  board/                  Board model, cards, dragging, zoom/pan, animations
  core/                   Startup, config, image import, saving, undo
  ui/                     Card popup, checklist, info carousel, toasts, tooltips
  util/                   Glow color, image loading, click-to-edit text
docs/                     ARCHITECTURE, DECISIONS, CHANGELOG
```

## Development

No build step: edit and refresh.

```bash
npm install          # dev tools only (eslint, dependency-cruiser)
npx eslint js/
```

Visual tuning (fonts, palette, column width, card shape, modal size) lives in the variables at the top of `css/styles.css`. Text limits and progress messages are in `js/core/config.js`.

## Limitations and roadmap

Current limits: one board per browser, desktop and mouse only, no JSON import yet, and the **Curate** button and avatar are placeholders.

Planned: multiple boards, a side panel, profiles, print/export, JSON import, and settings for fonts, accent color and the glow.

## Credits and license

Icons by [Tabler](https://tabler.io/icons); fonts Varela Round and Geologica via Google Fonts. UI designed in Figma. ISC license (see `package.json`).
