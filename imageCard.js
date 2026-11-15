// IMAGE CARD
//  - Owns its own HTML, overlay, & state
//  - this.data is the serializable model; everything else (this.title,
//    this.overlay, this.element) is a *view* of that data.

class ImageCard {
    constructor(image){
        this.data = {
            id: "card-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
            src: image.src,
            title: NO_TITLE,
            description: NO_DESCRIPTION,
            checklist: [],
            state: undefined,
            aspect: null,
            aura: null,
        };

        this.title = document.createElement("p");
        this.title.classList.add("overlay-title-text");
        this.title.textContent = this.data.title;

        this.element = document.createElement("div");
        this.element.classList.add("img-wrapper");
        this.overlay = document.createElement("div");
        this.image = image;

        this.image.classList.add("board-image");
        this.formatImage(this.image);

        this.element.appendChild(image);

        this.overlay.classList.add("overlay");
        this.element.appendChild(this.overlay);
                
        this.applyAura(); //default glow
        this.loadAura(); //fills in real colors async

        // The overlay title is NOT click-to-edit: clicking anywhere on the card
        // opens the popup. It is only edited through the title button
        // (see editTitle). Wired ONCE here.
        enableLiveEditing(this.title, {
            maxLines: TITLE_MAX_LINES,
            emptyText: NO_TITLE,
            clickToEdit: false,
            saveOnEnter: true,
            onSave: (val) => {
                this.data.title = val;
                this.element.classList.remove("is-editing-title");
                this.renderOverlay(); // shows the title, or hides it if it was cleared
                saveBoard();
            }
        });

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

    async loadAura(){
        let colors = extractPalette(this.image); // works for data: URLs and CORS-friendly hosts
        if (!colors && /^https?:/i.test(this.image.src)) {
            try {
                const proxied = await loadImage(
                    "https://wsrv.nl/?url=" + encodeURIComponent(this.image.src) + "&w=64"
                );
                colors = extractPalette(proxied);
            } catch (err) {
                console.warn("Proxy color extraction failed:", err);
            }
        }

        if (colors) {
            this.data.aura = colors;
            this.applyAura();
            saveBoard();
        }
    }

    applyAura(){
    const colors = this.data.aura;
        if (colors) {
            this.element.style.setProperty("--aura-a", colors[0]);
            this.element.style.setProperty("--aura-b", colors[1]);
        } else {
            this.element.style.removeProperty("--aura-a");
            this.element.style.removeProperty("--aura-b");
        }
    }

    renderOverlay(){
        this.overlay.innerHTML = "";

        // The title shows whenever the card has a real one. It's derived from
        // the data (not from state) so it also survives a reload.
        this.title.textContent = this.data.title;
        const hasTitle = !!this.data.title && this.data.title !== NO_TITLE;
        if (hasTitle) this.overlay.appendChild(this.title);

        this.overlay.appendChild(this.createTitleButton(hasTitle));
        this.overlay.appendChild(this.createExpandButton());
        this.overlay.appendChild(this.createDeleteButton());
    }

    // Adds the title to the overlay (if it has none yet) and drops the user
    // straight into the input. Clicking the button again edits the title.
    editTitle(){
        if (this.overlay.querySelector("textarea")) return; // already editing
        if (!this.title.isConnected) this.overlay.prepend(this.title);
        this.element.classList.add("is-editing-title"); // keeps overlay visible while typing
        this.title._startEditing();
    }

    createTitleButton(hasTitle) {
        const button = document.createElement("button");
        button.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-type-icon lucide-type"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/></svg>';
        button.classList.add("overlay-btn");
        button.classList.add("overlay-title-btn");
        const label = hasTitle ? "Edit title" : "Add title";
        button.title = label;
        button.setAttribute("aria-label", label);
        // mousedown must not start a card drag / popup click. The action runs on
        // click so the input keeps focus (a mousedown would hand focus to the button).
        button.addEventListener("mousedown", (e) => e.stopPropagation());
        button.addEventListener("click", (e) => {
            e.stopPropagation();
            this.editTitle();
        });
        return button;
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
        const column = board.getColumnOf(this);
        if (!column) return;

        const columnIndex = board.columns.indexOf(column);
        const successorCard = column.cards[column.cards.indexOf(this) + 1] || null;
        const columnWillBeRemoved = column.cards.length === 1;

        board.removeCard(this);

        pushUndo(() => {
            if (columnWillBeRemoved) {
                const restoredColumn = board.insertRestoredColumn(columnIndex);
                board.insertCard(restoredColumn, this);
            } else {
                board.insertCard(column, this, successorCard);
            }
            saveBoard();
        }, "Image deleted");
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
        this.data.title = titleText;
        this.title.textContent = titleText;
        this.renderOverlay();
    }

    getTitle(){
        return this.data.title;
    }

    setDescription(descriptionText){
        this.data.description = descriptionText;
    }

    getDescription(){
        return this.data.description;
    }

    formatImage(image){
        const w = image.naturalWidth;
        const h = image.naturalHeight;
        const ratio = w / h;

        let aspect;
        if (ratio >= 1.5) {
            aspect = "img-horizontal";
        } else if (ratio <= 0.8) {
            aspect = "img-vertical";
        } else {
            aspect = "img-square";
        }

        this.data.aspect = aspect;
        this.element.classList.add(aspect);
    }

    toData(){
        return {
            id: this.data.id,
            src: this.image.src,
            title: this.data.title,
            description: this.data.description,
            checklist: this.data.checklist,
            state: this.data.state,
            aspect: this.data.aspect,
            aura: this.data.aura,
        };
    }
     applyData(saved){
        if (!saved) return;

        this.data.id = saved.id || this.data.id;
        this.data.checklist = saved.checklist || [];
        this.setTitle(saved.title || NO_TITLE);
        this.setDescription(saved.description || NO_DESCRIPTION);

        if (saved.aspect){
            this.element.classList.remove("img-horizontal", "img-long", "img-vertical", "img-square");
            this.element.classList.add(saved.aspect);
            this.data.aspect = saved.aspect;
        }

        if (saved.aura) {
            this.data.aura = saved.aura;
            this.applyAura();
        }

        if (saved.state) {
            this.setState(saved.state);
        } else {
            this.renderOverlay();
        }
    }

}