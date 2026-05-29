const board = document.getElementById("board");
const column1 = document.getElementById("column-1");
const column2 = document.getElementById("column-2");
const column3 = document.getElementById("column-3");
const column4 = document.getElementById("column-4");
const columns = [column1, column2, column3, column4];
const addButton = document.getElementById("add-button");


const appData = {
    board: board,
    columns: columns,
    // titlingBackdrop: titlingBackdrop,
    // titlingImg: titlingImg,
    // titlingInput: titlingInput,
    // titlingPreviewText: titlingPreviewText
};

// DOCUMENT LISTENERS
//+FUNCTIONALITY : paste to upload images onto board
document.addEventListener("paste", (e) => {
    if (document.activeElement?.isContentEditable) return; //allows paste in title
    const items = e.clipboardData.items;
    for (const item of items){67
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        const reader = new FileReader();
        reader.onload = (event) => addImageToBoard(event.target.result, appData);
        reader.readAsDataURL(file);
        break;
      }  
    }
})

//+FUNCTIONALITY : drop to upload images onto board
board.addEventListener("dragover", (e) => {
    e.preventDefault();
    board.classList.add("drag-over");
})
board.addEventListener("dragleave", (e) => {
    // only remove if leaving the board entirely (not just crossing child elements)
    if (!board.contains(e.relatedTarget)) {
        board.classList.remove("drag-over");
    }
});

board.addEventListener("drop", (e) => {
    e.preventDefault();
    board.classList.remove("drag-over");

    //DESKTOP IMGS
    const files = e.dataTransfer.files
    if (files.length > 0){
        for (const file of files){
            if (!file.type.startsWith("image/")) continue;
            const imageUrl = URL.createObjectURL(file);
            addImageToBoard(imageUrl, appData);
        }
        return;
    }
    //BROSWER IMGS
    const imageUrl = e.dataTransfer.getData("text/uri-list");
    if (imageUrl) {
        addImageToBoard(imageUrl, appData);
        return;
    }
})

function enableLiveEditing(text){
    text.contentEditable = "true";
    text.spellcheck = false;
    text.addEventListener("mousedown", (e) => e.stopPropagation());

    text.addEventListener("keydown", (e) => {
        if (e.key === "Enter"){
            e.preventDefault();
            text.blur();
        }
        if (e.key === "Escape"){
            text.textContent = text.dataset.original;
            text.blur();
        }
    });
    text.addEventListener("focus", () => {
        text.dataset.original = text.textContent;
        text.closest(".img-wrapper").classList.add("editing");
    });
    text.addEventListener("blur", () => {
        text.closest(".img-wrapper").classList.remove("editing");
        const newValue = text.textContent.trim();
        if (newValue){
            text.closest(".img-wrapper").dataset.title = newValue;
        } else {
            text.textContent = text.dataset.original;
        }
    });
}

//add
addButton.addEventListener("mousedown", ()=> {
    console.log("add button pressed")
    let url = prompt("Enter image URL: ", 
        "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRRUcux_QhsmbgtdjMe3q2djMPS2oKtPYUAEw&s"); //TODO: handle invalid image URLs
    if (!url) return;
    addImageToBoard(url, appData);
})



// NEW EOF

// //+FUNCTIONALITY : easy click out of popup exit
// titlingBackdrop.addEventListener("click", (e)=> {
//     if (e.target === titlingBackdrop) {
//         closeTitlerPopup();
//     }
// })


// //+FUNCTIONALITY : adding title metadata to image
// titlingInput.addEventListener("input", () => {
//     titlingPreviewText.textContent = titlingInput.value;
// })
// titlingInput.addEventListener("keydown", (e) => {
//     if (e.key === "Enter"){
//         closeTitlerPopup(true);
//     }
//     if (e.key === "Escape"){
//         closeTitlerPopup(false);
//     }
// })




// //+FUNCTIONALITY : adding new image to board
// function addImageToBoard(url){
//     const imgWrapper = document.createElement("div")
//     imgWrapper.classList.add("img-wrapper");
//     imgWrapper.dataset.state = "fresh";

//     const image = document.createElement("img")
//     image.classList.add("board-image");
//     image.src = url;

