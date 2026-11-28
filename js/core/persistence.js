import { loadImage } from '../util/imageLoader.js'
import { showError, showNotification } from "../ui/notifications.js";

// PERSISTENCE
// Board model -> localStorage, and back. Keep this file dumb: it only
// knows about the plain-data shape (columns of card.toData()), never the
// DOM. If you outgrow localStorage's size cap later, this is the only
// file that needs to change (swap the two localStorage calls for IndexedDB).

const STORAGE_KEY = "visionboard-data";
const SAVE_DEBOUNCE_MS = 400;
const RESTORE_ATTEMPTS = 3;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let saveTimer = null;
let saveErrorShown = false;
let boardRef = null;

export function initPersistence(board){
    boardRef = board;
    document.addEventListener("keydown", (e) => { // Ctrl/Cmd+S moves in here
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s") {
            e.preventDefault();
            downloadBoard();
        }
    });
}
export function saveBoard(){
    if (!boardRef) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeBoard(boardRef)));
        saveErrorShown = false;
    } catch (err) {
        console.error("Failed to save board:", err);
        if (!saveErrorShown) {
            saveErrorShown = true;
            const full = err?.name === "QuotaExceededError";
            showError("Your latest changes couldn’t be saved",
                    full ? "Browser storage is full. Delete a few images to free up space. Until then, changes will be lost on refresh."
                        : "Your browser may be blocking storage (private mode?). Changes will be lost on refresh.");
        }
    }
    }, SAVE_DEBOUNCE_MS);
}

// Returns true if a saved board was found and restored.
export async function loadBoard(boardInstance){
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    let data;
    try {
        data = JSON.parse(raw);
    } catch (err) {
        console.error("Failed to parse saved board:", err);
        return false;
    }
    let failed = 0;
    for (const colData of data){
        if (!colData.length) continue; // skip empty columns entirely
        const column = boardInstance.addRightColumn();
        if (!column) break; // hit MAX_COLUMNS

        for (const cardData of colData){
            try {
                const img = await loadImageWithRetry(cardData.src);
                const card = boardInstance.createImageCard(img);
                card.applyData(cardData);
                boardInstance.insertCard(column, card, null, { bypassCapacity: true });
            } catch (err) {
                // Most likely cause: a saved blob: URL from before the
                // desktop-drop fix, or a dead remote image URL.
                failed++;
                console.error("Failed to restore a card, skipping it:", err);
            }
        }
    }
    if (failed) {
        showError(failed + (failed === 1 ? " image" : " images") + " couldn’t be restored",
                "They may have been removed from the site they came from. Images added from files on your computer aren’t affected.");
    }
    return true;
}

async function loadImageWithRetry(src){
    let lastErr;
    for (let i = 1; i <= RESTORE_ATTEMPTS; i++){
        try { return await loadImage(src); }
        catch (err) { lastErr = err; if (i < RESTORE_ATTEMPTS) await sleep(500 * i); }
    }
    throw lastErr;
}

function serializeBoard(boardInstance){
    return boardInstance.columns.map(col => col.cards.map(card => card.toData()));
}

// function clearSavedBoard(){
//     localStorage.removeItem(STORAGE_KEY);
// }

// DEV EXPORT: Ctrl/Cmd+S downloads the board as a JSON file.
// Same shape as the localStorage save, so it can be loaded back in as-is.
function downloadBoard(){
    const data = serializeBoard(boardRef); // live state, not localStorage (saves are debounced)
    const cardCount = data.reduce((n, col) => n + col.length, 0);
    if (!cardCount) {
        showError("Nothing to save", "The board is empty.");
        return;
    }

    const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "actionboard-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showNotification("Board saved to file (" + cardCount + (cardCount === 1 ? " card)" : " cards)"), {type: "save"});
}
