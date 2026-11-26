import { IMAGE_ERRORS, needsProxy } from './constraints.js'
import { Board } from '../board/board.js'
import { showError, removeNotification, showNotification } from '../ui/notifications.js'
import { withLayoutAnimation, clearDropPreview, updateDropPreview } from '../board/layoutAnimations.js';
import { loadBoard, saveBoard } from '../core/persistence.js' 

const boardElement = document.getElementById("board");
let columns = [];
const addButton = document.getElementById("add-button");
export const board = new Board(boardElement, columns);
const dropZone = document.getElementById("board-viewport");
const IMAGE_LOAD_TIMEOUT = 15000;

// EMPTY STATE
export function updateEmptyState(){
    const hasCards = board.columns.some(col => col.cards.length > 0);
    document.getElementById("empty-state").classList.toggle("visible", !hasCards);
}

class ImageLoadError extends Error {
    constructor(kind, url, status = null){
        super("Image load failed: " + kind + (status ? " (" + status + ")" : ""));
        this.kind = kind;     // "timeout" | "load-failed" | "http-error"
        this.url = url;
        this.status = status;
    }
}

// Decides WHICH failure this is. The wording lives in IMAGE_ERRORS (constraints.js).
function describeImageError(err, url){
    // Known facts first
    if (!navigator.onLine) return IMAGE_ERRORS.offline;
    if (/^data:/i.test(url || "")) return IMAGE_ERRORS.unreadable;

    if (err?.kind === "http-error") {
        const s = err.status;
        if (s === 404 || s === 410) return IMAGE_ERRORS.notFound;
        if (s === 401 || s === 403) return IMAGE_ERRORS.forbidden;
        if (s === 429)              return IMAGE_ERRORS.rateLimited;
        if (s >= 500)               return IMAGE_ERRORS.serverError;
        return IMAGE_ERRORS.blocked; // other 4xx: nothing more specific to say
    }
    if (err?.kind === "timeout") return IMAGE_ERRORS.timeout;

    // Guesses last: the browser hid the real cause
    if (!isImageUrl(url)) return IMAGE_ERRORS.notAnImage;
    return IMAGE_ERRORS.blocked;
}

function reportImageError(err, url){
    console.error("Image load error:", err, url);
    const { title, detail } = describeImageError(err, url);
    showError(title, detail);
}

async function tryAddImage(imageUrl){
    showLoadingOverlay();
    try {
        const img = await loadFirstWorking(pinterestCandidates(imageUrl));
        board.addImage(img);
    } catch (err) {
        reportImageError(err, imageUrl);
    } finally {
        hideLoadingOverlay();
    }
}

async function tryDropImage(imageUrl, mouseX, mouseY){
    showLoadingOverlay();
    try {
        const img = await loadFirstWorking(pinterestCandidates(imageUrl));
        const card = board.createImageCard(img);
        withLayoutAnimation(() => {
            clearDropPreview({ instant: true });
            board.dropCard(card, mouseX, mouseY);
        });
    } catch (err) {
        reportImageError(err, imageUrl);
    } finally {
        clearDropPreview(); // no-op on success; closes the gap if loading failed
        hideLoadingOverlay();
    }
}

export function loadImage(url){
    const attempt = (useCors) => new Promise((resolve, reject) => {
        const img = new Image();
        const timer = setTimeout(() => {
            img.onload = img.onerror = null;
            reject(new ImageLoadError("timeout", url));
        }, IMAGE_LOAD_TIMEOUT);
        if (useCors) img.crossOrigin = "anonymous";
        img.onload = () => { clearTimeout(timer); resolve(img); };
        img.onerror = () => { clearTimeout(timer); reject(new ImageLoadError("load-failed", url)); };
        img.src = url;
    });

    if (!/^https?:/i.test(url) || needsProxy(url)) return attempt(false);
    // a timeout isn't a CORS problem, so don't wait through a second attempt
    return attempt(true).catch((err) =>
        err.kind === "timeout" ? Promise.reject(err) : attempt(false));
}

