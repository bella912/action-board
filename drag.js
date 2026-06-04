function makeDraggable(imageCard, appData){
    const element = imageCard.element;
    let isDragging = false;
    let originalImageState;
    let originalParent;
    let orginalNextSibling;
    let offsetX; 
    let offsetY; 
    const SCALE_FACTOR = 1.3;

    element.addEventListener("mousedown", (e) => {
        e.preventDefault();

        if (e.target.tagName === "BUTTON") return;
        isDragging = true;

        originalImageState = element.dataset.state;
        originalParent = element.parentElement;
        orginalNextSibling = element.nextSibling;
        element.dataset.prevState = element.dataset.state;
        element.dataset.state = "dragging";
        

        const elementRect = element.getBoundingClientRect();
        const boardRect = board.getBoundingClientRect();
        
        offsetX = (e.clientX - elementRect.left) * SCALE_FACTOR; //user grabbbed x px from left edge of element
        offsetY = (e.clientY - elementRect.top) * SCALE_FACTOR; //user grabbbed y px from top edge of element

        //scale up element when being dragged
        element.style.width = (elementRect.width * SCALE_FACTOR) + 'px';
        element.style.height = (elementRect.height * SCALE_FACTOR) + 'px';
   
        //move element to board so absolute positioning is relative to board
        board.appendChild(element);
        element.style.position = "absolute";

        element.style.left = (e.clientX - boardRect.left - offsetX) + 'px';
        element.style.top = (e.clientY - boardRect.top - offsetY) + 'px';
        element.style.zIndex = 1000;


    })

    document.addEventListener("mouseup", (e)=> {
        if (!isDragging) return;
        isDragging = false;
        let dropped = false;

        //place image in nearest column
        let column_to_use = null;
        const centerX = e.clientX;
        for (const col of columns){
            const colRect = col.getBoundingClientRect();
            // console.log("mouse:" + centerX);
            // console.log("left: " + colRect.left);
            // console.log("right: " + colRect.right);
            // console.log("\n");
            if (centerX >= colRect.left && centerX <= colRect.right){
                column_to_use = col;
                //col.appendChild(element);
                break;
            }
        }
        if (column_to_use) {
            column_to_use.appendChild(element); 
            const centerY = e.clientY;
            const children = Array.from(column_to_use.children);
            for (const child of children){
                const childRect = child.getBoundingClientRect();
                childCenter = childRect.top + childRect.height / 2;
                if (centerY < childCenter){
                    column_to_use.insertBefore(element, child);
                    dropped = true;
                    break;
                }
            } 
            if (!dropped) {
                column_to_use.appendChild(element);
                dropped = true;
            }
        }
        

        //reset positioning dettached from mouse
        element.style.position = '';
        element.style.left = '';
        element.style.top = '';
        element.style.zIndex = '';
        element.style.width = '';
        element.style.height = '';

        if (!dropped){
            if (orginalNextSibling) {
                originalParent.insertBefore(element, orginalNextSibling);
            }else {
                originalParent.appendChild(element);
            }
        }
        // restore state
        imageCard.setState(originalImageState);

    });

    document.addEventListener("mousemove", (e) => {
        if (!isDragging) return;
        const boardRect = board.getBoundingClientRect();
        element.style.left = (e.clientX - boardRect.left - offsetX) + "px";
        element.style.top = (e.clientY - boardRect.top - offsetY) + "px";
        
    });

}    