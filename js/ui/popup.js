import { enableLiveEditing, pushUndo  } from "../core/main.js";
import { TITLE_MAX_LINES, NO_TITLE, NO_DESCRIPTION, DESCRIPTION_MAX_LINES, CHECKLIST_MAX_LINES, PROGRESS_TIERS } from "../core/constraints.js";
import { saveBoard  } from "../core/persistence.js";
import { prefersReducedMotion } from '../board/layoutAnimations.js'


const popupBackdrop = document.getElementById("popup-backdrop");
const popupContent = document.getElementById("popup-content");
const popupTitle = document.getElementById("popup-title");
const popupDescription = document.getElementById("popup-description");
const popupImgCard = document.getElementById("popup-img-card");
const popupImg = document.getElementById("popup-img");
const addBtn = document.getElementById("checklist-add-btn");

const checklistItemsEl = document.getElementById("checklist-items");
const checklistEl = document.getElementById("checklist")
const iconEl = document.getElementById("checklist-icon");
const headerTextEl = document.getElementById("header-text");
const progressBarEl = document.querySelector(".progress-bar");
const progressFillEl = document.querySelector(".progress-fill");
const percentEl = document.getElementById("checklist-percent");
const headerContentEl = document.querySelector(".header-content");

const DELETE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
const HANDLE_ICON = '<svg viewBox="0 0 12 12" fill="currentColor"><circle cx="3.5" cy="3.5" r="1.4"/><circle cx="8.5" cy="3.5" r="1.4"/><circle cx="3.5" cy="8.5" r="1.4"/><circle cx="8.5" cy="8.5" r="1.4"/></svg>';

let currentTier = null;
export let currentImageCard = null;

// The label notch in each field's border needs the label's width.
function measureFieldLabels(){
    document.querySelectorAll(".pfield").forEach(f => {
        const l = f.querySelector(".pfield-label");
        if (l) f.style.setProperty("--lw", l.offsetWidth + "px");
    });
}
window.addEventListener("resize", measureFieldLabels);
if (document.fonts) {
    document.fonts.ready.then(measureFieldLabels);
    document.fonts.addEventListener("loadingdone", measureFieldLabels);
}

headerTextEl.textContent = "Getting Started";
const popupText = document.getElementById("popup-text");

const collapseBtn = document.getElementById("popup-collapse-btn");
function setCollapsed(c){
    popupText.classList.toggle("collapsed", c);
    collapseBtn.setAttribute("aria-expanded", String(!c));
    collapseBtn.setAttribute("data-tip", c ? "Expand details" : "Collapse details");
    collapseBtn.setAttribute("aria-label", c ? "Expand text" : "Collapse text");
}
collapseBtn.addEventListener("click", () => setCollapsed(!popupText.classList.contains("collapsed")));

enableLiveEditing(popupTitle, {
    maxLines: TITLE_MAX_LINES,
    emptyText: NO_TITLE,
    saveOnEnter: true,
    onSave: (val) => {
        if (!currentImageCard) return;
        currentImageCard.setTitle(val);
        popupTitle.classList.toggle("is-placeholder", val === NO_TITLE);
        if (val !== NO_TITLE) currentImageCard.setState("titled");
        saveBoard();
    }
});

enableLiveEditing(popupDescription, {
    maxLines: DESCRIPTION_MAX_LINES,
    emptyText: NO_DESCRIPTION,
    saveOnEnter: true,
    onSave: (val) => {
        if (!currentImageCard) return;
        currentImageCard.setDescription(val);
        popupDescription.classList.toggle("is-placeholder", val === NO_DESCRIPTION);
        saveBoard();
    }
});

addBtn.addEventListener("click", () => addChecklistItem());

