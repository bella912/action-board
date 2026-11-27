// ZOOM + PAN
// Transform on #board: translate(x, y) scale(z), origin top-left.
// - Mouse wheel / trackpad pinch zooms toward the pointer.
// - Two-finger trackpad scroll or right-mouse drag pans.
// - Press "0" to reset.
// Exposes: initZoomPan(), viewZoom(), keepBoardCentered().

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 3;
const WHEEL_SENSITIVITY = 0.0015;  // mouse wheel
const PINCH_SENSITIVITY = 0.01;    // trackpad pinch (arrives as ctrl+wheel)
const PAN_MARGIN = 300;            // extra px of empty space you can pan past each edge
const TITLE_BOOST_MAX = 2;         // card is only 186px wide, so don't let text grow forever

const panViewport = document.getElementById("board-viewport");
const panBoard = document.getElementById("board");
const view = { z: 1, x: 0, y: 0 };

let gestureStartZoom = 1, gestureLastX = 0, gestureLastY = 0;
let rightPanning = false;

export function viewZoom() { return view.z; }

// ---------------------------------------------------------------------
// VIEW MATH
// ---------------------------------------------------------------------
function clampAxis(t, boardSize, viewSize) {
    const scaled = boardSize * view.z;
    const min = viewSize - scaled - PAN_MARGIN;
    const max = PAN_MARGIN;

    // If the board is smaller than the viewport, still allow it to be
    // centered but let the user roam by PAN_MARGIN either way.
    if (scaled <= viewSize) {
        const centered = (viewSize - scaled) / 2;
        return Math.min(centered + PAN_MARGIN, Math.max(centered - PAN_MARGIN, t));
    }
    return Math.min(max, Math.max(min, t));
}

function applyView() {
    view.x = clampAxis(view.x, panBoard.offsetWidth, panViewport.clientWidth);
    view.y = clampAxis(view.y, panBoard.offsetHeight, panViewport.clientHeight);
    panBoard.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;

    // zoomed out -> bigger title text (never smaller than normal when zoomed in)
    const boost = Math.min(TITLE_BOOST_MAX, Math.max(1, 1 / view.z));
    panBoard.style.setProperty("--title-boost", boost.toFixed(3));
}

function zoomAt(newZ, clientX, clientY) {
    newZ = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, newZ));
    if (newZ === view.z) return;
    const r = panViewport.getBoundingClientRect();
    const px = clientX - r.left;
    const py = clientY - r.top;
    const k = newZ / view.z;
    view.x = px - (px - view.x) * k;   // keeps the point under the pointer fixed
    view.y = py - (py - view.y) * k;
    view.z = newZ;
    applyView();
}

// Called by withLayoutAnimation: when the board grows/shrinks, keep the
// board's center fixed on screen.
export function keepBoardCentered(heightBefore) {
    const delta = panBoard.offsetHeight - heightBefore;
    if (delta) view.y -= (delta / 2) * view.z;
    applyView();
}

// Mouse wheels send big, whole-number, vertical-only steps; trackpads send small
// or fractional steps, often with a horizontal part.
function isMouseWheel(e) {
    if (e.deltaMode === 1) return true;
    if (e.deltaX !== 0) return false;
    if (e.wheelDeltaY !== undefined) return e.wheelDeltaY % 120 === 0;
    return Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50;
}

// ---------------------------------------------------------------------
// EVENT HANDLERS (attached in initZoomPan)
// ---------------------------------------------------------------------

// wheel: pinch zoom, mouse-wheel zoom, two-finger pan
function onWheel(e) {
    e.preventDefault(); // also stops browser page-zoom on ctrl+wheel

    if (e.ctrlKey) {
        // trackpad pinch (Chrome/Firefox/Edge send it as ctrl+wheel)
        zoomAt(view.z * Math.exp(-e.deltaY * PINCH_SENSITIVITY), e.clientX, e.clientY);
    } else if (isMouseWheel(e)) {
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomAt(view.z * Math.exp(-dy * WHEEL_SENSITIVITY), e.clientX, e.clientY);
    } else {
        // two-finger trackpad scroll: content follows your fingers
        view.x -= e.deltaX;
        view.y -= e.deltaY;
        applyView();
    }
}

// Safari trackpad pinch: zoom AND pan together
function onGestureStart(e) {
    e.preventDefault();
    gestureStartZoom = view.z;
    gestureLastX = e.clientX;
    gestureLastY = e.clientY;
}

function onGestureChange(e) {
    e.preventDefault();
    zoomAt(gestureStartZoom * e.scale, e.clientX, e.clientY);
    view.x += e.clientX - gestureLastX;
    view.y += e.clientY - gestureLastY;
    gestureLastX = e.clientX;
    gestureLastY = e.clientY;
    applyView();
}

// right mouse button drag = pan
function onPanStart(e) {
    if (e.button !== 2) return;
    e.preventDefault();
    rightPanning = true;
    panViewport.classList.add("panning");
}

function onPanMove(e) {
    if (!rightPanning) return;
    view.x += e.movementX;
    view.y += e.movementY;
    applyView();
}

function onPanEnd(e) {
    if (e.button !== 2 || !rightPanning) return;
    rightPanning = false;
    panViewport.classList.remove("panning");
}

function cancelPan() {
    rightPanning = false;
    panViewport.classList.remove("panning");
}

// "0" resets the view (not while typing)
function onResetKey(e) {
    if (e.key !== "0" || e.ctrlKey || e.metaKey) return;
    if (e.target.closest?.("textarea, input")) return;
    view.z = 1; view.x = 0; view.y = 0;
    applyView();
}

// ---------------------------------------------------------------------
// INIT: the only place listeners and observers are attached
// ---------------------------------------------------------------------
export function initZoomPan() {
    panViewport.addEventListener("wheel", onWheel, { passive: false });
    panViewport.addEventListener("gesturestart", onGestureStart);
    panViewport.addEventListener("gesturechange", onGestureChange);
    panViewport.addEventListener("mousedown", onPanStart);
    // no context menu on the board area, so right-drag doesn't pop it up on release
    panViewport.addEventListener("contextmenu", (e) => e.preventDefault());

    document.addEventListener("mousemove", onPanMove);
    document.addEventListener("mouseup", onPanEnd);
    document.addEventListener("keydown", onResetKey);
    window.addEventListener("blur", cancelPan);

    new ResizeObserver(applyView).observe(panBoard);
    new ResizeObserver(applyView).observe(panViewport);
}