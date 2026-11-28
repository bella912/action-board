# Changelog

All notable changes to Action Board, newest first. The format follows [Keep a Changelog](https://keepachangelog.com), and versions follow [Semantic Versioning](https://semver.org).

## How versions work

Versions look like `MAJOR.MINOR.PATCH`:

- **MAJOR** (`2.0.0`): a big redesign, or a change that breaks previously saved data.
- **MINOR** (`1.3.0`): new features that users can see or use.
- **PATCH** (`1.5.1`): bug fixes and internal cleanup with no new features.

---

## [1.5.1] - 2026-11-27

Code restructure. No new features.

### Changed
- Organized files into `css/` and `js/` folders, with `js/` split into `board`, `core`, `ui` and `util`.
- Converted to ES modules with a single entry point (`js/core/main.js`).
- Split the large files by job: image loading, image importing, live text editing, undo, the card modal, the checklist pane and the info modal each have their own module.
- Moved the checklist rules into a `Checklist` class with no DOM dependency.
- Made columns plain model objects (`{ id, element, cards }`) so the board owns card order, and the DOM follows.
- Made `config.js` constants-only. Text limits are copied into CSS at startup.
- Broke the import cycle between `undo.js` and `notifications.js`, and removed the board's dependency on card internals.
- Persistence receives the board through `initPersistence` instead of importing it.
- Replaced the three-way card drag state with a single `isDragging` flag.
- Simplified aura handling to a single glow color.
- Improved UI responsiveness.

### Fixed
- File name mismatch between `layoutAnimation.js` and `layoutAnimations.js` that would break a deployed copy.
- A missing `const` declaration and an extra argument in a `showNotification` call.
- Pinned the Tabler icon font to a specific version.

### Removed
- Unused code and unused methods.

---

## [1.5.0] - 2026-11-16

UI polish. The interface was redesigned in Figma and applied to the app.

### Added
- Redesigned look: frosted-glass surfaces, two-font typography (Varela Round and Geologica), new icons and buttons, and a header with an info button.
- **Aura glow.** Each card glows in a color picked from its image. The algorithm favors vivid colors and edge pixels, and lightens the glow when the image border is white.
- A proxy fallback so glow colors work for hosts that block pixel reads (such as Pinterest's image host). See the CORS note in the project docs.
- **Zoom and pan.** Wheel or pinch to zoom, right-drag or two-finger scroll to pan, and `0` to reset. Card titles scale up when zoomed out.
- Smooth layout animations: cards glide to their new position when anything is added, removed or moved.
- A drop preview that slides cards apart to show where a dragged card will land.
- Drag-to-reorder for checklist steps.
- Collapsible text fields in the card popup, and a close button.
- Tooltips redesigned, with some shown only once.
- Specific, friendly messages when an image fails to load (offline, timeout, blocked, not found, and so on).
- An empty-state hint for a new board.

### Changed
- Notification and error toast styling.
- Card popup restyled with a bottom-to-top image gradient and a glowing progress bar.

---

## [1.4.0] - 2026-10-27

Persistence.

### Added
- Boards save to the browser (`localStorage`) and restore on reload, including titles, descriptions, checklists and glow colors.
- JSON export with Ctrl/Cmd+S.

### Changed
- Cards and the board were reworked so their data can be serialized to JSON.

---

## [1.3.0] - 2026-08-29

Checklists and UX.

### Added
- **Goal checklists.** Add, edit, check off and delete steps. A progress bar and a header message that changes with progress.
- Pressing Enter saves a step and starts the next one.
- **Undo** with Ctrl/Cmd+Z and a 50-step stack, covering deleted cards, deleted checklist items and text edits.
- A notification center with an **Undo** button on destructive actions.
- An info popup with usage tips, and reusable tooltips.
- Pasting an image link, and full-resolution URL extraction for images dragged from Pinterest.
- Click to open a card, click and hold to move it.

### Fixed
- Dragged cards now keep their orientation styling while scaled.
- Narrowed the overlay text box so it stays out of the way of dragging.

### Removed
- The add-by-link button was temporarily removed while link import was reworked. It has since returned as a testing helper.

---

## [1.2.0] - 2026-06-29

Safeguards and a new boundless layout.

### Added
- **Boundless board.** Columns are created on demand, and the board grows outward from the center. Columns are removed when their last card is deleted.
- Dragging a card past the left or right edge creates a new column.
- A limit on the number of columns, and a column-height limit that sends new cards to the shortest column instead of failing.
- Text length limits for titles, descriptions and checklist steps, enforced while typing, with paste guards.
- Dropping an image from the browser or desktop places it at the cursor position.

### Changed
- Replaced the earlier fixed-capacity layout (kept on an experiment branch). It forced awkward packing and could fill up for good.
- Reworked `board.js` into a `Board` class that manages columns and card placement in one place.

### Fixed
- Dropping an image to the right of the first column placed it incorrectly.
- Full columns discarded dropped images. They now fall back to the shortest column.

---

## [1.1.0] - 2026-06-08

Functionality overhaul.

### Added
- Delete cards, and close the popup by clicking outside it.
- Editable titles on the board by hovering over a card.
- A details popup with a title and description.
- Reorder cards by dropping between two others.
- Drag and drop uploads from the browser and from files.
- Error handling for images that fail to load.

### Changed
- Refactored into modules, with cards as a class.

---

## [1.0.0] - 2026-05-19

Core MVP. The project started on 2026-02-24 with the initial HTML structure and styling. Image upload and dragging followed in mid-May.

### Added
- Add images by URL.
- Images are cropped to one of three card shapes based on their proportions.
- New images are distributed evenly across columns.
- Drag cards between columns.
- Editable titles that appear on hover.

---

## Planned

**1.6.0** (next minor)
- Settings and customization: aura on or off, fonts, accent color.
- Import a board from a saved JSON file.

**2.0.0** (major)
- Multiple boards.
- Side panel and profiles.
- Print and export a board.
- A spacing balance button.

Multiple boards change the saved-data shape from one list of columns to a list of boards, which is why this is a major version.