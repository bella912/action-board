const popupBackdrop = document.getElementById("popup-backdrop");
const popupContent = document.getElementById("popup-content");
const popupTitle = document.getElementById("popup-title");
const popupDescription = document.getElementById("popup-description");
const popupHeader = document.getElementById("popup-checklist-header");
const popupImgCard = document.getElementById("popup-img-card");
const popupImg = document.getElementById("popup-img");

let currentImageCard;
popupHeader.textContent = "Getting Started";

function openPopup(imageCard){
    currentImageCard = imageCard;
    imageCard.setState("titling");
    popupImg.src = imageCard.element.querySelector("img").src;
    popupTitle.textContent = imageCard.getTitle() || "";
    popupDescription.textContent = imageCard.getDescription();
    popupBackdrop.classList.add("active");
    enableLiveEditing(popupTitle, TITLE_CHAR_MAX);
    enableLiveEditing(popupDescription, DESCRIPTION_CHAR_MAX);
}

function closePopup(){
    if (!currentImageCard) return; //?
    if (popupTitle.textContent != NO_TITLE) {
        const newTitle = popupTitle.textContent;
        currentImageCard.setState("titled");
        currentImageCard.setTitle(popupTitle.textContent);
    }
    currentImageCard.setDescription(popupDescription.textContent);
    popupBackdrop.classList.remove("active");
    popupTitle.textContent = "";
    currentImageCard = null;
}

// titlingInput.addEventListener("input", () => {
//     titlingPreviewText.textContent =
//         titlingInput.value;
// });

// titlingInput.addEventListener("keydown", (e) => {
//     if (e.key === "Enter") {
//         console.log("entered");
//         closePopup(true);
//     }

//     if (e.key === "Escape") {
//         console.log("escaped");
//         closePopup(false);
//     }
//});

popupBackdrop.addEventListener("click", (e) => {
    if (e.target === popupBackdrop) {
        closePopup();
    }
});