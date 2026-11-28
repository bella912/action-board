# Architecture

A short tour of how Action Board is built. For the reasoning behind specific choices, see [DECISIONS.md](DECISIONS.md).

## Overview

A static, client-only app: HTML, CSS and vanilla JavaScript ES modules. No framework, build step or server. State lives in memory and is mirrored to `localStorage`.

Four ideas explain most of the code:

1. **The model is the source of truth; the DOM follows.** `Board.columns` is an array of `{ id, element, cards[] }`. Order and membership live in `cards`; the DOM is updated as a side effect.
2. **One save signal.** Anything that changes saved data calls `onChange`, which ends in a debounced `saveBoard()`. Restoring a save never triggers a save.
3. **Layout changes are animated centrally.** Anything that adds, removes or moves cards runs inside `withLayoutAnimation()` (FLIP technique).
4. **Undo closures own their side effects.** `undo.js` only stores and runs functions; each one restores state, saves and animates itself.

## Module map

`main.js` is the composition root: it creates the board, calls every `initX()` and wires modules together. Dependencies are meant to point downward. Dotted arrows are known exceptions (see [Known issues](#known-issues)). `config.js` is omitted because nearly every module imports it.

```mermaid
flowchart TD
    main["core/main.js"]

    subgraph sgBoard["board/"]
        Board["board.js"]
        Drag["drag.js"]
        Card["imageCard.js"]
        CL["checklist.js"]
        LA["layoutAnimations.js"]
        ZP["zoomPan.js"]
    end

    subgraph sgCore["core/"]
        Imp["imageImporter.js"]
        Pers["persistence.js"]
        Undo["undo.js"]
    end

    subgraph sgUi["ui/"]
        Modal["cardModal.js"]
        CP["checklistPane.js"]
        Info["infoModal.js"]
        Notif["notifications.js"]
        Tip["tooltip.js"]
    end

    subgraph sgUtil["util/"]
        Aura["aura.js"]
        Loader["imageLoader.js"]
        Live["liveEdit.js"]
        Motion["motion.js"]
    end

    main --> Board
    main --> ZP
    main --> Imp
    main --> Pers
    main --> Undo
    main --> Modal
    main --> CP
    main --> Info
    main --> Tip
    main --> LA

    Board --> Card
    Board --> Drag
    Board --> LA
    Board --> Undo
    Card --> CL
    Card --> Aura
    Card --> Live
    LA --> ZP
    LA --> Motion
    Drag --> LA
    Drag --> ZP

    Modal --> CP
    Modal --> Live
    CP --> Undo
    CP --> Live
    CP --> Motion
    Live --> Undo
    Undo --> Notif
    Pers --> Loader
    Pers --> Notif
    Imp --> Loader
    Imp --> Notif
    Aura --> Loader

    Drag -.-> Modal
    Card -.-> Modal
```

**Startup order** (`main.js`): copy text limits into CSS variables → init tooltips, info modal, undo, zoom/pan, card modal, checklist pane → create the board → init persistence and the image importer → `await loadBoard()` → add the `ready` class to `<body>`. A `restoring` flag keeps the restore from triggering saves.

## Data model

```mermaid
classDiagram
    class Board {
        +columns: Column[]
        +placeImage(img, atPos)
        +dropCard(card, x, y)
        +deleteCard(card)
    }
    class Column {
        <<plain object>>
        +id
        +element
        +cards: ImageCard[]
    }
    class ImageCard {
        +data
        +checklist
        +element
        +toData()
        +applyData(saved)
    }
    class Checklist {
        +items
        +percent
    }
    Board "1" *-- "0..8" Column
    Column "1" o-- "*" ImageCard
    ImageCard "1" *-- "1" Checklist
```

The saved format (in `localStorage["visionboard-data"]` and the exported `.json`) is an array of columns, each an array of cards:

```jsonc
[
  [
    {
      "id": "card-1730000000000-ab12cd",
      "src": "https://...jpg",              // URL, or a data: URL for files/paste
      "title": "Run a half marathon",
      "description": "why this goal...",
      "checklist": [{ "id": "item-...", "text": "Pick a race", "done": true }],
      "state": "titled",
      "aspect": "img-horizontal",           // horizontal | vertical | square, from the image ratio
      "aura": "rgba(139, 177, 235, 0.87)"   // glow color, or null
    }
  ]
]
```

## Key flows

### Adding an image

Drop, paste and the **+** button all find a URL and call one function, `importImage(url, atPos)`. Files and clipboard images are read as base64 so the saved `src` is durable.

```mermaid
sequenceDiagram
    actor U as User
    participant Imp as imageImporter
    participant Ldr as imageLoader
    participant B as Board
    participant C as ImageCard
    participant P as persistence

    U->>Imp: drop / paste / + button
    Imp->>Ldr: loadImageFromUrl(url)
    Ldr-->>Imp: loaded img (or an error)
    Imp->>B: placeImage(img, atPos) via main.js
    B->>C: new ImageCard + makeDraggable
    B->>B: place at drop point, or in the shortest column
    B->>P: onChange, then debounced save
    C-->>B: glow color arrives later, calls onChange
    B->>P: onChange again, debounced save
```

### Click versus drag

`drag.js` distinguishes a click from a drag with a small state machine. A quick click opens the card; holding for 250 ms or moving more than 15 px starts a drag.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Pending: mousedown (left button)
    Pending --> Dragging: held 250 ms, or moved over 15 px
    Pending --> Idle: mouseup, opens the card
    Dragging --> Idle: mouseup, drops the card
```

On drop, the board picks a column from the pointer's x (a new column if past either edge) and an insertion point from its y. The drop runs inside `withLayoutAnimation` so the card settles smoothly.

### Saving and restoring

Changes call onChange → saveBoard(), debounced by 400 ms, to serialize and write the board to localStorage. During restore, a restoring flag in main.js blocks saves—except late proxy glow colors (such as from Pinterest), which can cause one harmless re-save. Storage errors show one toast.

On load, loadBoard() builds columns left to right, retrying each image up to 3 times with increasing backoff. Failed cards are skipped with one summary toast and pruned on the next save so they stay gone.

### Undo

A stack of up to 50 closures, run with Ctrl/Cmd+Z or the toast's **Undo** button.

| Action | Pushed by |
| --- | --- |
| Delete a card | `Board.deleteCard` |
| Delete or reorder a checklist step | `checklistPane` |
| Edit a title, description or step | `liveEdit` |

Moving and adding cards are not undoable.

## Core systems

- **Zoom and pan** (`zoomPan.js`). `#board` gets `translate(x, y) scale(z)`. Screen measurements (`getBoundingClientRect`, pointer coordinates) are divided by the zoom to get layout pixels; `offsetTop`/`offsetHeight` are already layout pixels. Zoom is 0.25–3 and panning is clamped to the board plus a margin.
- **Layout animation** (`layoutAnimations.js`). `withLayoutAnimation` records every card's position, runs the change, re-measures, then animates each card from old to new (new cards fade in). Nested calls collapse into the outermost one, and reduced-motion users get no animation.
- **Drop preview.** While dragging, cards in the target column slide apart using the CSS `translate` property, so it combines with hover scaling and the FLIP animations.
- **Column growth.** New columns alternate left and right so the board grows from the center. New cards go to the shortest column (ties go toward the center). A column is full at 1500 px, and the board holds at most 8 columns.
- **Glow color** (`aura.js`). Downscales the image to 48 px, weights pixels by vividness (more near the edges, less when very light or dark), groups them into hue bins, applies a hue preference (blues and pinks favored), and then lightens the winner. Opacity follows how close it is to the edge color.
- **Image loading and CORS** (`imageLoader.js`). Tries a CORS load first (so pixels are readable), then a plain one. Hosts known to block pixel reads (Pinterest) go straight to a proxied 64 px copy used only for color. Pinterest URLs are upgraded to larger sizes, and failures map to specific messages in `config.js`.
- **Click-to-edit text** (`liveEdit.js`). Swaps text for a styled `<textarea>`, counts wrapped lines on every keystroke, and reverts any input over the limit. Limits come from `config.js` and also drive the CSS line clamps.
- **Checklist popup** (`cardModal.js` + `checklistPane.js`). One shared modal whose contents are swapped per card. Steps are reordered with pointer events (not HTML5 drag and drop), with auto-scroll near the edges.

## CSS

One file (`css/styles.css`) with a table of contents: variables, base, header, board, image card, modal, info modal, toasts, tooltips, utilities.

- Design tokens (two fonts, palette, glass surfaces, sizes) are CSS custom properties at the top.
- The modal is sized with a scale unit `--u`, so it grows and shrinks with the window.
- JS sets `--aura-a` on each card; CSS derives the glows from it.
- State is expressed with attributes and classes (`data-state`, `.aura-ready`, `.drag-over`, `body.ready`).

## File reference

| File | Responsibility |
| --- | --- |
| `board/board.js` | Column model, card placement, drop and delete logic |
| `board/checklist.js` | One card's checklist data and rules (no DOM) |
| `board/drag.js` | Click-versus-drag detection and the drag itself |
| `board/imageCard.js` | One card: data, element, overlay, save/restore shape |
| `board/layoutAnimations.js` | FLIP animations, removal animation, drop preview |
| `board/zoomPan.js` | Zoom/pan state, board transform, input handling |
| `core/main.js` | Startup order and wiring |
| `core/config.js` | Constants: text limits, wording, progress tiers, error messages |
| `core/imageImporter.js` | Every way an image enters (button, paste, drops) and error reporting |
| `core/persistence.js` | Board to `localStorage`, plus JSON export |
| `core/undo.js` | Undo stack and shortcut |
| `ui/cardModal.js` | Goal popup: image, title, description |
| `ui/checklistPane.js` | Checklist rows, progress bar, add, delete, reorder |
| `ui/infoModal.js` | "How to use" carousel |
| `ui/notifications.js` | Toasts and error messages |
| `ui/tooltip.js` | Shared tooltip with "show once" memory |
| `util/aura.js` | Glow color from an image |
| `util/imageLoader.js` | URL to loaded image, and explaining failures |
| `util/liveEdit.js` | Click-to-edit text with line limits and undo |
| `util/motion.js` | Reduced-motion preference helper |

## Known issues

1. **No loading overlay styles.** `#loading-overlay` has no CSS rule, so the interaction freeze during image fetches isn't active.
2. **Inverted dependencies** (the dotted arrows).
   - `drag` and `imageCard` call into `cardModal` directly. This is deliberate: a card hands itself to the modal so the modal knows what to display.
