const boardElement = document.getElementById("board");
let columns = [];
const addButton = document.getElementById("add-button");
const board = new Board(boardElement, columns);

const appData = {
    board: board,
    columns: columns,
};

async function tryAddImage(imageUrl){
    showLoadingOverlay();
    try {
        const img = await loadImage(imageUrl)
        console.log("loaded image:", img);
        board.addImage(img);
    } catch (err) {
        console.error(err);
        alert("Failed to load image.")
    } finally {
        hideLoadingOverlay();
    }
}

async function tryDropImage(imageUrl, mouseX, mouseY){
    showLoadingOverlay();
    try {
        const img = await loadImage(imageUrl)
        console.log("loaded image:", img);
        const card = board.createImageCard(img);
        board.dropCard(card, mouseX, mouseY);
    } catch (err) {
        console.error(err);
        alert("Failed to load image.")
    } finally {
        hideLoadingOverlay()
    }
}

document.addEventListener("dragover", (e) => {
    e.preventDefault();
});

document.addEventListener("drop", (e) => {
    e.preventDefault();
    boardElement.classList.remove("drag-over")
});

function loadImage(url){
    const attempt = (useCors) => new Promise((resolve, reject) => {
        const img = new Image();
        if (useCors) img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("failed to load image"));
        img.src = url;
    });

    const isRemote = /^https?:/i.test(url);
    if (!isRemote) return attempt(false); // data: URLs are never tainted

    return attempt(true).catch(() => attempt(false));
}

document.addEventListener("paste", (e) => {
    if (document.activeElement?.isContentEditable) return;
    const items = e.clipboardData.items;
    for (const item of items){
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        const reader = new FileReader();
        reader.onload = (event) => tryAddImage(event.target.result);
        reader.readAsDataURL(file);
        return;
      }
    }

    const text = e.clipboardData.getData("text/plain")?.trim();
    if (text && isImageUrl(text)) {
        e.preventDefault();
        tryAddImage(text);
    }
});

function isImageUrl(text) {
    try {
        const url = new URL(text);
        return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname);
    } catch {
        return false;
    }
}

boardElement.addEventListener("dragover", (e) => {
    e.preventDefault();
    boardElement.classList.add("drag-over");
})
boardElement.addEventListener("dragleave", (e) => {
    if (!boardElement.contains(e.relatedTarget)) {
        boardElement.classList.remove("drag-over");
    }
});

boardElement.addEventListener("drop", (e) => {
    e.preventDefault();
    boardElement.classList.remove("drag-over");
    const mouseX = e.clientX;
    const mouseY = e.clientY;

    // DESKTOP IMGS — read as base64 (not URL.createObjectURL) so the
    // resulting src is durable and can actually be persisted/reloaded.
    const files = e.dataTransfer.files
    if (files.length > 0){
        for (const file of files){
            if (!file.type.startsWith("image/")) continue;
            const reader = new FileReader();
            reader.onload = (event) => tryDropImage(event.target.result, mouseX, mouseY);
            reader.readAsDataURL(file);
        }
        return;
    }

    // BROWSER IMGS — try HTML first to get the real img src
    const html = e.dataTransfer.getData("text/html");
    if (html) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        const img = doc.querySelector("img");
        if (img?.src && img.src.startsWith("http")) {
            tryDropImage(upgradePinterestUrl(img.src), mouseX, mouseY);
            return;
        }
    }

    const imageUrl = e.dataTransfer.getData("text/uri-list");
    tryAddImage(upgradePinterestUrl(imageUrl), mouseX, mouseY);
});

