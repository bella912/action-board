export const NO_TITLE = "What's this goal..."
export const NO_DESCRIPTION = "why this goal..."
// TEXT LIMITS (in lines). Every editor and every display clamp reads these.
export const TITLE_MAX_LINES = 3;          // card overlay title + popup title
export const DESCRIPTION_MAX_LINES = 4;    // popup description
export const CHECKLIST_MAX_LINES = 3;      // one checklist step

// Hand the same numbers to the CSS line clamps (see styles.css)
export const rootStyle = document.documentElement.style;
rootStyle.setProperty("--overlay-text-lines", TITLE_MAX_LINES);
rootStyle.setProperty("--title-max-lines", TITLE_MAX_LINES);
rootStyle.setProperty("--description-max-lines", DESCRIPTION_MAX_LINES);
rootStyle.setProperty("--checklist-max-lines", CHECKLIST_MAX_LINES);

export const PROGRESS_TIERS = [
  { min: 0, max: 0, icon: "ti-rocket", messages: ["Ready when you are"] },
  { min: 1, max: 25, icon: "ti-rocket", messages: ["Getting started", "First steps", "Let's begin"] },
  { min: 26, max: 50, icon: "ti-flame", messages: ["On a roll", "Building momentum", "Nice pace"] },
  { min: 51, max: 75, icon: "ti-flame", messages: ["Halfway there", "Making great progress"] },
  { min: 76, max: 99, icon: "ti-star", messages: ["You've got it", "Almost there", "So close", "Final push"] },
  { min: 100, max: 100, icon: "ti-trophy", messages: ["All done", "Checklist complete"] }
];

// Hosts that don't send CORS headers: never try to read pixels directly.
export const NO_CORS_HOSTS = /(^|\.)pinimg\.com$/i;
export function needsProxy(url){
    try { return NO_CORS_HOSTS.test(new URL(url).hostname); }
    catch { return false; }
}

// all user-facing error wording
export const IMAGE_ERRORS = {
    offline:     { title: "You appear to be offline", detail: "Check your connection and try again." },
    timeout:     { title: "The image took too long to load", detail: "The site may be slow. Try again." },
    notFound: { title: "The site couldn't find that image", detail: "Download it from the page and drag the file in." },
    forbidden:   { title: "The site refused to share that image", detail: "Download it from the page and drag the file in." },
    rateLimited: { title: "That site is busy", detail: "Wait a minute and try again." },
    serverError: { title: "The image's server is having problems", detail: "Try again in a few minutes." },
    notAnImage:  { title: "That link might not be an image", detail: "Use “Copy image address”, or Download the image and drag the file in." },
    blocked:     { title: "That image couldn't be loaded", detail: "The site may be blocking other sites from using it. Try again, or download and drag the image in." },
    unreadable:  { title: "That image couldn't be read", detail: "It may be corrupted. Try another image." },
    notDroppable: {title: "Nothing droppable was found", detail: "Try dragging the image itself, or download and drag the file in."}
};