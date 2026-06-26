
function makeDraggable(imageCard, board){
    const element = imageCard.element;
    let isDragging = false;
    let originalImageState;
    let originalParent;
    let orginalNextSibling;
    let offsetX; 
    let offsetY; 
    const SCALE_FACTOR = 1.3;

    // Handle MOUSE-DOWN
    element.addEventListener("mousedown", (e) => {  
        if (e.target.tagName === "BUTTON") return;
        beginDrag(e);
    });

    // Handle MOUSE-MOVE
    document.addEventListener("mousemove", (e) => {
        if (!isDragging) return;
        dragELement(e);
    });

    // Handle MOUSE-UP
    document.addEventListener("mouseup", (e)=> {
        if (!isDragging) return;
        isDragging = false;
        const dropped = board.dropCard(element, e.clientX, e.clientY, originalParent);

        resetDragStyles();
        if (!dropped){
            restoreOriginalPosition();
        }

        imageCard.setState(originalImageState);
    });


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
        isDragging = true;

        originalImageState = element.dataset.state;
        originalParent = element.parentElement;
        orginalNextSibling = element.nextSibling;
        element.dataset.prevState = element.dataset.state;
        element.dataset.state = "dragging";
        

        const elementRect = element.getBoundingClientRect();
        const boardRect = board.board.getBoundingClientRect();
        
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

    //moved to board findnearestcol
    //  function findDropColumn(mouseX) {
    //     const columns = board.columns;
    //     const firstRect =
    //         columns[0].getBoundingClientRect();

    //     const lastRect =
    //         columns[columns.length - 1].getBoundingClientRect();

    //     // new left column
    //     if (mouseX < firstRect.left) {
    //         return board.addLeftColumn();
    //     }

    //     // existing column
    //     for (const col of columns) {
    //         const rect = col.getBoundingClientRect();

    //         if (
    //             mouseX >= rect.left &&
    //             mouseX <= rect.right
    //         ) {
    //             return col;
    //         }
    //     }

    //     // new right column
    //     if (mouseX > lastRect.right) {
    //         return board.addRightColumn();
    //     }

    //     return null;
    // }

    // function insertIntoColumn(column, card, mouseY) {
    //     if (!column) return false;

    //     const children = Array.from(column.children);

    //     for (const child of children) {
    //         if (child === card) continue;

    //         const rect = child.getBoundingClientRect();

    //         const childCenter =
    //             rect.top + rect.height / 2;

    //         if (mouseY < childCenter) {
    //             column.insertBefore(card, child);
    //             return true;
    //         }
    //     }

    //     column.appendChild(card);
    //     return true;
    // }
