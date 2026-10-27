// PERSISTENCE
// Board model -> localStorage, and back. Keep this file dumb: it only
// knows about the plain-data shape (columns of card.toData()), never the
// DOM. If you outgrow localStorage's size cap later, this is the only
// file that needs to change (swap the two localStorage calls for IndexedDB).

const STORAGE_KEY = "visionboard-data";
const SAVE_DEBOUNCE_MS = 400;
let saveTimer = null;

function serializeBoard(boardInstance){
    return boardInstance.columns.map(col => col.cards.map(card => card.toData()));
}

function saveBoard(){
    if (typeof board === "undefined" || !board) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        try {
            const data = serializeBoard(board);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (err) {
            console.error("Failed to save board:", err);
        }
    }, SAVE_DEBOUNCE_MS);
}

// Returns true if a saved board was found and restored.
async function loadBoard(boardInstance){
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    let data;
    try {
        data = JSON.parse(raw);
    } catch (err) {
        console.error("Failed to parse saved board:", err);
        return false;
    }

    for (const colData of data){
        if (!colData.length) continue; // skip empty columns entirely
        const column = boardInstance.addNewColumn();
        if (!column) break; // hit MAX_COLUMNS

        for (const cardData of colData){
            try {
                const img = await loadImage(cardData.src);
                const card = boardInstance.createImageCard(img);
                card.applyData(cardData);
                boardInstance.insertCard(column, card);
            } catch (err) {
                // Most likely cause: a saved blob: URL from before the
                // desktop-drop fix, or a dead remote image URL.
                console.error("Failed to restore a card, skipping it:", err);
            }
        }
    }
    return true;
}

function clearSavedBoard(){
    localStorage.removeItem(STORAGE_KEY);
}