// Adds a step to the current card. With afterItem it goes right below that step
// (used by Enter); otherwise it goes at the end. Then drops into its input.
function addChecklistItem(afterItem = null){
    if (!currentImageCard) return;
    const items = currentImageCard.data.checklist;
    const newItem = { id: "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6), text: "New item", done: false };

    const index = afterItem ? items.indexOf(afterItem) : -1;
    if (index === -1) items.push(newItem);
    else items.splice(index + 1, 0, newItem);

    // Insert just the new row (no full re-render) so the row we just saved keeps its DOM.
    const row = buildItemElement(newItem);
    const afterRow = afterItem ? checklistItemsEl.querySelector(`.checklist-item[data-id="${afterItem.id}"]`) : null;
    checklistItemsEl.insertBefore(row, afterRow ? afterRow.nextSibling : null);

    update();
    saveBoard();
    row.querySelector(".checklist-item-name")._startEditing();
}

export function applyPopupAura(card){
    const aura = card.data.aura;
    const color = Array.isArray(aura) ? aura[0] : aura;
    if (color) {
        popupImgCard.style.setProperty("--aura-a", color);
        popupImgCard.style.setProperty("--aura-b", color);
    } else {
        popupImgCard.style.removeProperty("--aura-a");
        popupImgCard.style.removeProperty("--aura-b");
    }
}

export function openPopup(imageCard){
    currentImageCard = imageCard;
    applyPopupAura(imageCard);
    imageCard.setState("titling");
    popupImg.src = imageCard.element.querySelector("img").src;
    popupTitle.textContent = imageCard.getTitle() || "";
    popupDescription.textContent = imageCard.getDescription();
    // empty title/description get a dimmer "fill me in" style (see styles.css)
    popupTitle.classList.toggle("is-placeholder", popupTitle.textContent === NO_TITLE);
    popupDescription.classList.toggle("is-placeholder", popupDescription.textContent === NO_DESCRIPTION);
    popupBackdrop.classList.add("active");
    setCollapsed(false);
    orienatePopupCard(imageCard);
    currentTier = null;
    renderChecklist();
    update();
}

function closePopup(){
    if (!currentImageCard) return;
    currentImageCard.setState(
        currentImageCard.getTitle() === NO_TITLE ? undefined : "titled"
    );
    popupBackdrop.classList.remove("active");
    popupTitle.textContent = "";
    popupDescription.textContent = "";
    currentImageCard = null;
    saveBoard();
}



popupBackdrop.addEventListener("click", (e) => {
    if (e.target === popupBackdrop) {
        closePopup();
    }
});

function orienatePopupCard(imageCard){
    popupImgCard.classList.remove("img-horizontal", "img-long", "img-vertical", "img-square");
    if (imageCard.element.classList.contains("img-horizontal")){
        popupImgCard.classList.add("img-horizontal");
    } else if (imageCard.element.classList.contains("img-long")){
        popupImgCard.classList.add("img-long");
    } else if (imageCard.element.classList.contains("img-vertical")){
        popupImgCard.classList.add("img-vertical");
    } else {
        popupImgCard.classList.add("img-square");
    }
}

// CHECKLIST HELPERS
// QUERY DOM

// HEADER HELPERS
function getTierForProgress(percent){
  return PROGRESS_TIERS.find(function(t){ return percent >= t.min && percent <= t.max; }) || PROGRESS_TIERS[0];
}

function pickRandom(arr){
  return arr[Math.floor(Math.random() * arr.length)];
}

function calculatePercentComplete(){
    const checklistItems = currentImageCard?.data.checklist || [];
    if (checklistItems.length === 0) return 0;
    const doneCount = checklistItems.filter(item => item.done).length;
    return Math.round((doneCount / checklistItems.length) * 100);
}

function renderHeader(percent) {
    const tier = getTierForProgress(percent);
    if (tier !== currentTier) {
        if (currentTier === null) {
            currentTier = tier;
            headerTextEl.textContent = pickRandom(tier.messages);
            iconEl.className = "ti " + tier.icon;
            return;
        }

        headerContentEl.classList.add('flipping'); //flipping class starts animation 

        // Swap text and icon halfway through the rotation (at 200ms)
        setTimeout(() => {
            currentTier = tier;
            headerTextEl.textContent = pickRandom(tier.messages);
            iconEl.className = "ti " + tier.icon;
        }, 200);

        // Remove the flipping class after the animation completes (400ms)
        setTimeout(() => {
            headerContentEl.classList.remove('flipping');
        }, 400);
    }
}

function renderProgressBar(percent){
    progressFillEl.style.width = percent + "%";
    progressBarEl.setAttribute("aria-valuenow", percent);
    percentEl.textContent = percent + "%";
}

function update(){
    const percentComplete = calculatePercentComplete();
    renderHeader(percentComplete);
    renderProgressBar(percentComplete);
}

function buildItemElement(item){
    const itemElement = document.createElement("div");
    itemElement.classList.add("checklist-item");
    itemElement.dataset.id = item.id;

    const handle = document.createElement("span");
    handle.classList.add("checklist-item-handle");
    handle.innerHTML = HANDLE_ICON;
    handle.dataset.tip = "Drag to reorder";
    handle.dataset.tipPos = "bottom";
    handle.setAttribute("aria-label", "Drag to reorder");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.classList.add("checklist-checkbox");
    checkbox.checked = item.done;
    checkbox.dataset.tip = "Mark complete";
    checkbox.dataset.tipPos = "bottom";
    checkbox.setAttribute("aria-label", "Mark step done");

    const label = document.createElement("span");
    label.classList.add("checklist-item-name");
    label.title = "Click to edit";
    label.textContent = item.text;
    enableLiveEditing(label, {
        maxLines: CHECKLIST_MAX_LINES,
        saveOnEnter: true, // Enter saves this step...
        onEnter: () => { if (item.text.trim()) addChecklistItem(item); }, // ...and starts the next one
        onSave: (val) => { item.text = val; saveBoard(); }
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.classList.add("checklist-item-del-btn");
    deleteBtn.innerHTML = DELETE_ICON;
    deleteBtn.dataset.tip = "Delete";
    deleteBtn.dataset.tipPos = "bottom";
    deleteBtn.setAttribute("aria-label", "Delete step");

    itemElement.appendChild(handle);  
    itemElement.appendChild(checkbox);
    itemElement.appendChild(label);
    itemElement.appendChild(deleteBtn);

    return itemElement;
}

function renderChecklist(){
    checklistItemsEl.innerHTML = "";
    const items = currentImageCard ? currentImageCard.data.checklist : [];
    for (const item of items){
        checklistItemsEl.appendChild(buildItemElement(item));
    }
}

// CHECKLIST REORDER
checklistItemsEl.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest(".checklist-item-handle");
    if (!handle || e.button !== 0 || !currentImageCard) return;
    startReorder(e, handle, handle.closest(".checklist-item"));
});

function startReorder(e, handle, row) {
    // finish any open edit first so row heights are final before measuring
    if (document.activeElement?.matches?.("textarea")) document.activeElement.blur();

    const card = currentImageCard;
    const rows = [...checklistItemsEl.children];
    const from = rows.indexOf(row);
    if (from === -1 || rows.length < 2) return;

    const gap = parseFloat(getComputedStyle(checklistItemsEl).rowGap) || 0;
    const mids = rows.map(r => r.offsetTop + r.offsetHeight / 2); // original slots
    const shiftBy = row.offsetHeight + gap;
    const startY = e.clientY;
    const startScroll = checklistItemsEl.scrollTop;
    let lastY = e.clientY, to = from, speed = 0, raf = 0;

    handle.setPointerCapture(e.pointerId);
    row.classList.add("reordering");
    document.body.classList.add("is-reordering");

    function layout() {
        const dy = (lastY - startY) + (checklistItemsEl.scrollTop - startScroll);
        row.style.translate = `0 ${dy}px`;

        // final index = how many other rows the dragged row's center has passed
        const center = mids[from] + dy;
        to = rows.filter((r, i) => i !== from && mids[i] < center).length;

        rows.forEach((r, i) => {
            if (i === from) return;
            let shift = 0;
            if (to > from && i > from && i <= to) shift = -shiftBy;
            else if (to < from && i >= to && i < from) shift = shiftBy;
            r.style.translate = shift ? `0 ${shift}px` : "";
        });
    }

    function tick() {
        if (!speed) { raf = 0; return; }
        checklistItemsEl.scrollTop += speed;
        layout();
        raf = requestAnimationFrame(tick);
    }

    function onMove(ev) {
        lastY = ev.clientY;
        layout();
        const box = checklistItemsEl.getBoundingClientRect();
        const EDGE = 30;
        if (lastY < box.top + EDGE)         speed = -Math.min(12, Math.ceil((box.top + EDGE - lastY) / 3));
        else if (lastY > box.bottom - EDGE) speed =  Math.min(12, Math.ceil((lastY - (box.bottom - EDGE)) / 3));
        else speed = 0;
        if (speed && !raf) raf = requestAnimationFrame(tick);
    }

    function finish(cancel) {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onCancel);
        cancelAnimationFrame(raf);
        raf = 0; speed = 0;

        const target = (cancel || currentImageCard !== card) ? from : to;

        // FIRST: where everything is right now (includes the drag offsets)
        const first = new Map(rows.map(r => [r, r.getBoundingClientRect()]));

        // drop all offsets instantly
        rows.forEach(r => { r.style.transition = "none"; r.style.translate = ""; });
        row.classList.remove("reordering");
        document.body.classList.remove("is-reordering");

        if (target !== from) {
            const list = card.data.checklist;
            const [moved] = list.splice(from, 1);
            list.splice(target, 0, moved);
            const others = rows.filter(r => r !== row);
            checklistItemsEl.insertBefore(row, others[target] || null);
            saveBoard();

            const id = moved.id;
            pushUndo(() => {
                const l = card.data.checklist;
                const i = l.findIndex(x => x.id === id);
                if (i !== -1) { const [it] = l.splice(i, 1); l.splice(from, 0, it); }
                if (currentImageCard === card) renderChecklist();
                saveBoard();
            });
        }

        void checklistItemsEl.offsetWidth;
        rows.forEach(r => { r.style.transition = ""; });

        // LAST + INVERT + PLAY: slide every row from where it was to where it is
        if (!prefersReducedMotion()) {
            for (const r of rows) {
                const dy = first.get(r).top - r.getBoundingClientRect().top;
                if (Math.abs(dy) < 1) continue;
                r.animate(
                    [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
                    { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
                );
            }
        }
    }

    const onUp = () => finish(false);
    const onCancel = () => finish(true);
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onCancel);
}

checklistItemsEl.addEventListener("click", function(e){
    const row = e.target.closest(".checklist-item");
    if (!row || !currentImageCard) return;

    const id = row.dataset.id;
    const items = currentImageCard.data.checklist;
    const item = items.find(i => i.id === id);
    if (!item) return;

    if (e.target.classList.contains("checklist-checkbox")){
        item.done = e.target.checked; // row stays in the DOM so the CSS transition can play
        update();
        saveBoard();
    } else if (e.target.closest(".checklist-item-del-btn")){
        const deletedItem = item;
        const deletedIndex = items.findIndex(i => i.id === id);
        const card = currentImageCard;
        card.data.checklist = items.filter(i => i.id !== id);
        renderChecklist();
        update();
        saveBoard();

        pushUndo(() => {
            card.data.checklist.splice(deletedIndex, 0, deletedItem);
            if (currentImageCard === card) {
                renderChecklist();
                update();
            }
            saveBoard();
        }, "Checklist item deleted");
    }
});

//INFO POPUP (slide carousel)
const infoBtn = document.getElementById("info-btn");
const infoBackdrop = document.getElementById("info-backdrop");
const infoCloseBtn = document.getElementById("info-close-btn");
const infoTrack = document.getElementById("info-track");
const infoSlides = infoTrack.querySelectorAll(".info-slide");
const infoDotsEl = document.getElementById("info-dots");
const infoPrevBtn = document.getElementById("info-prev");
const infoNextBtn = document.getElementById("info-next");
let infoIndex = 0;

infoSlides.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "info-dot";
    dot.setAttribute("aria-label", "Go to tip " + (i + 1));
    dot.addEventListener("click", () => goToInfoSlide(i));
    infoDotsEl.appendChild(dot);
});

