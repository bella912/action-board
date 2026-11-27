import { Board } from '../board/board.js'
import { loadBoard } from '../core/persistence.js'
import { initImageImporter } from './imageImporter.js';

const boardElement = document.getElementById("board");
let columns = [];
export const board = new Board(boardElement, columns);

// What happens when the importer has a finished image.
// `atPos` is { x, y } for a drop, or null for paste / the add button.
function handleLoadedImage(img, atPos) {
    board.placeImage(img, atPos);
}
 
initImageImporter({
    onImageLoaded: handleLoadedImage,
});
 

// Restore from localStorage on startup, if anything was saved.
(async () => {
    await loadBoard(board);
})();