function upgradePinterestUrl(url) {
    try {
        const u = new URL(url);
        if (u.hostname.includes("pinimg.com")) {
            return url.replace(/\/(\d+x\d*|\d+x)\//, "/originals/");
        }
    } catch {}
    return url;
}

addButton.addEventListener("click", ()=> {
    let url = prompt("Enter image URL: ",
        "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s");
    if (!url) return;
    tryAddImage(url);
});

function enableLiveEditing(displayEl, { maxLines = 3, emptyText = "", onSave = () => {}} = {}) {
    displayEl.style.cursor = "text";
    displayEl.addEventListener("click", startEditing);

    function startEditing(selectAll = false){
        const textarea = document.createElement("textarea");
        textarea.value = (displayEl.textContent === emptyText) ? "" : displayEl.textContent;
        textarea.className = displayEl.className + " editing-input";
        textarea.rows = 1;

        const style = getComputedStyle(displayEl);
        textarea.style.font = style.font;
        textarea.style.letterSpacing = style.letterSpacing;
        textarea.style.width = style.width;
        textarea.style.lineHeight = style.lineHeight;
        textarea.style.resize = "none";
        textarea.style.padding = 0;
        textarea.style.overflow = "hidden";
        textarea.style.background = "transparent";
        textarea.style.color = style.color;

        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
        const maxHeight = lineHeight * maxLines;

        displayEl.replaceWith(textarea);
        fitToContent(textarea, maxHeight);
        textarea.focus();

        if (true){
            textarea.select();
        } else {
            textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }

        let lastGoodValue = textarea.value;
        let lastGoodCaret = textarea.value.length;

        textarea.addEventListener("input", () => {
            const caret = textarea.selectionStart;
            fitToContent(textarea, maxHeight);

            if (textarea.scrollHeight > maxHeight + 1){
                textarea.value = lastGoodValue;
                fitToContent(textarea, maxHeight);
                textarea.setSelectionRange(lastGoodCaret, lastGoodCaret);
                flashLimitHit(textarea);
            } else {
                lastGoodValue = textarea.value;
                lastGoodCaret = caret;
            }
        });

        textarea.addEventListener("keydown", (e) => {
            if (e.key === "Escape"){ textarea.value = displayEl.textContent; textarea.blur(); }
        });

        textarea.addEventListener("blur", () => finishEditing(textarea));
    }

    function finishEditing(textarea){
        const oldValue = displayEl.textContent;
        const value = textarea.value.trim() || emptyText;
        displayEl.textContent = value;
        textarea.replaceWith(displayEl);
        onSave(value);
        if (value !== oldValue){
            pushUndo(() => {
                onSave(oldValue);
                if (displayEl.isConnected){
                    displayEl.textContent = oldValue;
                }
            })
        }
    }

    displayEl._startEditing = startEditing;
}

function fitToContent(textarea, maxHeight){
    textarea.style.height = "auto";
    const target = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = target + "px";
}

function flashLimitHit(el){
    el.classList.remove("limit-hit");
    void el.offsetWidth;
    el.classList.add("limit-hit");
}

function showLoadingOverlay() {
    document.getElementById("loading-overlay").classList.add("active");
}

function hideLoadingOverlay() {
    document.getElementById("loading-overlay").classList.remove("active");
}

// UNDO SYSTEM
const undoStack = [];
const UNDO_LIMIT = 50;
let undoIdCounter = 0;

function pushUndo(undoFn, message = null){
    const entry = {id: ++undoIdCounter, undoFn};
    undoStack.push(entry);
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();

    if (message) showNotification(message, entry.id);
    return entry.id
}

function undo(){
    const entry = undoStack.pop();
    if (!entry) return;
    entry.undoFn();
    removeNotification(entry.id);
    saveBoard();
}

function undoById(id){
    const index = undoStack.findIndex(e => e.id === id);
    if (index === -1) return;
    const [entry] = undoStack.splice(index, 1);
    entry.undoFn();
    saveBoard();
}

document.addEventListener("keydown", (e) => {
    const isUndoShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey;
    if (isUndoShortcut){
        e.preventDefault();
        undo();
    }
});

// Restore from localStorage on startup, if anything was saved.
(async () => {
    await loadBoard(board);
})();