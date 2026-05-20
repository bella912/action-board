const board = document.getElementById("board");
const addButton = document.getElementById("add-button");
const column1 = document.getElementById("column-1");
const column2 = document.getElementById("column-2");
const column3 = document.getElementById("column-3");
const column4 = document.getElementById("column-4");
const columns = [column1, column2, column3, column4];
const titlingBackdrop = document.getElementById("titling-backdrop");
const titlingImg = document.getElementById("titling-img");
const titlingPreviewText = document.getElementById("titling-preview-text");
const titlingInput = document.getElementById("titling-input");

//+FUNCTIONALITY : easy click out of popup exit
titlingBackdrop.addEventListener("click", (e)=> {
    if (e.target === titlingBackdrop) {
        closeTitlerPopup();
    }
})


//+FUNCTIONALITY : adding title metadata to image
titlingInput.addEventListener("input", () => {
    titlingPreviewText.textContent = titlingInput.value;
})
titlingInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter"){
        closeTitlerPopup(true);
    }
    if (e.key === "Escape"){
        closeTitlerPopup(false);
    }
})
let currentWrapper = null;

//+FUNCTIONALITY : adding new image to board
addButton.addEventListener("mousedown", ()=> {
    console.log("add button pressed")
    let url = prompt("Enter image URL: ", 
        "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s"); //TODO: handle invalid image URLs
    if (!url) return;
    
    const imgWrapper = document.createElement("div")
    imgWrapper.classList.add("img-wrapper");
    imgWrapper.dataset.state = "fresh";

    const image = document.createElement("img")
    image.classList.add("board-image");
    image.src = url;

    image.onload = () => formatImage(image);

    imgWrapper.appendChild(image);
    attachOverlay(imgWrapper);
    placeImage(imgWrapper);
    makeDraggable(imgWrapper);

})

//+FUNCTIONALITY : attach default overlay to image
function attachOverlay(imgWrapper){
    const overlay = document.createElement("div");
    overlay.classList.add("overlay");
    imgWrapper.appendChild(overlay);
    updateOverlay(imgWrapper);
    console.log("overlay successfully attached")
}

//+FUNCTIONALITY : update overlay display based on state
function updateOverlay(imgWrapper){
    const overlay = imgWrapper.querySelector(".overlay");
    overlay.innerHTML = "";

    const state = imgWrapper.dataset.state;
    if (state === "fresh"){
        const button = document.createElement("button");
        button.textContent = "ADD TITLE";
        button.addEventListener("mousedown", (e) => {
            e.stopPropagation(); //?
            openTitlerPopup(imgWrapper);
        })
        button.style.cursor = "pointer";
        overlay.appendChild(button);
        console.log("detected fresh state")
    }

    else if (state === "titled"){
        const title = document.createElement("p");
        title.textContent = imgWrapper.dataset.title;
        title.style.color = "white";

        const deleteButton = document.createElement("button");
        deleteButton.innerHTML= 
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x-icon lucide-x"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
        deleteButton.addEventListener("mousedown", (e) => {
            e.stopPropagation();
            imgWrapper.remove();
        })
        
            const editButton = document.createElement("button");
        editButton.innerHTML = 
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-square-arrow-out-up-right-icon lucide-square-arrow-out-up-right"><path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/><path d="m21 3-9 9"/><path d="M15 3h6v6"/></svg>';
        editButton.addEventListener("mousedown", (e) => {
            e.stopPropagation(); //?
            openTitlerPopup(imgWrapper);
        })
        editButton.style.cursor = "pointer";
        overlay.appendChild(title);
        overlay.appendChild(editButton);
        overlay.appendChild(deleteButton);
    }

    
}

function openTitlerPopup(imgWrapper){
    currentWrapper = imgWrapper;
    imgWrapper.dataset.state = "titling";
    titlingImg.src = imgWrapper.querySelector("img").src;
    titlingInput.value = imgWrapper.dataset.title || " ";
    titlingPreviewText.textContent = titlingInput.value;
    titlingBackdrop.classList.add("active");
    titlingInput.focus();

}

function closeTitlerPopup(save){
    if (!currentWrapper) return;
    if (save){
        const title = titlingInput.value.trim();
        if (title){
            currentWrapper.dataset.title = title;
            currentWrapper.dataset.state = "titled";

        } else {
            currentWrapper.dataset.state = "fresh"
        }

    } else {
        currentWrapper.dataset.state = currentWrapper.dataset.title ? "titled" : "fresh";
    }

    updateOverlay(currentWrapper);
    titlingBackdrop.classList.remove("active");
    titlingInput.value = "";
    titlingPreviewText.textContent = "";
    currentWrapper = null;
}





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
        image.classList.add("img-horizontal");

    } else if (ratio <= 0.8){
        image.classList.add("img-vertical");

    } else {
        image.classList.add("img-square");

    }
}


function makeDraggable(element){
    let isDragging = false;
    let originalParent;
    let orginalNextSibling;
    let offsetX; 
    let offsetY; 
    const SCALE_FACTOR = 1.3;

    element.addEventListener("mousedown", (e) => {
        e.preventDefault();

        if (e.target.tagName === "BUTTON") return;
        isDragging = true;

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

        updateOverlay(element);

    })

    document.addEventListener("mouseup", (e)=> {
        if (!isDragging) return;
        isDragging = false;

        element.dataset.state = element.dataset.title ? "titled" : "fresh";

        //place image in nearest column
        let dropped = false;
        const centerX = e.clientX;
        for (const col of columns){
            const colRect = col.getBoundingClientRect();
            console.log("mouse:" + centerX);
            console.log("left: " + colRect.left);
            console.log("right: " + colRect.right);
            console.log("\n");
            if (centerX >= colRect.left && centerX <= colRect.right){
                col.appendChild(element);
                dropped = true;
                break;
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
        updateOverlay(element);
    });

    document.addEventListener("mousemove", (e) => {
        if (!isDragging) return;
        const boardRect = board.getBoundingClientRect();
        element.style.left = (e.clientX - boardRect.left - offsetX) + "px";
        element.style.top = (e.clientY - boardRect.top - offsetY) + "px";
        
    });

}

