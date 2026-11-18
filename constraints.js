const STATE = {
    TITLED: "titled",
    DRAGGING: "dragging",
};

const NO_TITLE = "What's this goal..."
const NO_DESCRIPTION = "why this goal..."
// TEXT LIMITS (in lines). Every editor and every display clamp reads these.
const TITLE_MAX_LINES = 3;          // card overlay title + popup title
const DESCRIPTION_MAX_LINES = 4;    // popup description
const CHECKLIST_MAX_LINES = 3;      // one checklist step

// Hand the same numbers to the CSS line clamps (see styles.css)
const rootStyle = document.documentElement.style;
rootStyle.setProperty("--overlay-text-lines", TITLE_MAX_LINES);
rootStyle.setProperty("--title-max-lines", TITLE_MAX_LINES);
rootStyle.setProperty("--description-max-lines", DESCRIPTION_MAX_LINES);
rootStyle.setProperty("--checklist-max-lines", CHECKLIST_MAX_LINES);

const PROGRESS_TIERS = [
  { min: 0, max: 0, icon: "ti-rocket", messages: ["Ready when you are"] },
  { min: 1, max: 25, icon: "ti-rocket", messages: ["Getting started", "First steps", "Let's begin"] },
  { min: 26, max: 50, icon: "ti-flame", messages: ["On a roll", "Building momentum", "Nice pace"] },
  { min: 51, max: 75, icon: "ti-flame", messages: ["Halfway there", "Making great progress"] },
  { min: 76, max: 99, icon: "ti-star", messages: ["You've got it", "Almost there", "So close", "Final push"] },
  { min: 100, max: 100, icon: "ti-trophy", messages: ["All done", "Checklist complete"] }
];

// Hosts that don't send CORS headers: never try to read pixels directly.
const NO_CORS_HOSTS = /(^|\.)pinimg\.com$/i;
function needsProxy(url){
    try { return NO_CORS_HOSTS.test(new URL(url).hostname); }
    catch { return false; }
}