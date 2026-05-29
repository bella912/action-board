const titlingBackdrop = document.getElementById("titling-backdrop");
const titlingImg = document.getElementById("titling-img");
const titlingInput = document.getElementById("titling-input");
const titlingPreviewText = document.getElementById("titling-preview-text");
let currentImageCard;

function openPopup(imageCard){
    currentImageCard = imageCard;
    imageCard.setState("titling");
    titlingImg.src = imageCard.element.querySelector("img").src;
    titlingInput.value  = imageCard.getTitle() || "";
    titlingPreviewText.textContent = imageCard.getTitle() || "";
    titlingBackdrop.classList.add("active");
    titlingInput.focus();
}

function closePopup(save){
    if (!currentImageCard) return; //?
    if (save) {
        const title = titlingInput.value.trim();
        currentImageCard.setState("titled");
        currentImageCard.setTitle(title);
        if (currentImageCard.title){
            currentImageCard.setState("titled");
        } else {
            currentImageCard.setState("fresh")
        }
    }

    titlingBackdrop.classList.remove("active");
    titlingInput.value = "";
    titlingPreviewText.textContent = "";
    currentImageCard = null;
}

titlingInput.addEventListener("input", () => {
    titlingPreviewText.textContent =
        titlingInput.value;
});

titlingInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        console.log("entered");
        closePopup(true);
    }

    if (e.key === "Escape") {
        console.log("escaped");
        closePopup(false);
    }
});

titlingBackdrop.addEventListener("click", (e) => {
    if (e.target === titlingBackdrop) {
        closePopup(false);
    }
});