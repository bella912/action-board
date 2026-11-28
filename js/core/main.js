import { Board } from '../board/board.js'
import { initZoomPan } from '../board/zoomPan.js'
import { loadBoard, initPersistence, saveBoard } from './persistence.js'
import { initImageImporter } from './imageImporter.js'
import { initUndo } from './undo.js'
import { initCardModal } from '../ui/cardModal.js'
import { initChecklistPane } from '../ui/checklistPane.js'
import { initInfoModal } from '../ui/infoModal.js'
import { initTooltips } from '../ui/tooltip.js'
import { TITLE_MAX_LINES, DESCRIPTION_MAX_LINES, CHECKLIST_MAX_LINES } from './config.js'
import { clearDropPreview, updateDropPreview } from '../board/layoutAnimations.js'

// Hands the JS text limits to the CSS line clamps (see styles.css).
function applyConfigToCss(){
    const s = document.documentElement.style;
    s.setProperty("--overlay-text-lines", TITLE_MAX_LINES);
    s.setProperty("--title-max-lines", TITLE_MAX_LINES);
    s.setProperty("--description-max-lines", DESCRIPTION_MAX_LINES);
    s.setProperty("--checklist-max-lines", CHECKLIST_MAX_LINES);
}

applyConfigToCss();
initTooltips();
initInfoModal();
initUndo();
initZoomPan();
initCardModal();
initChecklistPane();

let restoring = true;
export const board = new Board(document.getElementById("board"), [], {
    onChange: () => {if (!restoring) saveBoard(); }
});

initPersistence(board);
initImageImporter({
    onImageLoaded: (img, atPos) => board.placeImage(img, atPos),
    onDragOver: updateDropPreview,
    onDragEnd: clearDropPreview,
});

// Restore from localStorage on startup, if anything was saved.
await loadBoard(board);
restoring = false;
document.body.classList.add("ready");




