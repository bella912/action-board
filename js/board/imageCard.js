import { NO_TITLE, NO_DESCRIPTION, TITLE_MAX_LINES } from '../core/constraints.js'
import { extractPalette } from '../util/aura.js'
import { applyModalAura, currentImageCard } from '../ui/cardModal.js'
import { pushUndo } from '../core/undo.js'
import { board } from '../core/main.js'
import { loadImage } from '../util/imageLoader.js'
import { saveBoard } from '../core/persistence.js'
import { Checklist } from './checklist.js'
import { enableLiveEditing } from '../util/liveEdit.js'
import { needsProxy } from '../util/imageLoader.js'

// IMAGE CARD
//  - Owns its own HTML, overlay, & state
//  - this.data is the serializable model for the plain fields (title,
//    description, aspect, aura). The checklist is its own object
//    (this.checklist), which knows how to change itself and tells the card
//    when it did.
//  - Every setter that changes saved data also saves. applyData() is the one
//    exception: restoring a save never writes.
export class ImageCard {
    constructor(image){
        this.data = {
            id: "card-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
            src: image.src,
            title: NO_TITLE,
            description: NO_DESCRIPTION,
            state: undefined,
            aspect: null,
            aura: null,
        };

        this.checklist = new Checklist([], () => saveBoard());

        this.title = document.createElement("p");
        this.title.classList.add("overlay-title-text");
        this.title.textContent = this.data.title;

        this.element = document.createElement("div");
        this.element.classList.add("img-wrapper");
        this.element.dataset.tip = "Click to open goal card\nClick + drag to move";
        this.element.dataset.tipPos = "top";
        this.element.dataset.tipOnce = "card";   // only ever shown once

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
        // opens the modal. It is only edited through the title button
        // (see editTitle). Wired ONCE here.
        enableLiveEditing(this.title, {
            maxLines: TITLE_MAX_LINES,
            emptyText: NO_TITLE,
            clickToEdit: false,
            saveOnEnter: true,
            onSave: (val) => {
                this.element.classList.remove("is-editing-title");
                this.setTitle(val);
            }
        });

        this.renderOverlay();
    }

    // ---------------------------------------------------------------
    // TITLE + DESCRIPTION
    // One way in for both the overlay editor and the modal editor.
    // ---------------------------------------------------------------
    setTitle(text){
        this.data.title = text;
        this.renderOverlay(); // shows the title, or hides it if it was cleared
        saveBoard();
    }

    getTitle(){
        return this.data.title;
    }

    setDescription(text){
        this.data.description = text;
        saveBoard();
    }

    getDescription(){
        return this.data.description;
    }

    // ---------------------------------------------------------------
    // STATE
    // ---------------------------------------------------------------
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

    // ---------------------------------------------------------------
    // AURA
    // ---------------------------------------------------------------
    async loadAura(){
        const src = this.image.src;
        let colors = needsProxy(src) ? null : extractPalette(this.image);

        if (!colors && /^https?:/i.test(src)) {
            try {
                const proxied = await loadImage(
                    "https://wsrv.nl/?url=" + encodeURIComponent(src) + "&w=64"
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
        // Done trying. If nothing was found, the default pink fades in now.
        this.revealAura();
    }

    // Waits two frames so the card paints once with no glow before the class is
    // added. Without that, the browser has nothing to transition from and the
    // glow pops in instead of fading.
    // instant = true skips the wait (used for cards restored from a save).
    revealAura(instant = false){
        if (instant) {
            this._revealPending = false;
            this.element.classList.add("aura-ready");
            return;
        }
        if (this.element.classList.contains("aura-ready") || this._revealPending) return;
        this._revealPending = true;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            this.element.classList.add("aura-ready");
            this._revealPending = false;
        }));
    }

    applyAura(){
        const aura = this.data.aura;
        const color = Array.isArray(aura) ? aura[0] : aura; // old saves were [a, b]
        if (color) {
            this.element.style.setProperty("--aura-a", color);
            this.element.style.setProperty("--aura-b", color);
            this.revealAura();
        } else {
            this.element.style.removeProperty("--aura-a");
            this.element.style.removeProperty("--aura-b");
        }
        if (typeof currentImageCard !== "undefined" && currentImageCard === this) {
            applyModalAura(this);
        }
    }

