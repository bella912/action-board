const board = document.getElementById("board");
const addButton = document.getElementById("add-button");
const column1 = document.getElementById("column-1");
const column2 = document.getElementById("column-2");
const column3 = document.getElementById("column-3");
const column4 = document.getElementById("column-4");
const columns = [column1, column2, column3, column4];


addButton.addEventListener("mousedown", ()=> {
    let URL = prompt("Enter image URL: "); //TODO: handle invalid image URLs
    let wrapper = document.createElement("div")
    wrapper.classList.add("img-wrapper");
    let image = document.createElement("img")
    image.classList.add("board-image");
    image.src = URL;
    image.onload = () => formatImage(image);
    wrapper.appendChild(image);
    placeImage(wrapper)
    makeDraggable(wrapper)
})

function placeImage(imgWrapper){
    //selects column with fewest images
    let targetColumn = column1;
    for (const col of columns){
        if (col.childElementCount < targetColumn.childElementCount){ 
            targetColumn = col;
        }
    }
    targetColumn.appendChild(imgWrapper);
}

function formatImage(image){
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    const ratio = w/h;

    if (ratio >= 1.2){
        image.style.height = '140px'; //horizontal

    } else if (ratio <= 1.2){
        image.style.height = '220px'; //vertical

    } else {
        image.style.height = '180px' //sqaure

    }
}


function makeDraggable(element){
    let isDragging = false;
    let originalParent = element.parentElement;
    let orginalNextSibling = element.nextSibling;
    let offsetX; 
    let offsetY; 
    const scaleFactor = 1.3;
    let overlay = element.querySelector(".overlay");

    element.addEventListener("mousedown", (e) => {
        e.preventDefault();

        if (overlay){
            overlay.style.opacity = "0";
            overlay.style.pointerEvents = "none"
        }

        const elementRect = element.getBoundingClientRect();
        const boardRect = board.getBoundingClientRect();
        
        offsetX = e.clientX - elementRect.left; //user grabbbed x px from left edge of element
        offsetY = e.clientY - elementRect.top; //user grabbbed y px from top edge of element

        //store original dimensions 
        const originalWidth = elementRect.width;
        const orginalHeight = elementRect.height;

        //scale up element when being dragged
        element.style.width = (originalWidth * scaleFactor) + 'px';
        element.style.height = (orginalHeight * scaleFactor) + 'px';
        offsetX *= scaleFactor;
        offsetY *= scaleFactor;

        //move element to board so absolute positioning is relative to board
        board.appendChild(element);
        element.style.position = "absolute";
        element.style.left = (e.clientX - boardRect.left - offsetX) + 'px';
        element.style.top = (e.clientY - boardRect.top - offsetY) + 'px';
        element.style.zIndex = 1000;

        isDragging = true;
        element.style.cursor = 'grabbing';

    })

    document.addEventListener("mouseup", (e)=> {
        isDragging = false;
        element.style.cursor = 'grab';

        //place image in nearest column
        const centerX = e.clientX;
        const centerY = e.clientY;
        let dropped = false;
        for (const col of columns){
            const colRect = col.getBoundingClientRect();
            if (centerX >= colRect.left && centerX <= colRect.right && centerY >= colRect.top && centerY <= colRect.bottom){
                col.appendChild(element);
                dropped = true;
                break;
            }
        }
        if (!dropped){
            if (orginalNextSibling) originalParent.insertBefore(element, orginalNextSibling);
            else originalParent.appendChild(element);
        }

        if (overlay) {
         overlay.style.pointerEvents = "auto";
        }

        element.style.position = '';
        element.style.left = '';
        element.style.top = '';
        element.style.zIndex = '';
        element.style.width = '';
        element.style.height = '';

    })

    document.addEventListener("mousemove", (e) => {
        if (!isDragging) return;
        const boardRect = board.getBoundingClientRect();
        element.style.left = (e.clientX - boardRect.left - offsetX) + "px";
        element.style.top = (e.clientY - boardRect.top - offsetY) + "px";
        
    });

}

