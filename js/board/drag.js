import { openModal } from '../ui/cardModal.js';
import { withLayoutAnimation, clearDropPreview, updateDropPreview  } from './layoutAnimations.js'
import { viewZoom } from './zoomPan.js'

export function makeDraggable(imageCard, board){
    const element = imageCard.element;
    const SCALE_FACTOR = 1.3; // for dragging state
    const HOLD_DELAY = 250; // ms hold before it counts as drag
    const MOVE_THRESHOLD = 15; // px movement before it counts as drag

    let isDragging = false;
    let holdTimer = null;
    let startX, startY; 
    let downEvent = null;

    let originalImageState;
    let originalColumn; 
    let originalParent; //DOM fallback
    let originalNextSibling;
    let offsetX, offsetY; 

    let dragHeight;
    

    // Handle MOUSE-DOWN
    element.addEventListener("mousedown", (e) => {  
        if (e.button !== 0) return; // left button only; right button pans the board
        if (e.target.tagName === "BUTTON") return;
        if (e.target.closest("button, textarea")) return; // ignore buttons + the title input
        if (isDragging || downEvent) return; // ignore re-entrant mousedown
        
        startX = e.clientX; 
        startY = e.clientY 
        downEvent = e;

        // begin drag after holding for HOLD_DELAY
        holdTimer = setTimeout(() => {
            holdTimer = null;
            if (downEvent) beginDrag(downEvent);
        }, HOLD_DELAY) ;
    });

    // Handle MOUSE-MOVE
    document.addEventListener("mousemove", (e) => {
        // begin drag if mouse moves beyond threshold while holding
        if (isDragging){
            dragElement(e);
            return;
        }
        if (downEvent){
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (Math.hypot(dx, dy) > MOVE_THRESHOLD) {
                clearHoldTimer();
                beginDrag(downEvent);
            }
        }
    });

    // Handle MOUSE-UP
    document.addEventListener("mouseup", (e)=> {
        // drag + drop 
        if (isDragging){
            endDrag(e);
            return;
        }
        // image click
        if (downEvent){
            clearHoldTimer();
            downEvent = null;
            openModal(imageCard);
        }
    });


    // Safety net: if the mouse leaves the window while pending (e.g. dragged
    // off-screen fast, or released outside the document), don't get stuck.
    window.addEventListener("blur", () => {
        if (downEvent && !isDragging) {
            clearHoldTimer();
            downEvent = null;
        }
    });

    function clearHoldTimer() {
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
    }


    function endDrag(e){
        isDragging = false;
        withLayoutAnimation(() => {
            clearDropPreview({instant: true});
            const dropped = board.dropCard(imageCard, e.clientX, e.clientY, originalColumn);
            resetDragStyles();
            if (!dropped) restoreOriginalPosition();
            imageCard.setState(originalImageState);
        }, { morph: element });
    }

    function resetDragStyles() {
        element.style.position = "";
        element.style.left = "";
        element.style.top = "";
        element.style.zIndex = "";
        element.style.width = "";
        element.style.height = "";
    }

    function restoreOriginalPosition() {
        if (originalNextSibling) {
            originalParent.insertBefore(
                element,
                originalNextSibling
            );
        } else {
            originalParent.appendChild(element);
        }
    }

    function dragElement(e){  
        const boardRect = board.board.getBoundingClientRect();
        const z = viewZoom();
        element.style.left = ((e.clientX - boardRect.left) / z - offsetX) + "px";
        element.style.top  = ((e.clientY - boardRect.top)  / z - offsetY) + "px";
        updateDropPreview(e.clientX, e.clientY, dragHeight)
    }

    function beginDrag(e){
        e.preventDefault();
        isDragging = true;
        downEvent = null;
        withLayoutAnimation(() => {
            dragHeight = element.offsetHeight;
            originalImageState = element.dataset.state;
            originalColumn = board.getColumnOf(imageCard);
            originalParent = element.parentElement;
            originalNextSibling = element.nextSibling;
            const elementRect = element.getBoundingClientRect();
            const boardRect = board.board.getBoundingClientRect();
            element.dataset.state = "dragging";

            const z = viewZoom();
            offsetX = (e.clientX - elementRect.left) * SCALE_FACTOR / z;
            offsetY = (e.clientY - elementRect.top) * SCALE_FACTOR / z;

            element.style.width = (elementRect.width * SCALE_FACTOR / z) + 'px';
            element.style.height = (elementRect.height * SCALE_FACTOR / z) + 'px';

            board.board.appendChild(element);
            element.style.position = "absolute";

            element.style.left = ((e.clientX - boardRect.left) / z - offsetX) + 'px';
            element.style.top  = ((e.clientY - boardRect.top)  / z - offsetY) + 'px';
            element.style.zIndex = 1000;
        }, { exclude: element });
        updateDropPreview(e.clientX, e.clientY, dragHeight)
    }
}