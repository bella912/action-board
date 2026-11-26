import { keepBoardCentered, viewZoom } from './zoomPan.js'

// LAYOUT ANIMATION (FLIP)
// Wrap any code that adds/removes/moves cards or columns in withLayoutAnimation().
// Cards that already existed slide to their new spot; brand-new cards fade/scale in.

const LAYOUT_MS = 350;
const LAYOUT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
let layoutDepth = 0;

export const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function withLayoutAnimation(mutate, { exclude = null, morph = null } = {}) {
    // Nested call (e.g. dropCard inside endDrag): outermost wrapper does the work.
    if (layoutDepth > 0) return mutate();

    // Keep the viewport centered on the board's center as it grows/shrinks.
    const boardEl = document.getElementById("board");
    const heightBefore = boardEl.offsetHeight;
    const recenter = () => keepBoardCentered(heightBefore);

    if (prefersReducedMotion()) {
        const result = mutate();
        recenter();
        return result;
    }

    const getCards = () => [...document.querySelectorAll("#board .img-wrapper")];

    // FIRST
    const first = new Map();
    for (const el of getCards()) first.set(el, el.getBoundingClientRect());

    layoutDepth++;
    let result;
    try { result = mutate(); } finally { layoutDepth--; }

    recenter(); // before the "last" measurements

    // Cancel our in-flight animations so "last" is the true layout position.
    for (const el of getCards()) {
        el.getAnimations().filter(a => a.id === "layout").forEach(a => a.cancel());
    }

    // LAST + INVERT + PLAY
    for (const el of getCards()) {
        if (el === exclude) continue;
        const before = first.get(el);

        if (!before) {
            el.animate(
                [{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "none" }],
                { duration: LAYOUT_MS, easing: LAYOUT_EASE, id: "layout" }
            );
            continue;
        }

        const last = el.getBoundingClientRect();
        const z = viewZoom();
        const dx = (before.left - last.left) / z;
        const dy = (before.top - last.top) / z;
        const sx = el === morph ? before.width / last.width : 1;
        const sy = el === morph ? before.height / last.height : 1;

        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && sx === 1 && sy === 1) continue;

        el.animate(
            [
                { transformOrigin: "top left", transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
                { transformOrigin: "top left", transform: "none" }
            ],
            { duration: LAYOUT_MS, easing: LAYOUT_EASE, id: "layout" }
        );
    }
    return result;
}
// Removed cards vanish from the DOM instantly, so fade out a visual copy instead.
export function animateRemoval(el) {
    if (prefersReducedMotion()) return;
    const z = viewZoom();
    const rect = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    Object.assign(ghost.style, {
        position: "fixed",
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width / z + "px",
        height: rect.height / z + "px",
        transformOrigin: "top left",
        margin: 0,
        pointerEvents: "none",
        zIndex: 3,
    });
    document.body.appendChild(ghost);
    ghost.animate(
        [{ opacity: 1, transform: `scale(${z})` }, { opacity: 0, transform: `scale(${z * 0.85})` }],
        { duration: 200, easing: "ease-out" }
    ).onfinish = () => ghost.remove();
}

// =====================================================================
// DROP PREVIEW
// While a card (or a browser image) is dragged over the board, slide the
// cards in the target column apart to show where it will land.
// Uses the `translate` CSS property so it composes with hover scale and
// the FLIP animations above.
// =====================================================================

const EDGE_SLACK = 40;       // layout px past the outer columns that still counts as "new column"
let previewKey = null;
let shifted = new Set();

// Which column is the pointer over, and what index would the card take?
function getDropSlot(clientX, clientY) {
    const cols = [...document.querySelectorAll("#board .column")];
    if (!cols.length) return null;
    const z = viewZoom();
    const rects = cols.map(c => c.getBoundingClientRect());

    // past the outer edges = new column zone: no preview
    if (clientX < rects[0].left - EDGE_SLACK * z ||
        clientX > rects[rects.length - 1].right + EDGE_SLACK * z) return null;

    // nearest column horizontally
    let ci = 0, best = Infinity;
    rects.forEach((r, i) => {
        const d = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
        if (d < best) { best = d; ci = i; }
    });

    const col = cols[ci];
    const cards = [...col.children].filter(el => el.classList.contains("img-wrapper"));
    // offsetTop/offsetHeight ignore translate and hover scale, so shifting
    // cards never changes the answer (no flicker between two slots)
    let index = cards.length;
    for (let k = 0; k < cards.length; k++) {
        const mid = rects[ci].top + (cards[k].offsetTop + cards[k].offsetHeight / 2) * z;
        if (clientY < mid) { index = k; break; }
    }
    return { col, ci, cards, index };
}

// cardHeight: layout height of the dragged card. Browser drags don't expose
// the image size, so when it's omitted we assume a square card.
export function updateDropPreview(clientX, clientY, cardHeight = null) {
    const slot = getDropSlot(clientX, clientY);
    if (!slot) { clearDropPreview(); return; }

    const key = slot.ci + ":" + slot.index;
    if (key === previewKey) return;
    previewKey = key;

    const gap = parseFloat(getComputedStyle(slot.col).rowGap) || 0;
    const h = (cardHeight ?? slot.col.offsetWidth) + gap;

    // columns are vertically centered, so adding a card pushes the cards
    // above it up by h/2 and the cards below it down by h/2
    const wanted = new Map();
    slot.cards.forEach((el, k) => wanted.set(el, k < slot.index ? -h / 2 : h / 2));

    for (const el of shifted) if (!wanted.has(el)) el.style.translate = "";
    for (const [el, dy] of wanted) el.style.translate = `0 ${dy}px`;
    shifted = new Set(wanted.keys());
}

// instant: true removes the shift with no transition. Use it right before the
// real layout change so FLIP measures the true final positions.
export function clearDropPreview({ instant = false } = {}) {
    previewKey = null;
    if (!shifted.size) return;
    const els = [...shifted];
    shifted = new Set();
    if (instant) els.forEach(el => { el.style.transition = "none"; });
    els.forEach(el => { el.style.translate = ""; });
    if (instant) {
        void document.body.offsetWidth; // flush so the "none" applies
        els.forEach(el => { el.style.transition = ""; });
    }
}