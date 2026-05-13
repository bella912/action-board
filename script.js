const board = document.getElementById("board");
const addButton = document.getElementById("add-button");
const column1 = document.getElementById("column-1");
const column2 = document.getElementById("column-2");
const column3 = document.getElementById("column-3");
const column4 = document.getElementById("column-4");
const columns = [column1, column2, column3, column4];


addButton.addEventListener("mousedown", ()=> {
    let URL = prompt("Enter image URL: "); //TODO: handle invalid image URLs
    let wrapper = document.createElement("div")
    wrapper.classList.add("img-wrapper");
    let image = document.createElement("img")
    image.classList.add("board-image");
    image.src = URL;
    image.onload = () => formatImage(image);
    wrapper.appendChild(image);
    placeImage(wrapper)

})

function placeImage(imgWrapper){
    //selects column with fewest images
    let targetColumn = column1;
    for (const col of columns){
        if (col.childElementCount < targetColumn.childElementCount){ 
            targetColumn = col;
        }
    }
    targetColumn.appendChild(imgWrapper);
}

function formatImage(image){
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    const ratio = w/h;

    if (ratio >= 1.2){
        image.style.height = '140px'; //horizontal

    } else if (ratio <= 1.2){
        image.style.height = '220px'; //vertical

    } else {
        image.style.height = '180px' //sqaure

    }
}

