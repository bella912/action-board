/*
    OWNS:
    - Image placement system
    - Column layout management
    - Drag/drop insertion logic
*/
const MAX_COLUMN_HEIGHT = 750;
const MAX_COLUMNS = 4;

class Board {
    constructor(BoardElement, initalColumns) {
        this.board = BoardElement;
        this.columns =  initalColumns;
        this.insertAtBack = true;
    }

    // ----------------------------
    // COLUMN MANAGEMENT
    // ----------------------------
    // Creates a new column and adds it to DOM + internal list
    addNewColumn() {
        if (this.columns.length === MAX_COLUMNS){ return false; }
        let newCol = document.createElement("div");
        newCol.classList.add("column"); 
        if (this.insertAtBack){
            this.board.appendChild(newCol);
            this.columns.push(newCol);
        } else {
            this.board.prepend(newCol);
            this.columns.unshift(newCol);
        }

        this.insertAtBack = !this.insertAtBack;
        return newCol;
    }
    
    addRightColumn(){
        this.insertAtBack = true;
        return this.addNewColumn();
    }

    addLeftColumn(){
        this.insertAtBack = false;
        return this.addNewColumn();
    }

    removeColumn(column){
        const index = this.columns.indexOf(column);

        if (index !== -1) {
            this.columns.splice(index, 1);
        }
        column.remove();
    }

    removeColumnIfEmpty(column){
        if (column && column.childElementCount === 0){
            this.removeColumn(column);
        }
    }

    // ---------------------------
    // CARD OPERATIONS
    // ---------------------------
    // Adds a brand new image card into the board
    addImage(img){
        const card = this.createImageCard(img);
        let targetColumn = this.getShortestColumn()
        if (!targetColumn || this.isColumnFull(targetColumn)){
            targetColumn = this.addNewColumn();
        }
        this.insertCard(targetColumn, card.element);
    }

    createImageCard(img){
        if (!img) return;
        const card = new ImageCard(img);
        makeDraggable(card, this);
        return card;
    }

     // Core insertion logic 
    insertCard(column, cardElement, successor = null) {
        if (!column) return false;
        if (this.isColumnFull(column)) {
            const backupColumn = this.getShortestColumn();
            if (backupColumn){
                backupColumn.appendChild(cardElement);
                return true;
            }
            return false;
        }

        if (successor) {
            column.insertBefore(cardElement, successor);
        } else {
            column.appendChild(cardElement);
        }
        return true;
    }

     // Handles drag/drop placement
    dropCard(cardElement, mouseX, mouseY, originalColumn) {
        console.log("Original:", originalColumn);
        const targetColumn = this.getDropColumn(mouseX);
        const successor = this.getInsertionPointAtY(targetColumn, mouseY);

        const result = this.insertCard(targetColumn, cardElement, successor);

        //console.log("Original children:", originalColumn.childElementCount); 
        //console.log("New children:", originalColumn.childElementCount);

        if (originalColumn && originalColumn !== targetColumn) {
            this.removeColumnIfEmpty(originalColumn);
        }

        return result;

    }

    // Removes a card and cleans up empty columns
    removeCard(card) {
        const column = card.parentElement;
        if (!column) return false;

        card.remove();
        this.removeColumnIfEmpty(column);

        return true;
    }

    // ----------------------------
    // COLUMN QUERIERS
    // ----------------------------

    //claude -- radial growth
    getShortestColumn() {
        if (!this.columns.length){ return this.addNewColumn(); }
        const n = this.columns.length;
        const middle = (n - 1) / 2; // works for both even and odd counts

        let shortestColumn = this.columns[0];
        let shortestHeight = shortestColumn.offsetHeight;
        let shortestDist = Math.abs(0 - middle);

        for (let i = 1; i < n; i++) {
            const height = this.columns[i].offsetHeight;
            const dist = Math.abs(i - middle);

            if (
                height < shortestHeight ||
                (height === shortestHeight && dist < shortestDist)
            ) {
                shortestColumn = this.columns[i];
                shortestHeight = height;
                shortestDist = dist;
            }
        }

        return shortestColumn;
    }

    getColumnAtX(mouseX){
        for (const col of this.columns) {
            const rect = col.getBoundingClientRect();
            if (
                mouseX >= rect.left &&
                mouseX <= rect.right
            ) {
                return col;
            }
        }
    }
    
    getInsertionPointAtY(column, mouseY){
        if (!column) return false;
        const children = Array.from(column.children);
        console.log("mouseY:", mouseY);
        console.log(column.children.length);
        for (const child of children) {
            const rect = child.getBoundingClientRect();
            const childCenter = rect.top + rect.height / 2;
            console.log(childCenter);
            if (mouseY < childCenter) {
                console.log("Insert before", child);
                return child;
            }
        }
        return null;
    }

    getDropColumn(mouseX){
        if (this.columns.length === 0){ return this.addNewColumn(); }
        const firstRect = this.columns[0].getBoundingClientRect();
        const lastRect = this.columns[this.columns.length - 1].getBoundingClientRect();

        if (mouseX < firstRect.left) {
            return this.addLeftColumn();
        }
        if (mouseX > lastRect.right) {
            return this.addRightColumn();
        }

        return this.getColumnAtX(mouseX);
    }

    isColumnFull(column){
        return column.offsetHeight >= MAX_COLUMN_HEIGHT;
    }
}
