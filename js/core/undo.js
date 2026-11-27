/* 
UNDO SYSTEM 
*/

// IMPORTS
import { removeNotification, showNotification } from '../ui/notifications.js'
import { withLayoutAnimation } from '../board/layoutAnimations.js';
import { saveBoard } from '../core/persistence.js' 


const undoStack = [];
const UNDO_LIMIT = 50;
let undoIdCounter = 0;

export function pushUndo(undoFn, message = null){
    const entry = {id: ++undoIdCounter, undoFn};
    undoStack.push(entry);
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();

    if (message) showNotification(message, entry.id);
    return entry.id
}

function undo(){
    const entry = undoStack.pop();
    if (!entry) return;
    withLayoutAnimation(() => entry.undoFn());
    removeNotification(entry.id);
    saveBoard();
}

export function undoById(id){
    const index = undoStack.findIndex(e => e.id === id);
    if (index === -1) return;
    const [entry] = undoStack.splice(index, 1);
    withLayoutAnimation(() => entry.undoFn());
    saveBoard();
}

document.addEventListener("keydown", (e) => {
    const isUndoShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey;
    if (isUndoShortcut){
        e.preventDefault();
        undo();
    }
});