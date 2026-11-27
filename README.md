### File Hierarchy

```

/docs
    ARCHITECURE.md
/css
    styles.css
/js
    /board_
        board.js
        checklist.js
        drag.js
        imageCard.js   
        layoutAnimations.js
        zoomPan
    /core
        config.js
        imageImporter.js
        main.js
        persistence.js
        undo.js
    /ui
        notfications.js
        infoModal.js
        cardModal.js
        checklistView.js
        tooltip.js
    /util
        liveEdit.js
        aura.js
        imageLoader.js

index.html
README.md
```

### Dependencies

Run: `npx eslint js/`

Generate the current labeled dependency graph from the project root:
```powershell
npx depcruise js --no-config --include-only "^js" --output-type json --output-to dev\deps\deps.json
node .\dev\deps\build-mermaid.mjs
```
The labeled graph is written to `dev\deps\deps_labeled.mmd`; the older graphs in `dev\deps` are kept as references.

