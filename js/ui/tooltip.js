const TIP_DELAY = 700;
const TIP_GAP = 8;
let tipTimer, tipEl = null;
let pressed = false;
const seenOnce = new Set(JSON.parse(localStorage.getItem("tips-seen") || "[]"));

function showTip(el){
    const once = el.dataset.tipOnce;
    if (once && seenOnce.has(once)) return;

    tipEl.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect();
    const t = tipEl.getBoundingClientRect();
    const top = el.dataset.tipPos === "top" ? r.top - t.height - TIP_GAP : r.bottom + TIP_GAP;
    const left = r.left + r.width / 2 - t.width / 2;
    tipEl.style.transform = `translate(${Math.max(8, Math.min(left, innerWidth - t.width - 8))}px, ${Math.max(8, top)}px)`;
    tipEl.classList.add("visible");

    if (once) { seenOnce.add(once); localStorage.setItem("tips-seen", JSON.stringify([...seenOnce])); }
}

function hideTip(){
    clearTimeout(tipTimer);
    tipEl.classList.remove("visible");
}

export function initTooltips(){
    tipEl = document.createElement("div");
    tipEl.id = "tip";
    document.body.appendChild(tipEl);
    document.addEventListener("mouseover", (e) => { 
        const el = e.target.closest?.("[data-tip]");
        hideTip();
        if (el && !pressed) tipTimer = setTimeout(() => showTip(el), TIP_DELAY);
    });
    document.addEventListener("mouseout",  (e) => { if (!e.relatedTarget) hideTip(); });
    document.addEventListener("mousedown", () => { pressed = true; hideTip(); });
    document.addEventListener("mouseup",   () => { pressed = false; });
}