const STATE = {
    TITLED: "titled",
    DRAGGING: "dragging",
};

const NO_TITLE = "enter title..."
const NO_DESCRIPTION = "enter description"
const TITLE_CHAR_MAX = 2; //50
const DESCRIPTION_CHAR_MAX = 3; //200 
const CHECKLIST_LABEL_CHAR_MAX = 3;

const PROGRESS_TIERS = [
  { min: 0, max: 0, icon: "ti-rocket", messages: ["Ready when you are"] },
  { min: 1, max: 25, icon: "ti-rocket", messages: ["Getting started", "First steps", "Let's begin"] },
  { min: 26, max: 50, icon: "ti-flame", messages: ["On a roll", "Building momentum", "Nice pace"] },
  { min: 51, max: 75, icon: "ti-flame", messages: ["Halfway there", "Making great progress"] },
  { min: 76, max: 99, icon: "ti-star", messages: ["You've got it", "Almost there", "So close", "Final push"] },
  { min: 100, max: 100, icon: "ti-trophy", messages: ["All done", "Checklist complete"] }
];