import { undoById } from '../core/undo.js'

// NOTIFICATION CENTER
const notificationCenter = document.getElementById("notification-center");
const NOTIFICATION_DURATION = 6000;
const activeNotifications = new Map(); //undo ID -> toast element
// const CHECK_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

const NOTIFICATION_ICONS = {
    error:  "ti-alert-circle",   // red exclamation
    delete: "ti-trash",
    save: "ti-download",
};

function makeNotificationIcon(type){
    const icon = document.createElement("i");
    icon.classList.add("ti", NOTIFICATION_ICONS[type], "notification-icon");
    icon.setAttribute("aria-hidden", "true"); // decorative, the text carries the meaning
    return icon;
}

export function showNotification(message, undoId = null, type = "delete"){
    const toast = document.createElement("div");
    toast.classList.add("notification");
    toast.appendChild(makeNotificationIcon(type)); 

    const text =  document.createElement("span");
    text.classList.add("notification-text");
    text.textContent = message;
    toast.appendChild(text);

    if (undoId !== null){
        const undoBtn = document.createElement("button");
        undoBtn.classList.add("notification-undo-btn");
        undoBtn.textContent = "Undo";

        undoBtn.addEventListener( "click", ()=> {
            undoById(undoId);
            removeNotification(undoId);
        });
        toast.appendChild(undoBtn);
        activeNotifications.set(undoId, toast);
    }
    notificationCenter.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible")); // triggers CSS transition-in

    setTimeout(() => removeNotification(undoId, toast), NOTIFICATION_DURATION);
}

export function removeNotification(undoId, toastOverride = null){
    const toast = toastOverride || activeNotifications.get(undoId);
    if (!toast || !toast.isConnected) return;
    toast.classList.remove("visible");
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
    if (undoId !== null) activeNotifications.delete(undoId);
}

const ERROR_DURATION = 10000; // errors stay up longer so the advice can be read

export function showError(title, detail = ""){
    const toast = document.createElement("div");
    toast.classList.add("notification", "error");
    toast.setAttribute("role", "alert");

    const body = document.createElement("div");
    body.classList.add("notification-body");

    const text = document.createElement("span");
    text.classList.add("notification-text");
    text.textContent = title;
    body.appendChild(text);

    if (detail){
        const info = document.createElement("p");
        info.classList.add("notification-detail");
        info.textContent = detail;
        body.appendChild(info);
    }
    toast.appendChild(makeNotificationIcon("error"));  
    toast.appendChild(body);

    const close = document.createElement("button");
    close.classList.add("notification-close-btn");
    close.setAttribute("aria-label", "Dismiss");
    close.textContent = "×";
    close.addEventListener("click", () => removeNotification(null, toast));
    toast.appendChild(close);

    notificationCenter.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible"));
    setTimeout(() => removeNotification(null, toast), ERROR_DURATION);
}