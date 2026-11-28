import { IMAGE_ERRORS } from './config.js';
import { loadImageFromUrl, isImageUrl, describeImageError } from '../util/imageLoader.js';
import { showError } from '../ui/notifications.js';

// IMAGE IMPORTER  (js/core/imageImporter.js)
// Owns: every way an image can enter the app (add button, paste, file drop,
//       browser-image drop), the loading overlay, and import error reporting.
// Needs: imageLoader (URL -> <img>) and notifications. The drop preview is
//        passed in by main.js as callbacks, so this file never imports it.
// Exposes: initImageImporter({ onImageLoaded, onDragOver, onDragEnd }).
// Does NOT know about the board or cards. When an image is ready it calls
//   onImageLoaded(img, atPos)
// where `atPos` is { x, y } for a drop, or null for "no position" (paste/button).
// While a drag is over the board it calls onDragOver(x, y), and onDragEnd()
// when the drag leaves or the import finishes.
// main.js decides what each of these does.

// Filled in by initImageImporter. The defaults do nothing, so a missing
// callback can never crash an import.
let onImageLoaded = () => {};
let onDragOver = () => {};
let onDragEnd = () => {};

let pending = 0; // imports in flight, so the overlay stays up until all finish
const dropZone = document.getElementById("board-viewport");
const addButton = document.getElementById("add-button");

export function initImageImporter(handlers) {
    onImageLoaded = handlers.onImageLoaded;
    onDragOver = handlers.onDragOver;
    onDragEnd = handlers.onDragEnd;

    document.addEventListener("paste", onPaste);

    // Page-wide: stop the browser navigating to a dropped file if you miss the board
    document.addEventListener("dragover", (e) => e.preventDefault());
    document.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("drag-over");
    });

    // Board area: the whole viewport is the drop target
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("drag-over");
        onDragOver(e.clientX, e.clientY);
    });
    dropZone.addEventListener("dragleave", (e) => {
        if (!dropZone.contains(e.relatedTarget)) {
            dropZone.classList.remove("drag-over");
            onDragEnd();
        }
    });
    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("drag-over");
        onDrop(e);
    });

    addButton?.addEventListener("click", () => {
        const url = prompt("Enter image URL: ",
            "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s");
        if (url) importImage(url);
    });
}

// ---------------------------------------------------------------------
// THE ONE PIPELINE: url -> load -> hand off. `atPos` is the only difference
// between "add" and "drop".
// ---------------------------------------------------------------------
async function importImage(url, atPos = null) {
    showLoadingOverlay();
    try {
        const img = await loadImageFromUrl(url);
        onImageLoaded(img, atPos);
    } catch (err) {
        reportImageError(err, url);
    } finally {
        onDragEnd(); // no-op on success; closes the gap if loading failed
        hideLoadingOverlay();
    }
}

// ---------------------------------------------------------------------
// INPUT SOURCES (each one just finds a URL and calls importImage)
// ---------------------------------------------------------------------
function onPaste(e) {
    if (document.activeElement?.isContentEditable) return;

    for (const item of e.clipboardData.items) {
        if (item.type.startsWith("image/")) {
            importFile(item.getAsFile());
            return;
        }
    }

    const text = e.clipboardData.getData("text/plain")?.trim();
    if (text && isImageUrl(text)) {
        e.preventDefault();
        importImage(text);
    }
}

function onDrop(e) {
    const atPos = { x: e.clientX, y: e.clientY };

    // DESKTOP IMAGES
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        for (const file of files) {
            if (!file.type.startsWith("image/")) {
                showError("“" + file.name + "” isn’t an image",
                    "Only image files (PNG, JPG, WebP, GIF…) can be added to the board.");
                continue;
            }
            importFile(file, atPos);
        }
        return;
    }

    // BROWSER IMAGES: try the HTML first to get the real <img> src
    const html = e.dataTransfer.getData("text/html");
    if (html) {
        const img = new DOMParser().parseFromString(html, "text/html").querySelector("img");
        if (img?.src && img.src.startsWith("http")) {
            importImage(img.src, atPos);
            return;
        }
    }
    const uri = e.dataTransfer.getData("text/uri-list");
    if (uri) importImage(uri, atPos);
    else showFailure(IMAGE_ERRORS.notDroppable);
}

// Read as base64 (not createObjectURL) so the src is durable and can be saved.
async function importFile(file, atPos = null) {
    try {
        const dataUrl = await readAsDataURL(file);
        await importImage(dataUrl, atPos);
    } catch {
        showFailure(IMAGE_ERRORS.unreadable);
    }
}

function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

// ---------------------------------------------------------------------
// FEEDBACK
// ---------------------------------------------------------------------
function showFailure({ title, detail }) {
    showError(title, detail);
}

function reportImageError(err, url) {
    console.error("Image load error:", err, url);
    showFailure(describeImageError(err, url));
}

function showLoadingOverlay() {
    pending++;
    document.getElementById("loading-overlay").classList.add("active");
}

function hideLoadingOverlay() {
    pending = Math.max(0, pending - 1);
    if (pending === 0) document.getElementById("loading-overlay").classList.remove("active");
}