// Reads the HTTP status of a remote image. Returns null when the browser won't
// let us see it (no CORS headers, network error), in which case we can't tell.
async function probeStatus(url){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), IMAGE_LOAD_TIMEOUT);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        ctrl.abort(); // headers are enough, skip downloading the body
        return res.status;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

// Used for user-added images only. Restoring saved cards and the aura proxy
// keep using plain loadImage so startup doesn't make extra requests.
async function loadImageChecked(url){
    if (/^https?:/i.test(url)) {
        const status = await probeStatus(url);
        if (status !== null && status >= 400) {
            throw new ImageLoadError("http-error", url, status);
        }
    }
    return loadImage(url);
}

document.addEventListener("paste", (e) => {
    if (document.activeElement?.isContentEditable) return;
    const items = e.clipboardData.items;
    for (const item of items){
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        const reader = new FileReader();
        reader.onerror = () => showError(IMAGE_ERRORS.unreadable);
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

// Page-wide: stop the browser from navigating to a dropped file if you miss the board
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
    e.preventDefault();
    boardElement.classList.remove("drag-over");
});

// Board area: the whole viewport is the drop target (it stays full-size when zoomed out)
dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    boardElement.classList.add("drag-over");
    updateDropPreview(e.clientX, e.clientY);
});
dropZone.addEventListener("dragleave", (e) => {
    if (!dropZone.contains(e.relatedTarget)) {
        boardElement.classList.remove("drag-over");
        clearDropPreview();    }
});

dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    boardElement.classList.remove("drag-over");
    const mouseX = e.clientX;
    const mouseY = e.clientY;

    // DESKTOP IMGS — read as base64 (not URL.createObjectURL) so the
    // resulting src is durable and can actually be persisted/reloaded.
    const files = e.dataTransfer.files;
    if (files.length > 0){
        for (const file of files){
            if (!file.type.startsWith("image/")) {
                showError("“" + file.name + "” isn’t an image",
                        "Only image files (PNG, JPG, WebP, GIF…) can be added to the board.");
                continue;
            }
            const reader = new FileReader();
            reader.onload = (event) => tryDropImage(event.target.result, mouseX, mouseY);
            reader.onerror = () => showError(IMAGE_ERRORS.unreadable);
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
            tryDropImage(img.src, mouseX, mouseY);
            return;
        }
    }
    const imageUrl = e.dataTransfer.getData("text/uri-list");
    if (imageUrl) {
        tryDropImage(imageUrl, mouseX, mouseY);
    } else {
        showError(IMAGE_ERRORS.notDroppable);
    }
});

