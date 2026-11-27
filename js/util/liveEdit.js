import { pushUndo } from '../core/undo.js'

// Options:
//   maxLines     - hard limit on lines of text (see constraints.js)
//   clickToEdit  - clicking the element starts editing (default true). Set false
//                  when something else (a button) calls displayEl._startEditing().
//   saveOnEnter  - Enter saves instead of adding a new line (Shift+Enter still does).
//   onEnter      - runs right after an Enter-save (e.g. to create the next checklist item).
export function enableLiveEditing(displayEl, {
    maxLines = 3, emptyText = "", onSave = () => {}, clickToEdit = true,
    saveOnEnter = false, onEnter = null,
    onStart = null,          // NEW: returns whatever "target" this edit belongs to
} = {}) {

    function startEditing(){
        const ctx = onStart ? onStart() : undefined; 
        const textarea = document.createElement("textarea");
        textarea.value = (displayEl.textContent === emptyText) ? "" : displayEl.textContent;
        textarea.className = displayEl.className + " editing-input";
        textarea.rows = 1;
        textarea.addEventListener("blur", () => finishEditing(textarea, ctx));  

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

    function finishEditing(textarea, ctx){
        const oldValue = displayEl.textContent;
        const value = textarea.value.trim() || emptyText;
        displayEl.textContent = value;
        textarea.replaceWith(displayEl);
        onSave(value, ctx);                         
        if (value !== oldValue){
            pushUndo(() => {
                onSave(oldValue, ctx);                    // applies to the ORIGINAL target
                // only touch the shared element if it still shows that target
                const stillHere = !onStart || onStart() === ctx;
                if (stillHere && displayEl.isConnected) displayEl.textContent = oldValue;
            });
        }
    }

    if (clickToEdit) {
        displayEl.style.cursor = "text";
        displayEl.addEventListener("click", startEditing);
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