import { Board } from '../board/board.js'
import { loadBoard, initPersistence } from '../core/persistence.js'
import { initImageImporter } from './imageImporter.js';

const boardElement = document.getElementById("board");
let columns = [];
export const board = new Board(boardElement, columns);

initPersistence(board);

initImageImporter({
    onImageLoaded: (img, atPos) => board.placeImage(img, atPos)
    // What happens when the importer has a finished image.
    // atPos is { x, y } for a drop, or null for paste / the add button.
});

// initTooltips()
// initUndoShortcut()
// initInfoModal()

// Restore from localStorage on startup, if anything was saved.
await loadBoard(board);
document.body.classList.add("ready");