function goToInfoSlide(i){
    infoIndex = Math.max(0, Math.min(infoSlides.length - 1, i));
    infoTrack.style.transform = "translateX(" + (-infoIndex * 100) + "%)";
    infoPrevBtn.disabled = infoIndex === 0;
    infoNextBtn.disabled = infoIndex === infoSlides.length - 1;
    Array.from(infoDotsEl.children).forEach((dot, n) => dot.classList.toggle("active", n === infoIndex));
    infoSlides.forEach((slide, n) => slide.setAttribute("aria-hidden", n !== infoIndex));
}

function openInfo(){
    goToInfoSlide(0); // reset while hidden so it doesn't visibly slide back
    infoBackdrop.classList.add("active");
}

function closeInfo(){
    infoBackdrop.classList.remove("active");
}

infoBtn.addEventListener("click", openInfo);
infoCloseBtn.addEventListener("click", closeInfo);
infoPrevBtn.addEventListener("click", () => goToInfoSlide(infoIndex - 1));
infoNextBtn.addEventListener("click", () => goToInfoSlide(infoIndex + 1));

infoBackdrop.addEventListener("click", (e) => {
    if (e.target === infoBackdrop) closeInfo();
});

document.addEventListener("keydown", (e) => {
    if (!infoBackdrop.classList.contains("active")) return;
    if (e.key === "ArrowRight") goToInfoSlide(infoIndex + 1);
    else if (e.key === "ArrowLeft") goToInfoSlide(infoIndex - 1);
    else if (e.key === "Escape") closeInfo();
});

document.getElementById("popup-close-btn").addEventListener("click", closePopup);

goToInfoSlide(0);