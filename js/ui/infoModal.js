// INFO MODAL (slide carousel)
const infoBtn = document.getElementById("info-btn");
const infoBackdrop = document.getElementById("info-backdrop");
const infoCloseBtn = document.getElementById("info-close-btn");
const infoTrack = document.getElementById("info-track");
const infoSlides = infoTrack.querySelectorAll(".info-slide");
const infoDotsEl = document.getElementById("info-dots");
const infoPrevBtn = document.getElementById("info-prev");
const infoNextBtn = document.getElementById("info-next");
let infoIndex = 0;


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

export function initInfoModal(){
    infoSlides.forEach((_, i) => { 
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "info-dot";
        dot.setAttribute("aria-label", "Go to tip " + (i + 1));
        dot.addEventListener("click", () => goToInfoSlide(i));
        infoDotsEl.appendChild(dot);
    });
    infoBtn.addEventListener("click", openInfo);
    infoCloseBtn.addEventListener("click", closeInfo);
    infoPrevBtn.addEventListener("click", () => goToInfoSlide(infoIndex - 1));
    infoNextBtn.addEventListener("click", () => goToInfoSlide(infoIndex + 1));
    infoBackdrop.addEventListener("click", (e) => { if (e.target === infoBackdrop) closeInfo(); });
    document.addEventListener("keydown",(e) => {
        if (!infoBackdrop.classList.contains("active")) return;
        if (e.key === "ArrowRight") goToInfoSlide(infoIndex + 1);
        else if (e.key === "ArrowLeft") goToInfoSlide(infoIndex - 1);
        else if (e.key === "Escape") closeInfo();
    });  
    goToInfoSlide(0);
}