    // ---------------------------------------------------------------
    // OVERLAY
    // ---------------------------------------------------------------
    renderOverlay(){
        this.overlay.innerHTML = "";

        // The title shows whenever the card has a real one. It's derived from
        // the data (not from state) so it also survives a reload.
        this.title.textContent = this.data.title;
        const hasTitle = !!this.data.title && this.data.title !== NO_TITLE;
        if (hasTitle) this.overlay.appendChild(this.title);

        this.overlay.appendChild(this.createTitleButton(hasTitle));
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
            '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#ffffff" color="rgb(255, 255, 255)"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"><!-- Uploaded to: SVG Repo, www.svgrepo.com, Generator: SVG Repo Mixer Tools --> <path d="M1 22C1 21.4477 1.44772 21 2 21H22C22.5523 21 23 21.4477 23 22C23 22.5523 22.5523 23 22 23H2C1.44772 23 1 22.5523 1 22Z" fill="#ffffff"></path> <path fill-rule="evenodd" clip-rule="evenodd" d="M18.3056 1.87868C17.1341 0.707107 15.2346 0.707107 14.063 1.87868L3.38904 12.5526C2.9856 12.9561 2.70557 13.4662 2.5818 14.0232L2.04903 16.4206C1.73147 17.8496 3.00627 19.1244 4.43526 18.8069L6.83272 18.2741C7.38969 18.1503 7.89981 17.8703 8.30325 17.4669L18.9772 6.79289C20.1488 5.62132 20.1488 3.72183 18.9772 2.55025L18.3056 1.87868ZM15.4772 3.29289C15.8677 2.90237 16.5009 2.90237 16.8914 3.29289L17.563 3.96447C17.9535 4.35499 17.9535 4.98816 17.563 5.37868L15.6414 7.30026L13.5556 5.21448L15.4772 3.29289ZM12.1414 6.62869L4.80325 13.9669C4.66877 14.1013 4.57543 14.2714 4.53417 14.457L4.0014 16.8545L6.39886 16.3217C6.58452 16.2805 6.75456 16.1871 6.88904 16.0526L14.2272 8.71448L12.1414 6.62869Z" fill="#ffffff"></path> </g></svg>';
        button.classList.add("overlay-btn");
        button.classList.add("overlay-title-btn");
        const label = hasTitle ? "Edit goal" : "Write goal";
        button.dataset.tip = label;
        button.setAttribute("aria-label", label);
        // mousedown must not start a card drag / modal click. The action runs on
        // click so the input keeps focus (a mousedown would hand focus to the button).
        button.addEventListener("mousedown", (e) => e.stopPropagation());
        button.addEventListener("click", (e) => {
            e.stopPropagation();
            this.editTitle();
        });
        return button;
    }

    createDeleteButton() {
        const button = document.createElement("button");
        button.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6V16.2C18 17.8802 18 18.7202 17.673 19.362C17.3854 19.9265 16.9265 20.3854 16.362 20.673C15.7202 21 14.8802 21 13.2 21H10.8C9.11984 21 8.27976 21 7.63803 20.673C7.07354 20.3854 6.6146 19.9265 6.32698 19.362C6 18.7202 6 17.8802 6 16.2V6M4 6H20M16 6L15.7294 5.18807C15.4671 4.40125 15.3359 4.00784 15.0927 3.71698C14.8779 3.46013 14.6021 3.26132 14.2905 3.13878C13.9376 3 13.523 3 12.6936 3H11.3064C10.477 3 10.0624 3 9.70951 3.13878C9.39792 3.26132 9.12208 3.46013 8.90729 3.71698C8.66405 4.00784 8.53292 4.40125 8.27064 5.18807L8 6"/></svg>';
        button.classList.add("overlay-btn");
        button.classList.add("overlay-delete-btn");
        button.dataset.tip = "Delete goal";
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

    // ---------------------------------------------------------------
    // SAVE / RESTORE
    // ---------------------------------------------------------------
    toData(){
        return {
            id: this.data.id,
            src: this.image.src,
            title: this.data.title,
            description: this.data.description,
            checklist: this.checklist.toData(),
            state: this.data.state,
            aspect: this.data.aspect,
            aura: this.data.aura,
        };
    }

    // Restoring writes straight into the data (no setters), so loading a
    // board never triggers a save halfway through.
    applyData(saved){
        if (!saved) return;

        this.data.id = saved.id || this.data.id;
        this.checklist.load(saved.checklist);
        this.data.title = saved.title || NO_TITLE;
        this.data.description = saved.description || NO_DESCRIPTION;

        if (saved.aspect){
            this.element.classList.remove("img-horizontal", "img-vertical", "img-square");
            this.element.classList.add(saved.aspect);
            this.data.aspect = saved.aspect;
        }

        if (saved.aura) {
            this.data.aura = saved.aura;
            this.applyAura();
            this.revealAura(true);
        }

        if (saved.state) {
            this.setState(saved.state);
        } else {
            this.renderOverlay();
        }
    }

}