// Pinterest: try the biggest version first, then step down, then the URL as given.
function pinterestCandidates(url){
    try {
        if (!/(^|\.)pinimg\.com$/i.test(new URL(url).hostname)) return [url];
    } catch { return [url]; }
    const swap = (size) => url.replace(/\/(originals|\d+x\d*)\//, "/" + size + "/");
    return [...new Set([swap("originals"), swap("736x"), swap("564x"), swap("474x"), url])];
}

async function loadFirstWorking(urls){
    let lastErr;
    for (const u of urls){
        try { return await loadImageChecked(u); }
        catch (err) { lastErr = err; }
    }
    throw lastErr;
}

addButton.addEventListener("click", ()=> {
    let url = prompt("Enter image URL: ",
        "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s");
    if (!url) return;
    tryAddImage(url);
});

// Options:
//   maxLines     - hard limit on lines of text (see constraints.js)
//   clickToEdit  - clicking the element starts editing (default true). Set false
//                  when something else (a button) calls displayEl._startEditing().
//   saveOnEnter  - Enter saves instead of adding a new line (Shift+Enter still does).
//   onEnter      - runs right after an Enter-save (e.g. to create the next checklist item).
export function enableLiveEditing(displayEl, { maxLines = 3, emptyText = "", onSave = () => {}, clickToEdit = true, saveOnEnter = false, onEnter = null } = {}) {
    if (clickToEdit) {
        displayEl.style.cursor = "text";
        displayEl.addEventListener("click", startEditing);
    }

    function startEditing(){
        const textarea = document.createElement("textarea");
        textarea.value = (displayEl.textContent === emptyText) ? "" : displayEl.textContent;
        textarea.className = displayEl.className + " editing-input";
        textarea.rows = 1;

        // Copy the look of the text being edited. Read everything from the
        // computed style BEFORE displayEl leaves the DOM (a detached element
        // reports empty values). Longhands, not the `font` shorthand.
        const style = getComputedStyle(displayEl);
        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
        textarea.style.fontFamily = style.fontFamily;
        textarea.style.fontSize = style.fontSize;
        textarea.style.fontWeight = style.fontWeight;
        textarea.style.fontStyle = style.fontStyle;
        textarea.style.letterSpacing = style.letterSpacing;
        textarea.style.lineHeight = lineHeight + "px";
        textarea.style.textAlign = style.textAlign;
        textarea.style.color = style.color;
        textarea.style.width = style.width;

        // No padding / border / min-height, so the box is exactly N lines tall
        // and line counting is exact (underlines are box-shadows in the CSS).
        textarea.style.boxSizing = "content-box";
        textarea.style.padding = "0";
        textarea.style.border = "0";
        textarea.style.minHeight = "0";
        textarea.style.maxHeight = "none";
        textarea.style.resize = "none";
        textarea.style.overflow = "hidden";
        textarea.style.background = "transparent";

        displayEl.replaceWith(textarea);

        // Text saved under an older/looser limit: trim it so it fits.
        if (countLines(textarea, lineHeight) > maxLines) trimToFit(textarea, lineHeight, maxLines);
        fitToContent(textarea, lineHeight, maxLines);
        textarea.focus();
        textarea.select();

        let lastGoodValue = textarea.value;
        let lastGoodCaret = textarea.value.length;

        textarea.addEventListener("input", () => {
            const caret = textarea.selectionStart;

            if (countLines(textarea, lineHeight) > maxLines){
                // over the limit: undo this keystroke / paste
                textarea.value = lastGoodValue;
                textarea.setSelectionRange(lastGoodCaret, lastGoodCaret);
                flashLimitHit(textarea);
            } else {
                lastGoodValue = textarea.value;
                lastGoodCaret = caret;
            }
            fitToContent(textarea, lineHeight, maxLines);
        });

        textarea.addEventListener("keydown", (e) => {
            if (e.key === "Escape"){ textarea.value = displayEl.textContent; textarea.blur(); }
            else if (e.key === "Enter" && saveOnEnter && !e.shiftKey && !e.isComposing){
                e.preventDefault();
                textarea.blur(); // blur -> finishEditing -> onSave (synchronous)
                if (onEnter) onEnter();
            }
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

// How many lines the textarea's text currently wraps to.
function countLines(textarea, lineHeight){
    textarea.style.height = "auto"; // rows=1, so never shorter than one line
    return Math.max(1, Math.round(textarea.scrollHeight / lineHeight));
}

// Sizes the textarea to its text (never taller than maxLines).
function fitToContent(textarea, lineHeight, maxLines){
    const lines = Math.min(countLines(textarea, lineHeight), maxLines);
    textarea.style.height = (lines * lineHeight) + "px";
}

// Cuts the text down to the longest start that fits in maxLines.
function trimToFit(textarea, lineHeight, maxLines){
    const full = textarea.value;
    let lo = 0, hi = full.length;
    while (lo < hi){
        const mid = Math.ceil((lo + hi) / 2);
        textarea.value = full.slice(0, mid);
        if (countLines(textarea, lineHeight) <= maxLines) lo = mid; else hi = mid - 1;
    }
    textarea.value = full.slice(0, lo).trimEnd();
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

// Restore from localStorage on startup, if anything was saved.
(async () => {
    await loadBoard(board);
    updateEmptyState();
})();