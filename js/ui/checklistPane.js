import { CHECKLIST_MAX_LINES, PROGRESS_TIERS } from "../core/config.js";
import { prefersReducedMotion } from "../board/layoutAnimations.js";
import { pushUndo } from "../core/undo.js";
import { enableLiveEditing } from "../util/liveEdit.js";

const checklistItemsEl = document.getElementById("checklist-items");
const iconEl = document.getElementById("checklist-icon");
const headerTextEl = document.getElementById("header-text");
const progressBarEl = document.querySelector(".progress-bar");
const progressFillEl = document.querySelector(".progress-fill");
const percentEl = document.getElementById("checklist-percent");
const headerContentEl = document.querySelector(".header-content");
const addBtn = document.getElementById("checklist-add-btn");

const DELETE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
const HANDLE_ICON = '<svg viewBox="0 0 12 12" fill="currentColor"><circle cx="3.5" cy="3.5" r="1.4"/><circle cx="8.5" cy="3.5" r="1.4"/><circle cx="3.5" cy="8.5" r="1.4"/><circle cx="8.5" cy="8.5" r="1.4"/></svg>';

let activeCard = null;
let currentTier = null;

export function openChecklistPane(card){
    activeCard = card;
    currentTier = null;
    renderChecklist();
    update();
}

export function closeChecklistPane(){
    activeCard = null;
}

function getTierForProgress(percent){
    return PROGRESS_TIERS.find(t => percent >= t.min && percent <= t.max) || PROGRESS_TIERS[0];
}

function pickRandom(arr){
    return arr[Math.floor(Math.random() * arr.length)];
}

function renderHeader(percent){
    const tier = getTierForProgress(percent);
    if (tier !== currentTier) {
        if (currentTier === null) {
            currentTier = tier;
            headerTextEl.textContent = pickRandom(tier.messages);
            iconEl.className = "ti " + tier.icon;
            return;
        }

        headerContentEl.classList.add("flipping");

        setTimeout(() => {
            currentTier = tier;
            headerTextEl.textContent = pickRandom(tier.messages);
            iconEl.className = "ti " + tier.icon;
        }, 200);

        setTimeout(() => {
            headerContentEl.classList.remove("flipping");
        }, 400);
    }
}

function renderProgressBar(percent){
    progressFillEl.style.width = percent + "%";
    progressBarEl.setAttribute("aria-valuenow", percent);
    percentEl.textContent = percent + "%";
}

function update(){
    const percentComplete = activeCard?.checklist.percent ?? 0;
    renderHeader(percentComplete);
    renderProgressBar(percentComplete);
}

function addChecklistItem(afterId = null){
    const checklist = activeCard?.checklist;
    if (!checklist) return;

    const newItem = checklist.add(afterId);
    const row = buildItemElement(newItem, checklist);
    const afterRow = afterId ? checklistItemsEl.querySelector(`.checklist-item[data-id="${afterId}"]`) : null;
    checklistItemsEl.insertBefore(row, afterRow ? afterRow.nextSibling : null);

    update();
    row.querySelector(".checklist-item-name")._startEditing();
}

function buildItemElement(item, checklist){
    const id = item.id;

    const itemElement = document.createElement("div");
    itemElement.classList.add("checklist-item");
    itemElement.dataset.id = id;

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
        saveOnEnter: true,
        onEnter: () => { if (checklist.get(id)?.text.trim()) addChecklistItem(id); },
        onSave: (val) => checklist.setText(id, val)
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
    const checklist = activeCard?.checklist;
    if (!checklist) return;
    for (const item of checklist.items){
        checklistItemsEl.appendChild(buildItemElement(item, checklist));
    }
}

function onItemClick(e){
    const row = e.target.closest(".checklist-item");
    const checklist = activeCard?.checklist;
    if (!row || !checklist) return;

    const id = row.dataset.id;

    if (e.target.classList.contains("checklist-checkbox")){
        checklist.toggle(id, e.target.checked);
        update();
    } else if (e.target.closest(".checklist-item-del-btn")){
        const removed = checklist.remove(id);
        if (!removed) return;
        const card = activeCard;
        renderChecklist();
        update();

        pushUndo(() => {
            checklist.restore(removed.item, removed.index);
            if (activeCard === card) {
                renderChecklist();
                update();
            }
        }, "Checklist item deleted");
    }
}

function onItemPointerDown(e) {
    const handle = e.target.closest(".checklist-item-handle");
    if (!handle || e.button !== 0 || !activeCard) return;
    startReorder(e, handle, handle.closest(".checklist-item"));
}

function startReorder(e, handle, row){
    if (document.activeElement?.matches?.("textarea")) document.activeElement.blur();

    const card = activeCard;
    const checklist = card.checklist;
    const rows = [...checklistItemsEl.children];
    const from = rows.indexOf(row);
    if (from === -1 || rows.length < 2) return;

    const gap = parseFloat(getComputedStyle(checklistItemsEl).rowGap) || 0;
    const mids = rows.map(r => r.offsetTop + r.offsetHeight / 2);
    const shiftBy = row.offsetHeight + gap;
    const startY = e.clientY;
    const startScroll = checklistItemsEl.scrollTop;
    let lastY = e.clientY, to = from, speed = 0, raf = 0;

    handle.setPointerCapture(e.pointerId);
    row.classList.add("reordering");
    document.body.classList.add("is-reordering");

    function layout(){
        const dy = (lastY - startY) + (checklistItemsEl.scrollTop - startScroll);
        row.style.translate = `0 ${dy}px`;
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

    function tick(){
        if (!speed) { raf = 0; return; }
        checklistItemsEl.scrollTop += speed;
        layout();
        raf = requestAnimationFrame(tick);
    }

    function onMove(ev){
        lastY = ev.clientY;
        layout();
        const box = checklistItemsEl.getBoundingClientRect();
        const EDGE = 30;
        if (lastY < box.top + EDGE)         speed = -Math.min(12, Math.ceil((box.top + EDGE - lastY) / 3));
        else if (lastY > box.bottom - EDGE) speed =  Math.min(12, Math.ceil((lastY - (box.bottom - EDGE)) / 3));
        else speed = 0;
        if (speed && !raf) raf = requestAnimationFrame(tick);
    }

    function finish(cancel){
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onCancel);
        cancelAnimationFrame(raf);
        raf = 0; speed = 0;

        const target = (cancel || activeCard !== card) ? from : to;
        const first = new Map(rows.map(r => [r, r.getBoundingClientRect()]));

        rows.forEach(r => { r.style.transition = "none"; r.style.translate = ""; });
        row.classList.remove("reordering");
        document.body.classList.remove("is-reordering");

        if (target !== from) {
            const id = row.dataset.id;
            checklist.move(id, target);
            const others = rows.filter(r => r !== row);
            checklistItemsEl.insertBefore(row, others[target] || null);

            pushUndo(() => {
                checklist.move(id, from);
                if (activeCard === card) renderChecklist();
            });
        }

        void checklistItemsEl.offsetWidth;
        rows.forEach(r => { r.style.transition = ""; });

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

export function initChecklistPane(){
    headerTextEl.textContent = "Getting Started";
    addBtn.addEventListener("click", () => addChecklistItem());
    checklistItemsEl.addEventListener("click", onItemClick);
    checklistItemsEl.addEventListener("pointerdown", onItemPointerDown);
}