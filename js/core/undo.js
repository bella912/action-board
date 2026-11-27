// UNDO SYSTEM
// Owns: the undo stack and the Ctrl/Cmd+Z shortcut.
// Needs: notifications (to show the "Undo" toast).
// Contract: every undo closure is responsible for its own saving and
// animation. This file just runs it.

import { showNotification } from '../ui/notifications.js'

const undoStack = [];
const UNDO_LIMIT = 50;
let undoIdCounter = 0;

export function pushUndo(undoFn, message = null){
    const entry = { id: ++undoIdCounter, undoFn, dismiss: null };
    undoStack.push(entry);
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    if (message) entry.dismiss = showNotification(message, { onUndo: () => undoById(entry.id) });
    return entry.id;
}

function run(entry){
    entry.undoFn();
    entry.dismiss?.();
}

function undo(){
    const entry = undoStack.pop();
    if (entry) run(entry);
}

export function undoById(id){
    const index = undoStack.findIndex(e => e.id === id);
    if (index !== -1) run(undoStack.splice(index, 1)[0]);
}

export function initUndo(){
    document.addEventListener("keydown", (e) => {
        const isUndoShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey;
        if (isUndoShortcut){
            e.preventDefault();
            undo();
        }
    });
}