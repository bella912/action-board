export const NO_TITLE = "What's this goal..."
export const NO_DESCRIPTION = "why this goal..."
// TEXT LIMITS (in lines). Every editor and every display clamp reads these.
export const TITLE_MAX_LINES = 3;          // card overlay title + modal title
export const DESCRIPTION_MAX_LINES = 4;    // modal description
export const CHECKLIST_MAX_LINES = 3;      // one checklist step

export const PROGRESS_TIERS = [
  { min: 0, max: 0, icon: "ti-rocket", messages: ["Ready to Roll", "Ready, Set, Go", "Let's Begin"] },
  { min: 1, max: 25, icon: "ti-rocket", messages: ["Getting Started", "First steps"] },
  { min: 26, max: 50, icon: "ti-flame", messages: ["On a Roll", "Building Momentum", "Nice Pace"] },
  { min: 51, max: 75, icon: "ti-flame", messages: ["Halfway There", "Making Great Progress"] },
  { min: 76, max: 99, icon: "ti-star", messages: ["You've Got It", "Almost There", "So Close", "Final Push"] },
  { min: 100, max: 100, icon: "ti-trophy", messages: ["All Done", "Checklist Complete"] }
];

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