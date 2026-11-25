## TODO

### 1. ES Modules
```js
// imageCard.js
import { saveBoard } from "./persistence.js";
import { pushUndo } from "./undo.js";
export class ImageCard { ... }
```

### 2. Break up `main.js`
- **`imageLoader.js`**: loadImage, probeStatus, loadImageChecked, pinterestCandidates, loadFirstWorking, describeImageError, plus needsProxy from constraints.js
- **`inputHandlers.js`**: paste, drop, and the add button
- **`liveEdit.js`**: enableLiveEditing and its line-counting helpers
- **`undo.js`**: the stack, pushUndo, undo, undoById
**`main.js`**: just startup wiring

### 2. Break up `popup.js`
- **`popup.js`**
- **`checklist.js`**
- **`infoModal.js`**

### 3. Break up `LayoutAnimations.js`
- **`droppreview.js`**
- **`layoutanimations.js`**

### 3. `constaints.js` to `config.js`
- keep only constants

3. Remove duplicated logic
Aura application exists twice (ImageCard.applyAura and applyPopupAura), both with the "old saves were [a, b]" array handling. Migrate old saves once in applyData or loadBoard, then delete the array handling everywhere.
Column creation is copy-pasted between addNewColumn and insertRestoredColumn. Extract a _createColumn().
Card state lives in three places (this.state, this.data.state, element.dataset.state) plus a getState that "fixes" desync. CSS only reads "dragging", and renderOverlay ignores state, so "titled"/"titling" are vestigial. Reduce it to a simple isDragging flag set by drag.js. This also removes a real bug: setState(undefined) writes the string "undefined" into the dataset.


4. Fix how cards talk to the rest of the app

ImageCard reaches out to the global board, openPopup and saveBoard. A light fix: have the board pass callbacks in when it creates a card (onOpen, onChange, onDelete), so a card knows nothing about the rest of the app. This also pays off when you add customization, since card data changes are exactly where you'd hook in new settings.

5. Add a settings module now

Your customization features need one saved-settings object (aura on/off, accent, font). tooltip.js already reads localStorage directly for its own flag, and persistence.js has its own key. Create a small storage.js with load(key)/save(key, value) plus a settings.js that owns defaults. Then move tips-seen into it. The new features slot in with no extra plumbing.


6. Small fixes to roll in
showNotification(..., null, "save") passes a third argument the function ignores.
popupText = ... is an accidental global (missing const).
.aura-ready is never added, so check whether glows rely on it.
Pin the Tabler icons version.
STATE, appData, popupHeader, createExpandButton and .img-long are dead.
