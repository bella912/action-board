// LAYOUT ANIMATION (FLIP)
// Wrap any code that adds/removes/moves cards or columns in withLayoutAnimation().
// Cards that already existed slide to their new spot; brand-new cards fade/scale in.

const LAYOUT_MS = 350;
const LAYOUT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
let layoutDepth = 0;

const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function withLayoutAnimation(mutate, { exclude = null, morph = null } = {}) {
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
function animateRemoval(el) {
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