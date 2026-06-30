const boardElement = document.getElementById("board");
const column1 = document.getElementById("column-1");
let columns = [];
const addButton = document.getElementById("add-button");
const board = new Board(boardElement, columns);

// GLOBAL DATA : access point
const appData = {
    board: board,
    columns: columns,
};

// FUNCTIONALITY : try to add image to board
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
        board.dropCard(card.element, mouseX, mouseY);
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

// FUNCTIONALITY : try to load image from url
function loadImage(url){
    return new Promise((resolve, reject) => {
        const img = new Image();

        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("failed to load image"));

        img.src = url;
    });
};

// DOCUMENT LISTENERS
// FUNCTIONALITY : paste to upload images onto board
document.addEventListener("paste", (e) => {
    if (document.activeElement?.isContentEditable) return; //allows paste in title
    const items = e.clipboardData.items;
    for (const item of items){
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        const reader = new FileReader();
        reader.onload = (event) => tryAddImage(event.target.result);
        reader.readAsDataURL(file);
        return; //found an image
      }  
    }

    const text = e.clipboardData.getData("text/plain")?.trim();
    if (text && isImageUrl(text)) {
        e.preventDefault(); // stop it being pasted as raw text somewhere
        tryAddImage(text);
    }
});

// FUNCTIONALITY : check if pasted text looks like an image URL
function isImageUrl(text) {
    try {
        const url = new URL(text);
        return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname);
    } catch {
        return false;
    }
}


// +FUNCTIONALITY : drop to upload images onto board --Claude.ai 
boardElement.addEventListener("dragover", (e) => {
    e.preventDefault();
    boardElement.classList.add("drag-over");
})
boardElement.addEventListener("dragleave", (e) => {
    // only remove if leaving the board entirely (not just crossing child elements)
    if (!boardElement.contains(e.relatedTarget)) {
        boardElement.classList.remove("drag-over");
    }
});

boardElement.addEventListener("drop", (e) => {
    e.preventDefault();
    boardElement.classList.remove("drag-over");
    const mouseX = e.clientX;
    const mouseY = e.clientY;

    //DESKTOP IMGS
    const files = e.dataTransfer.files
    if (files.length > 0){
        for (const file of files){
            if (!file.type.startsWith("image/")) continue;
            const imageUrl = URL.createObjectURL(file);
            
            tryDropImage(imageUrl, mouseX, mouseY);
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

    // FALLBACK — uri-list (usually a page URL for Pinterest, less reliable)
    const imageUrl = e.dataTransfer.getData("text/uri-list");
    tryAddImage(upgradePinterestUrl(imageUrl), mouseX, mouseY);
});

// FUNCTIONALITY : upgrade Pinterest thumbnail URLs to original resolution
function upgradePinterestUrl(url) {
    try {
        const u = new URL(url);
        if (u.hostname.includes("pinimg.com")) {
            return url.replace(/\/(\d+x\d*|\d+x)\//, "/originals/");
        }
    } catch {}
    return url;
}

// FUNCTIONALITY : add image to board using plus button and link
addButton.addEventListener("click", ()=> {
    console.log("add button pressed")
    let url = prompt("Enter image URL: ", 
        "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s"); //TODO: handle invalid image URLs
    if (!url) return;
    tryAddImage(url);
});

// Claude.ai input text length + paste guards
// FUNCTIONALITY : enables click & edit ability on text
function enableLiveEditing(text, maxLength = 200, multiline = false){ //seperated img logic
    const revert = text.textContent;
    text.contentEditable = "true";
    text.spellcheck = false;
    text.dataset.original = revert; // ensure Escape has something to revert to

    text.addEventListener("mousedown", (e) => e.stopPropagation());

    text.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !multiline){
            e.preventDefault();
            text.blur();
        }
        if (e.key === "Escape"){
            text.textContent = text.dataset.original;
            text.blur();
        }
    });

    // Block typing past maxLength (allows backspace, arrows, etc.)
    text.addEventListener("beforeinput", (e) => {
        const isInserting = e.inputType && e.inputType.startsWith("insert");
        if (isInserting && text.textContent.length >= maxLength) {
            e.preventDefault();
        }
    });

    // Sanitize & truncate pasted content
    text.addEventListener("paste", (e) => {
        e.preventDefault();
        let clipboardText = (e.clipboardData || window.clipboardData).getData("text/plain");

        if (!multiline) {
            clipboardText = clipboardText.replace(/[\r\n]+/g, " "); // strip newlines, single-line field
        }

        const selection = window.getSelection();
        if (!selection.rangeCount) return;

        const remaining = maxLength - text.textContent.length;
        if (remaining <= 0) return;

        const toInsert = clipboardText.slice(0, remaining);

        selection.deleteFromDocument();
        selection.getRangeAt(0).insertNode(document.createTextNode(toInsert));
        selection.collapseToEnd();
    });

    // Hard backstop in case something slips through (e.g. drag-and-drop text)
    text.addEventListener("input", () => {
        if (text.textContent.length > maxLength) {
            text.textContent = text.textContent.slice(0, maxLength);
            // move cursor to end
            const range = document.createRange();
            range.selectNodeContents(text);
            range.collapse(false);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        }
    });

    text.addEventListener("focus", () => {
        if (text.textContent == NO_TITLE || text.textContent == NO_DESCRIPTION){
            text.textContent = "";
        } 
        text.style.opacity = '100%';
        text.classList.add("editing");
    });

    text.addEventListener("blur", () => {
        if (text.textContent.trim() == ""){
            text.textContent = revert;
            text.style.opacity = '50%';
        }
        text.classList.remove("editing");
    });
};

// FUNCTIONALITY : loading overlay helpers
function showLoadingOverlay() {
    document.getElementById("loading-overlay").classList.add("active");
}

function hideLoadingOverlay() {
    document.getElementById("loading-overlay").classList.remove("active");
}