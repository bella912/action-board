/* 
UNDO SYSTEM 
*/

// IMPORTS
import { showNotification } from '../ui/notifications.js'
import { withLayoutAnimation } from '../board/layoutAnimations.js';
import { saveBoard } from '../core/persistence.js' 

const undoStack = [];
const UNDO_LIMIT = 50;
let undoIdCounter = 0;

export function pushUndo(undoFn, message = null){
    const entry = {id: ++undoIdCounter, undoFn, dismiss: null};
    undoStack.push(entry);
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    if (message) entry.dismiss = showNotification(message, { onUndo: () => undoById(entry.id)});
    return entry.id
}

function run(entry){
    withLayoutAnimation(() => entry.undoFn());
    entry.dismiss?.();
    saveBoard();
}

function undo(){
    const entry = undoStack.pop();
    if (entry) run(entry);
}

export function undoById(id){
    const index = undoStack.findIndex(e => e.id === id);
    if (index !== -1){ 
        const entry = undoStack.splice(index, 1)[0]; 
        run(entry)
    }
}

document.addEventListener("keydown", (e) => {
    const isUndoShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey;
    if (isUndoShortcut){
        e.preventDefault();
        undo();
    }
});