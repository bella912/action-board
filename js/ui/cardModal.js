import { enableLiveEditing } from "../util/liveEdit.js";
import { TITLE_MAX_LINES, NO_TITLE, NO_DESCRIPTION, DESCRIPTION_MAX_LINES } from "../core/config.js";
import { openChecklistPane, closeChecklistPane } from "./checklistPane.js";

// CARD MODAL  (js/ui/cardModal.js)
// Owns: the modal backdrop, image pane, and title/description fields.
// The checklistPane module owns the checklist UI.
// Needs: the open card. It updates card data through its own methods.
// Exposes: openModal, applyModalAura, currentImageCard.

const modalBackdrop = document.getElementById("modal-backdrop");
const modalTitle = document.getElementById("modal-title");
const modalDescription = document.getElementById("modal-description");
const modalImgCard = document.getElementById("modal-img-card");
const modalImg = document.getElementById("modal-img");
const modalText = document.getElementById("modal-text");
const collapseBtn = document.getElementById("modal-collapse-btn");
const modalCloseBtn = document.getElementById("modal-close-btn");

export let currentImageCard = null;

// The label notch in each field's border needs the label's width.
function measureFieldLabels(){
    document.querySelectorAll(".pfield").forEach(f => {
        const l = f.querySelector(".pfield-label");
        if (l && l.offsetWidth > 0) f.style.setProperty("--lw", l.offsetWidth + "px");
    });
}

function setCollapsed(c){
    modalText.classList.toggle("collapsed", c);
    collapseBtn.setAttribute("aria-expanded", String(!c));
    collapseBtn.setAttribute("data-tip", c ? "Expand details" : "Collapse details");
    collapseBtn.setAttribute("aria-label", c ? "Expand text" : "Collapse text");
}

// =====================================================================
// OPEN / CLOSE
// =====================================================================
export function applyModalAura(imageCard){
    const color = imageCard.data.aura;
    if (color) {
        modalImgCard.style.setProperty("--aura-a", color);
        modalImgCard.style.setProperty("--aura-b", color);
    } else {
        modalImgCard.style.removeProperty("--aura-a");
        modalImgCard.style.removeProperty("--aura-b");
    }
}

export function openModal(imageCard){
    currentImageCard = imageCard;
    applyModalAura(imageCard);
    imageCard.setState("titling");
    modalImg.src = imageCard.element.querySelector("img").src;
    modalTitle.textContent = imageCard.getTitle() || "";
    modalDescription.textContent = imageCard.getDescription();
    // empty title/description get a dimmer "fill me in" style (see styles.css)
    modalTitle.classList.toggle("is-placeholder", modalTitle.textContent === NO_TITLE);
    modalDescription.classList.toggle("is-placeholder", modalDescription.textContent === NO_DESCRIPTION);
    modalBackdrop.classList.add("active");
    measureFieldLabels();
    setCollapsed(false);
    orientModalCard(imageCard);
    openChecklistPane(imageCard);
}

function closeModal(){
    if (!currentImageCard) return;
    currentImageCard.setState(
        currentImageCard.getTitle() === NO_TITLE ? undefined : "titled"
    );
    closeChecklistPane();
    modalBackdrop.classList.remove("active");
    modalTitle.textContent = "";
    modalDescription.textContent = "";
    currentImageCard = null;
}

function orientModalCard(imageCard){
    modalImgCard.classList.remove("img-horizontal", "img-vertical", "img-square");
    if (imageCard.element.classList.contains("img-horizontal")){
        modalImgCard.classList.add("img-horizontal");
    } else if (imageCard.element.classList.contains("img-vertical")){
        modalImgCard.classList.add("img-vertical");
    } else {
        modalImgCard.classList.add("img-square");
    }
}

export function refreshModalAura(card){
    if (card === currentImageCard) applyModalAura(card);
}

export function initCardModal(){
    window.addEventListener("resize", measureFieldLabels);
    document.fonts?.ready.then(measureFieldLabels);
    document.fonts?.addEventListener("loadingdone", measureFieldLabels);
    collapseBtn.addEventListener("click", () => setCollapsed(!modalText.classList.contains("collapsed")));
    // =====================================================================
    // TITLE + DESCRIPTION
    // The card's setters update the data, redraw the overlay and save.
    // The modal only handles its own look (placeholder dimming).
    // =====================================================================
    enableLiveEditing(modalTitle, {
        maxLines: TITLE_MAX_LINES,
        emptyText: NO_TITLE,
        saveOnEnter: true,
        onStart: () => currentImageCard,
        onSave: (val, imageCard) => {
            if (!imageCard) return;
            imageCard.setTitle(val);
            if (imageCard === currentImageCard) {
                modalTitle.classList.toggle("is-placeholder", val === NO_TITLE);
            }
            if (val !== NO_TITLE) imageCard.setState("titled");
        }
    });

    enableLiveEditing(modalDescription, {
        maxLines: DESCRIPTION_MAX_LINES,
        emptyText: NO_DESCRIPTION,
        saveOnEnter: true,
        onStart: () => currentImageCard,
        onSave: (val, imageCard) => {
            if (!imageCard) return;
            imageCard.setDescription(val);
            if (imageCard === currentImageCard) {
                modalDescription.classList.toggle("is-placeholder", val === NO_DESCRIPTION);
            }
        }
    });
    modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });
    modalCloseBtn.addEventListener("click", closeModal);
}
