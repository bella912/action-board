
function makeDraggable(imageCard, board){
    const element = imageCard.element;
    const SCALE_FACTOR = 1.3; // for dragging state
    const HOLD_DELAY = 200; // ms hold before it counts as drag
    const MOVE_THRESHOLD = 5; // px movement before it counts as drag

    // let isDragging = false;
    let state = "idle"; // idle | pending | dragging
    let holdTimer = null;
    let startX, startY; 
    let downEvent = null;

    let originalImageState;
    let originalParent;
    let orginalNextSibling;
    let offsetX, offsetY; 
    

    // Handle MOUSE-DOWN
    element.addEventListener("mousedown", (e) => {  
        if (e.target.tagName === "BUTTON") return; //ignore button pressdowns
        if (state !== "idle") return; //ignore re-entrant mousedown
        
        state = "pending"; //update state
        startX = e.clientX; 
        startY = e.clientY 
        downEvent = e;

        // begin drag after holding for HOLD_DELAY
        holdTimer = setTimeout(() => {
            holdTimer = null;
            if (state === "pending") beginDrag(downEvent);
        }, HOLD_DELAY) ;
    });

    // Handle MOUSE-MOVE
    document.addEventListener("mousemove", (e) => {
        // begin drag if mouse moves beyond threshold while holding
        if (state === "dragging"){
            dragELement(e);
            return;
        }
        if (state == "pending"){
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (Math.hypot(dx, dy) > MOVE_THRESHOLD) {
                clearHoldTimer();
                beginDrag(downEvent);
            }
        };
    });

    // Handle MOUSE-UP
    document.addEventListener("mouseup", (e)=> {
        // drag + drop 
        if (state === "dragging"){
            endDrag(e);
            return;
        }
        // image click
        if (state === "pending"){
            clearHoldTimer();
            state = "idle";
            openPopup(imageCard);
        }
    });


    // Safety net: if the mouse leaves the window while pending (e.g. dragged
    // off-screen fast, or released outside the document), don't get stuck.
    window.addEventListener("blur", () => {
        if (state === "pending") {
            clearHoldTimer();
            state = "idle";
        }
    });

    function clearHoldTimer() {
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
    }


    function endDrag(e){
        state = "idle";
        const dropped = board.dropCard(element, e.clientX, e.clientY, originalParent);
        resetDragStyles();
        if (!dropped) restoreOriginalPosition();
        imageCard.setState(originalImageState);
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
        if (orginalNextSibling) {
            originalParent.insertBefore(
                element,
                orginalNextSibling
            );
        } else {
            originalParent.appendChild(element);
        }
    }

    function dragELement(e){
        const boardRect = board.board.getBoundingClientRect();
        element.style.left = (e.clientX - boardRect.left - offsetX) + "px";
        element.style.top = (e.clientY - boardRect.top - offsetY) + "px";
    }

    function beginDrag(e){
        e.preventDefault();
        state = "dragging";

        originalImageState = element.dataset.state;
        originalParent = element.parentElement;
        orginalNextSibling = element.nextSibling;
        element.dataset.prevState = element.dataset.state;
       
        const elementRect = element.getBoundingClientRect();
        const boardRect = board.board.getBoundingClientRect();
        element.dataset.state = "dragging";
        
        offsetX = (e.clientX - elementRect.left) * SCALE_FACTOR; //user grabbbed x px from left edge of element
        offsetY = (e.clientY - elementRect.top) * SCALE_FACTOR; //user grabbbed y px from top edge of element

        //scale up element when being dragged
        element.style.width = (elementRect.width * SCALE_FACTOR) + 'px';
        element.style.height = (elementRect.height * SCALE_FACTOR) + 'px';
   
        //move element to board so absolute positioning is relative to board
        board.board.appendChild(element);
        element.style.position = "absolute";

        element.style.left = (e.clientX - boardRect.left - offsetX) + 'px';
        element.style.top = (e.clientY - boardRect.top - offsetY) + 'px';
        element.style.zIndex = 1000;
    }
}
