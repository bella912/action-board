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

let checklistItems = [
  { id: "item-1", text: "Get a library card", done: false },
  { id: "item-2", text: "Return the book", done: true },
  { id: "item-3", text: "Explore the map", done: false }
];
let currentTier = null;


let currentImageCard;
headerTextEl.textContent = "Getting Started";

addBtn.addEventListener("click", function(e) {
    var newItem = { id: "item-" + Date.now(), text: "New item", done: false };
    console.log(newItem);
    checklistItems.push(newItem);
    renderChecklist();
    update();

    const newRow = checklistEl.querySelector(`.checklist-item[data-id="${newItem.id}"]`);
    const newLabel = newRow?.querySelector(".checklist-item-name");
    if (newLabel) newLabel.click(); // reuses the existing click->startEditing wiring
    return;

    return;
})

function openPopup(imageCard){
    currentImageCard = imageCard;
    imageCard.setState("titling");
    popupImg.src = imageCard.element.querySelector("img").src;
    popupTitle.textContent = imageCard.getTitle() || "";
    popupDescription.textContent = imageCard.getDescription();
    popupBackdrop.classList.add("active");
    //enableLiveEditing(popupTitle, TITLE_CHAR_MAX);
    //enableLiveEditing(popupDescription, DESCRIPTION_CHAR_MAX);
    enableLiveEditing(popupTitle, { maxLines: 2, emptyText: NO_TITLE, onSave: (val) => currentImageCard.setTitle(val) });
    enableLiveEditing(popupDescription, { maxLines: 4, emptyText: NO_DESCRIPTION, onSave: (val) => currentImageCard.setDescription(val) });
    orienatePopupCard(imageCard);
    checklistItems = imageCard.checklist;
    currentTier = null;
    renderChecklist();
    update();
    // const buttonItem = buildAddBtn();
    // checklistEl.appendChild(buttonItem);
}

function closePopup(){
    if (!currentImageCard) return; //?
    if (popupTitle.textContent != NO_TITLE) {
        const newTitle = popupTitle.textContent;
        currentImageCard.setState("titled");
        currentImageCard.setTitle(popupTitle.textContent);
    }
    currentImageCard.setDescription(popupDescription.textContent);
    currentImageCard.checklist = checklistItems;
    popupBackdrop.classList.remove("active");
    popupTitle.textContent = "";
    currentImageCard = null;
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
  if (checklistItems.length === 0) return 0;
  var doneCount = checklistItems.filter(function(i){ return i.done; }).length;
  return Math.round((doneCount / checklistItems.length) * 100);
}

function renderHeader(percent){
    const tier = getTierForProgress(percent);
    if (tier !== currentTier){
        currentTier = tier;
        headerTextEl.textContent = pickRandom(tier.messages)
        iconEl.className = "ti " + tier.icon;
    }
}

function renderProgressBar(percent){
    progressFillEl.style.width = percent + "%";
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

    const label = document.createElement("span");
    label.classList.add("checklist-item-name");
    label.textContent = item.text;
    enableLiveEditing(label,{maxLines:3, onSave:(val)=>{item.text = val;}});

    label.addEventListener("blur", () => { //saves edits made to checklist label
        item.text = label.textContent;
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.classList.add("checklist-item-del-btn");
    deleteBtn.textContent = "x";

    itemElement.appendChild(checkbox);
    itemElement.appendChild(label);
    itemElement.appendChild(deleteBtn);

    return itemElement;
}

function renderChecklist(){
    checklistItemsEl.innerHTML = "";
    for (const item of checklistItems){
        const itemElement = buildItemElement(item);
        checklistItemsEl.appendChild(itemElement);
    } 
}

checklistItemsEl.addEventListener("click", function(e){
  var row = e.target.closest(".checklist-item");

//   if (e.target.id === "checklist-add-btn" || e.target.closest("#checklist-add-btn")){
//     var newItem = { id: "item-" + Date.now(), text: "New item", done: false };
//     console.log(newItem);
//     checklistItems.push(newItem);
//     renderChecklist();
//     update();
//     return;
//   }

  if (!row) return;
  var id = row.dataset.id;
  var item = checklistItems.find(function(i){ return i.id === id; });
  if (!item) return;

  if (e.target.classList.contains("checklist-checkbox")){
    item.done = e.target.checked;
    renderChecklist();
    update();
  } else if (e.target.closest(".checklist-item-del-btn")){
    const deletedItem = item;
    const deletedIndex = checklistItems.findIndex(i => i.id === id);
    checklistItems = checklistItems.filter(function(i){ return i.id !== id; });
    renderChecklist();
    update();

    pushUndo(() => {
        checklistItems.splice(deletedIndex, 0, deletedItem);
        renderChecklist();
        update();
    })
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