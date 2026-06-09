// OWNS
//  -- creating imageCards
//  -- placing imageCards into columns
//  -- choosing shortest column


function addImageToBoard(img, appData){
    if (!img) return;
    const card = new ImageCard(img, appData);
    card.setState("fresh")
    placeInShortestColumn(card.element, appData.columns);
}

function placeInShortestColumn(element, columns){
    let targetColumn = columns[0];
    for (let i = 0; i < columns.length; i++) {
        if (columns[i].childElementCount < targetColumn.childElementCount) {
          targetColumn = columns[i];
        }
    }
    targetColumn.appendChild(element);
}