//     image.onload = () => formatImage(image);

//     imgWrapper.appendChild(image);
//     attachOverlay(imgWrapper);
//     placeImage(imgWrapper);
//     makeDraggable(imgWrapper);
// }

// //+FUNCTIONALITY : attach default overlay to image
// function attachOverlay(imgWrapper){
//     const overlay = document.createElement("div");
//     overlay.classList.add("overlay");
//     imgWrapper.appendChild(overlay);
//     updateOverlay(imgWrapper);
//     console.log("overlay successfully attached")
// }

// //+FUNCTIONALITY : update overlay display based on state
// function updateOverlay(imgWrapper){
//     const overlay = imgWrapper.querySelector(".overlay");
//     overlay.innerHTML = "";

//     const state = imgWrapper.dataset.state;
//     if (state === "fresh"){
//         const button = document.createElement("button");
//         button.innerHTML=
//             '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-square-pen-icon lucide-square-pen"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></svg>';
//         button.addEventListener("mousedown", (e) => {
//             e.stopPropagation(); 
//             openTitlerPopup(imgWrapper);
//         })
//         button.classList.add("overlay-btn", "overlay-edit-btn");

//         const deleteButton = document.createElement("button");
//         deleteButton.classList.add("overlay-btn", "overlay-delete-btn");
//         deleteButton.innerHTML= 
//             '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x-icon lucide-x"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
//         deleteButton.addEventListener("mousedown", (e) => {
//             e.stopPropagation();
//             imgWrapper.remove();
//         })
//         overlay.appendChild(button);
//         overlay.appendChild(deleteButton);
//     }

//     else if (state === "titled"){
//         const title = document.createElement("p");
//         title.textContent = imgWrapper.dataset.title;
//         title.classList.add("overlay-title-text");
//         enableLiveEditing(title);

//         const deleteButton = document.createElement("button");
//         deleteButton.innerHTML= 
//             '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x-icon lucide-x"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
//         deleteButton.addEventListener("mousedown", (e) => {
//             e.stopPropagation();
//             imgWrapper.remove();
//         })
        
//         const editButton = document.createElement("button");
//         editButton.innerHTML = 
//             '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-maximize-icon lucide-maximize"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
//         editButton.addEventListener("mousedown", (e) => {
//             e.stopPropagation(); //?
//             openTitlerPopup(imgWrapper);
//         })
//         editButton.classList.add("overlay-btn", "overlay-edit-btn");
//         deleteButton.classList.add("overlay-btn", "overlay-delete-btn");
//         overlay.appendChild(title);
//         overlay.appendChild(editButton);
//         overlay.appendChild(deleteButton);
//     }

    
// }

// function enableLiveEditing(text){
//     text.contentEditable = "true";
//     text.spellcheck = false;
//     text.addEventListener("mousedown", (e) => e.stopPropagation());

//     text.addEventListener("keydown", (e) => {
//         if (e.key === "Enter"){
//             e.preventDefault();
//             text.blur();
//         }
//         if (e.key === "Escape"){
//             text.textContent = text.dataset.original;
//             text.blur();
//         }
//     });
//     text.addEventListener("focus", () => {
//         text.dataset.original = text.textContent;
//         text.closest(".img-wrapper").classList.add("editing");
//     });
//     text.addEventListener("blur", () => {
//         text.closest(".img-wrapper").classList.remove("editing");
//         const newValue = text.textContent.trim();
//         if (newValue){
//             text.closest(".img-wrapper").dataset.title = newValue;
//         } else {
//             text.textContent = text.dataset.original;
//         }
//     });
// }

// function openTitlerPopup(imgWrapper){
//     currentWrapper = imgWrapper;
//     imgWrapper.dataset.state = "titling";
//     titlingImg.src = imgWrapper.querySelector("img").src;
//     titlingInput.value = imgWrapper.dataset.title || " ";
//     titlingPreviewText.textContent = titlingInput.value;
//     titlingBackdrop.classList.add("active");
//     titlingInput.focus();

// }

