// NOTIFICATION CENTER
const notificationCenter = document.getElementById("notification-center");
const NOTIFICATION_DURATION = 6000;
const ERROR_DURATION = 10000;

const NOTIFICATION_ICONS = {
    error:  "ti-alert-circle",   // red exclamation
    delete: "ti-trash",
    save: "ti-download",
};

const ALERT_TYPE = {
    ERROR: "error",
    DELETE: "delete",
}

function makeNotificationIcon(type){
    const icon = document.createElement("i");
    icon.classList.add("ti", NOTIFICATION_ICONS[type], "notification-icon");
    icon.setAttribute("aria-hidden", "true"); // decorative, the text carries the meaning
    return icon;
}

function dismiss(toast){
    if (!toast.isConnected) return;
    toast.classList.remove("visible");
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
}

export function showNotification(message,{onUndo = null, type = "delete" } = {}){
    const toast = document.createElement("div");
    toast.classList.add("notification");
    toast.appendChild(makeNotificationIcon(type)); 

    const text =  document.createElement("span");
    text.classList.add("notification-text");
    text.textContent = message;
    toast.appendChild(text);

    if (onUndo){
        const undoBtn = document.createElement("button");
        undoBtn.classList.add("notification-undo-btn");
        undoBtn.textContent = "Undo";

        undoBtn.addEventListener( "click", ()=> {
            onUndo();
            dismiss(toast);
        });
        toast.appendChild(undoBtn);
    }
    notificationCenter.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible")); // triggers CSS transition-in

    setTimeout(() => dismiss(toast), NOTIFICATION_DURATION);
    return () => dismiss(toast)
}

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
    close.addEventListener("click", () => dismiss(toast));
    toast.appendChild(close);

    notificationCenter.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible"));
    setTimeout(() => dismiss(toast), ERROR_DURATION);
}