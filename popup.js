const popupBackdrop = document.getElementById("popup-backdrop");
const popupContent = document.getElementById("popup-content");
const popupTitle = document.getElementById("popup-title");
const popupDescription = document.getElementById("popup-description");
const popupHeader = document.getElementById("popup-checklist-header");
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

let currentTier = null;
let currentImageCard = null;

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
popupText = document.getElementById("popup-text");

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

function applyPopupAura(card){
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

function openPopup(imageCard){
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