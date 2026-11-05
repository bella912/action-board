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

headerTextEl.textContent = "Getting Started";

enableLiveEditing(popupTitle, {
    maxLines: 10, /*glicthing out */
    emptyText: NO_TITLE,
    onSave: (val) => {
        if (!currentImageCard) return;
        currentImageCard.setTitle(val);
        popupTitle.classList.toggle("is-placeholder", val === NO_TITLE);
        if (val !== NO_TITLE) currentImageCard.setState("titled");
        saveBoard();
    }
});

enableLiveEditing(popupDescription, {
    maxLines: 30,
    emptyText: NO_DESCRIPTION,
    onSave: (val) => {
        if (!currentImageCard) return;
        currentImageCard.setDescription(val);
        popupDescription.classList.toggle("is-placeholder", val === NO_DESCRIPTION);
        saveBoard();
    }
});

addBtn.addEventListener("click", function(e) {
    if (!currentImageCard) return;

    const newItem = { id: "item-" + Date.now(), text: "New item", done: false };
    currentImageCard.data.checklist.push(newItem);
    renderChecklist();
    update();
    saveBoard();

    const newRow = checklistEl.querySelector(`.checklist-item[data-id="${newItem.id}"]`);
    const newLabel = newRow?.querySelector(".checklist-item-name");
    if (newLabel) newLabel.click();
});


function openPopup(imageCard){
    currentImageCard = imageCard;
    imageCard.setState("titling");
    popupImg.src = imageCard.element.querySelector("img").src;

    const aura = imageCard.data.aura;
    if (aura) {
        popupImgCard.style.setProperty("--aura-a", aura[0]);
        popupImgCard.style.setProperty("--aura-b", aura[1]);
    } else {
        popupImgCard.style.removeProperty("--aura-a");
        popupImgCard.style.removeProperty("--aura-b");
    }

    popupTitle.textContent = imageCard.getTitle() || "";
    popupDescription.textContent = imageCard.getDescription();
    // empty title/description get a dimmer "fill me in" style (see styles.css)
    popupTitle.classList.toggle("is-placeholder", popupTitle.textContent === NO_TITLE);
    popupDescription.classList.toggle("is-placeholder", popupDescription.textContent === NO_DESCRIPTION);
    popupBackdrop.classList.add("active");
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
    checkbox.setAttribute("aria-label", "Mark step done");

    const label = document.createElement("span");
    label.classList.add("checklist-item-name");
    label.textContent = item.text;
    enableLiveEditing(label, { maxLines: 3, onSave: (val) => { item.text = val; saveBoard(); } });

    const deleteBtn = document.createElement("button");
    deleteBtn.classList.add("checklist-item-del-btn");
    deleteBtn.innerHTML = DELETE_ICON;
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

//INFO POPUP
const infoBtn = document.getElementById("info-btn");
const infoBackdrop = document.getElementById("info-backdrop");
const infoCloseBtn = document.getElementById("info-close-btn");

infoBtn.addEventListener("click", () => infoBackdrop.classList.add("active"));
infoCloseBtn.addEventListener("click", () => infoBackdrop.classList.remove("active"));
// infoBackdrop.addEventListener("blur", () => infoBackdrop.classList.remove("active"));

infoBackdrop.addEventListener("click", (e) => {
    if (e.target === infoBackdrop) infoBackdrop.classList.remove("active");
});


// popupImgCard.addEventListener("mousemove", (e) => {
//     const r = popupImgCard.getBoundingClientRect();
//     const x = ((e.clientX - r.left) / r.width) * 100;
//     const y = ((e.clientY - r.top) / r.height) * 100;
//     popupImg.style.transformOrigin = `${x}% ${y}%`;
// });
// popupImgCard.addEventListener("mouseleave", () => {
//     popupImg.style.transformOrigin = "center";
// });