// function closeTitlerPopup(save){
//     if (!currentWrapper) return;
//     if (save){
//         const title = titlingInput.value.trim();
//         if (title){
//             currentWrapper.dataset.title = title;
//             currentWrapper.dataset.state = "titled";

//         } else {
//             currentWrapper.dataset.state = "fresh"
//         }

//     } else {
//         currentWrapper.dataset.state = currentWrapper.dataset.title ? "titled" : "fresh";
//     }

//     updateOverlay(currentWrapper);
//     titlingBackdrop.classList.remove("active");
//     titlingInput.value = "";
//     titlingPreviewText.textContent = "";
//     currentWrapper = null;
// }





// function placeImage(imgWrapper){
//     //selects column with fewest images
//     let targetColumn = column1;
//     for (const col of columns){
//         if (col.childElementCount < targetColumn.childElementCount){ 
//             targetColumn = col;
//         }
//     }
//     targetColumn.appendChild(imgWrapper);
// }

// function formatImage(image){
//     const w = image.naturalWidth;
//     const h = image.naturalHeight;
//     const ratio = w/h;

//     if (ratio >= 1.2){
//         image.classList.add("img-horizontal");

//     } else if (ratio <= 0.8){
//         image.classList.add("img-vertical");

//     } else {
//         image.classList.add("img-square");

//     }
// }


// function makeDraggable(element){
//     let isDragging = false;
//     let originalParent;
//     let orginalNextSibling;
//     let offsetX; 
//     let offsetY; 
//     const SCALE_FACTOR = 1.3;

//     element.addEventListener("mousedown", (e) => {
//         e.preventDefault();

//         if (e.target.tagName === "BUTTON") return;
//         isDragging = true;

//         originalParent = element.parentElement;
//         orginalNextSibling = element.nextSibling;
//         element.dataset.prevState = element.dataset.state;
//         element.dataset.state = "dragging";
        

//         const elementRect = element.getBoundingClientRect();
//         const boardRect = board.getBoundingClientRect();
        
//         offsetX = (e.clientX - elementRect.left) * SCALE_FACTOR; //user grabbbed x px from left edge of element
//         offsetY = (e.clientY - elementRect.top) * SCALE_FACTOR; //user grabbbed y px from top edge of element

//         //scale up element when being dragged
//         element.style.width = (elementRect.width * SCALE_FACTOR) + 'px';
//         element.style.height = (elementRect.height * SCALE_FACTOR) + 'px';
   
//         //move element to board so absolute positioning is relative to board
//         board.appendChild(element);
//         element.style.position = "absolute";

//         element.style.left = (e.clientX - boardRect.left - offsetX) + 'px';
//         element.style.top = (e.clientY - boardRect.top - offsetY) + 'px';
//         element.style.zIndex = 1000;

//         updateOverlay(element);

//     })

//     document.addEventListener("mouseup", (e)=> {
//         if (!isDragging) return;
//         isDragging = false;

//         element.dataset.state = element.dataset.title ? "titled" : "fresh";

//         //place image in nearest column
//         let dropped = false;
//         const centerX = e.clientX;
//         for (const col of columns){
//             const colRect = col.getBoundingClientRect();
//             console.log("mouse:" + centerX);
//             console.log("left: " + colRect.left);
//             console.log("right: " + colRect.right);
//             console.log("\n");
//             if (centerX >= colRect.left && centerX <= colRect.right){
//                 col.appendChild(element);
//                 dropped = true;
//                 break;
//             }
    
//         }
//         //reset positioning dettached from mouse
//         element.style.position = '';
//         element.style.left = '';
//         element.style.top = '';
//         element.style.zIndex = '';
//         element.style.width = '';
//         element.style.height = '';

//         if (!dropped){
//             if (orginalNextSibling) {
//                 originalParent.insertBefore(element, orginalNextSibling);
//             }else {
//                 originalParent.appendChild(element);
//             }
//         }
//         updateOverlay(element);
//     });

//     document.addEventListener("mousemove", (e) => {
//         if (!isDragging) return;
//         const boardRect = board.getBoundingClientRect();
//         element.style.left = (e.clientX - boardRect.left - offsetX) + "px";
//         element.style.top = (e.clientY - boardRect.top - offsetY) + "px";
        
//     });

// }

