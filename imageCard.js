// IMAGE CARD
//  - Owns its own HTML, overlay, & state

class ImageCard {
    constructor(image){
        this.title = document.createElement("p");
        this.title.classList.add("overlay-title-text");
        this.title.textContent = NO_TITLE;
        this.description = NO_DESCRIPTION;
        this.element = document.createElement("div");
        this.element.classList.add("img-wrapper");
        this.overlay = document.createElement("div");
        this.image = image;
        this.checklist = [];

        //image
        this.image.classList.add("board-image");
        this.formatImage(this.image);
        
        this.element.appendChild(image);

        //overlay
        this.overlay.classList.add("overlay");
        this.element.appendChild(this.overlay);

        this.renderOverlay();

  
    }

    setState(newState){
        this.state = newState;
        this.element.dataset.state = newState;
        this.renderOverlay();
    }

    getState(){
        if (this.state != this.element.dataset.state){
            console.log("out of sync states");
            this.element.dataset.state = this.state;
        }
        return this.state
    }

    renderOverlay(){
        this.overlay.innerHTML = "";
        const expandButton = this.createExpandButton();
        const deleteButton = this.createDeleteButton();

        if (this.state === "titled") {
            this.overlay.appendChild(this.title);
        }

        this.overlay.appendChild(expandButton);
        this.overlay.appendChild(deleteButton);

    }

    // createEditButton() {
    //     const button = document.createElement("button");
    //     button.innerHTML = 
    //         '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-maximize-icon lucide-maximize"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
    //     button.classList.add("overlay-btn");
    //     button.classList.add("overlay-edit-btn");
    //     button.addEventListener("mousedown", (e) => {
    //         e.stopPropagation();
    //         openPopup(this);
    //     });
    //     return button;
    // }

    createDeleteButton() {
        const button = document.createElement("button");
        button.innerHTML= 
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x-icon lucide-x"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
        button.classList.add("overlay-btn");
        button.classList.add("overlay-delete-btn");
        button.addEventListener("mousedown", (e) => {
            e.stopPropagation();
            this.deleteCard();
        });
        return button;
    }

    deleteCard(){
        const column = this.element.parentElement;
        const columnIndex = board.columns.indexOf(column);
        const successor  = this.element.nextElementSibling;
        const columnWillBeRemoved = column.childElementCount === 1;

        board.removeCard(this.element);

        pushUndo(()=>{
            if (columnWillBeRemoved) {
                const restoredColumn = document.createElement("div");
                restoredColumn.classList.add("column");
                board.columns.splice(columnIndex, 0, restoredColumn);
                const nextColumn = board.columns[columnIndex + 1] || null;
                board.board.insertBefore(restoredColumn, nextColumn);
                restoredColumn.appendChild(this.element);
            } else {
                column.insertBefore(this.element, successor);
            }
        }, "Image deleted" );
    }

    createExpandButton() {
        const button = document.createElement("button");
        button.innerHTML = 
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-maximize-icon lucide-maximize"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
        button.classList.add("overlay-btn");
        button.classList.add("overlay-view-btn");
        button.addEventListener("mousedown", (e) => {
            e.stopPropagation();
            openPopup(this);
        });
        return button;
    }

    setTitle(titleText){ 
        this.title.textContent = titleText;
        enableLiveEditing(this.title, TITLE_CHAR_MAX);
    }

    getTitle(){
        return this.title.textContent;
    }

    setDescription(descriptionText){
        this.description = descriptionText;
    }

    getDescription(){
        return this.description;
    }

    formatImage(image){
        const w = image.naturalWidth;
        const h = image.naturalHeight;
        const ratio = w/h;

        if (ratio >= 1.5){
            this.element.classList.add("img-horizontal");

        } else if (ratio <= 0.8){
            this.element.classList.add("img-vertical");

        } else {
            this.element.classList.add("img-square");

        }
    }
}



