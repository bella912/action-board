import { withLayoutAnimation, animateRemoval, clearDropPreview } from './layoutAnimations.js';
import { saveBoard } from '../core/persistence.js'
import { ImageCard } from './imageCard.js'
import { makeDraggable } from './drag.js'
import { pushUndo } from '../core/undo.js'

/*
    OWNS:
    - Image placement system
    - Column layout management
    - Drag/drop insertion logic
    
    Each column is now plain model object: { id, element, cards }.
    `element` is the DOM node (used only for layout queries like
    offsetHeight/getBoundingClientRect). `cards` is the ordered array of
    ImageCard instances — the authoritative source of truth for order and
    membership. DOM structure is kept in sync as a side effect of mutating
    `cards`, never the other way around.
*/
const MAX_COLUMN_HEIGHT = 1500; /*old:750*/
const MAX_COLUMNS = 8;

export class Board {
    constructor(BoardElement, initalColumns) {
        this.board = BoardElement;
        this.columns =  initalColumns;
        this.insertAtBack = true;
    }

    // ----------------------------
    // COLUMN MANAGEMENT
    // ----------------------------
    addNewColumn() {
        if (this.columns.length === MAX_COLUMNS){ return false; }

        const element = document.createElement("div");
        element.classList.add("column");
        const column = { id: this._makeColumnId(), element, cards: [] };

        if (this.insertAtBack){
            this.board.appendChild(element);
            this.columns.push(column);
        } else {
            this.board.prepend(element);
            this.columns.unshift(column);
        }

        this.insertAtBack = !this.insertAtBack;
        return column;
    }

        // Recreates an empty column at a specific index — used when undoing a
    // delete that removed the card's last-remaining column.
    insertRestoredColumn(index){
        const element = document.createElement("div");
        element.classList.add("column");
        const column = { id: this._makeColumnId(), element, cards: [] };

        this.columns.splice(index, 0, column);
        const nextColumn = this.columns[index + 1] || null;
        this.board.insertBefore(element, nextColumn ? nextColumn.element : null);

        return column;
    }

    _makeColumnId(){
        return "col-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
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
        column.element.remove();
    }

    removeColumnIfEmpty(column){
        if (column && column.cards.length === 0){
            this.removeColumn(column);
        }
    }

        // Finds which column model currently owns a given ImageCard.
    getColumnOf(card){
        return this.columns.find(col => col.cards.includes(card));
    }


    // ---------------------------
    // CARD OPERATIONS
    // ---------------------------
    deleteCard(card){
        const column = this.getColumnOf(card);
        if (!column) return;

        const columnIndex = this.columns.indexOf(column);
        const successorCard = column.cards[column.cards.indexOf(card) + 1] || null;
        const columnWillBeRemoved = column.cards.length === 1;

        this.removeCard(card);

        pushUndo(() => {
            if (columnWillBeRemoved) {
                const restoredColumn = this.insertRestoredColumn(columnIndex);
                this.insertCard(restoredColumn, card);
            } else {
                this.insertCard(column, card, successorCard);
            }
            saveBoard();
        }, "Image deleted");
    }

    placeImage(img, atPos = null){
        const card = this.createImageCard(img);
        if (!card) return null;
        if (atPos) {
            withLayoutAnimation(() => {
                clearDropPreview({ instant: true });
                this.dropCard(card, atPos.x, atPos.y);
            });
        } else {
            this.addCard(card);
        }
        return card;
    }

    // was addImage(img): now takes a card, since placeImage builds it
    addCard(card) {
        withLayoutAnimation(() => {
            let targetColumn = this.getShortestColumn();
            if (!targetColumn || this.isColumnFull(targetColumn)) {
                targetColumn = this.addNewColumn();
            }
            this.insertCard(targetColumn, card);
        });
        saveBoard();
        this.updateEmptyState();
    }

    createImageCard(img){
        if (!img) return;
        const card = new ImageCard(img, (c) => this.deleteCard(c) );
        makeDraggable(card, this);
        return card;
    }
    // Core insertion logic — keeps column.cards and the DOM in lockstep.
    insertCard(column, card, successorCard = null) {
        if (!column) return false;
        if (this.isColumnFull(column)) {
            const backupColumn = this.getShortestColumn();
            if (backupColumn){
                backupColumn.cards.push(card);
                backupColumn.element.appendChild(card.element);
                return true;
            }
            return false;
        }

        if (successorCard) {
            const idx = column.cards.indexOf(successorCard);
            column.cards.splice(idx === -1 ? column.cards.length : idx, 0, card);
            column.element.insertBefore(card.element, successorCard.element);
        } else {
            column.cards.push(card);
            column.element.appendChild(card.element);
        }
        this.updateEmptyState();
        return true  
    }

    // Handles drag/drop placement
    dropCard(card, mouseX, mouseY, originalColumn) {
        const result = withLayoutAnimation(() => {
            const targetColumn = this.getDropColumn(mouseX);
            const successorCard = this.getInsertionPointAtY(targetColumn, mouseY, card);

            if (originalColumn) {
                const idx = originalColumn.cards.indexOf(card);
                if (idx !== -1) originalColumn.cards.splice(idx, 1);
            }
            const inserted = this.insertCard(targetColumn, card, successorCard);

            if (originalColumn && originalColumn !== targetColumn) {
                this.removeColumnIfEmpty(originalColumn);
            }
            return inserted;
        }, { morph: card.element });

        saveBoard();
        this.updateEmptyState();
        return result;
    }

  
    // Removes a card and cleans up empty columns
    removeCard(card) {
        const column = this.getColumnOf(card);
        if (!column) return false;

        animateRemoval(card.element);
        withLayoutAnimation(() => {
            const idx = column.cards.indexOf(card);
            column.cards.splice(idx, 1);
            card.element.remove();
            this.removeColumnIfEmpty(column);
        });

        saveBoard();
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
        let shortestHeight = shortestColumn.element.offsetHeight;
        let shortestDist = Math.abs(0 - middle);

        for (let i = 1; i < n; i++) {
            const height = this.columns[i].element.offsetHeight;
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
        let closestColumn = null;
        let closestDistance = Infinity;

        for (const col of this.columns) {
            const rect = col.element.getBoundingClientRect();
            if (
                mouseX >= rect.left &&
                mouseX <= rect.right
            ) {
                return col;
            }

            const distance = Math.min(
                Math.abs(mouseX - rect.left),
                Math.abs(mouseX - rect.right)
            );
            if (distance < closestDistance) {
                closestColumn = col;
                closestDistance = distance;
            }
        }
        return closestColumn;
    }
    
    getInsertionPointAtY(column, mouseY, excludedCard = null){
        if (!column) return null;
        for (const card of column.cards) {
            if (card === excludedCard) continue;
            const rect = card.element.getBoundingClientRect();
            const childCenter = rect.top + rect.height / 2;
            if (mouseY < childCenter) {
                return card;
            }
        }
        return null;
    }

    getDropColumn(mouseX){
        if (this.columns.length === 0){ return this.addNewColumn(); }
        const firstRect = this.columns[0].element.getBoundingClientRect();
        const lastRect = this.columns[this.columns.length - 1].element.getBoundingClientRect();

        if (mouseX < firstRect.left) {
            return this.addLeftColumn();
        }
        if (mouseX > lastRect.right) {
            return this.addRightColumn();
        }

        return this.getColumnAtX(mouseX);
    }

    isColumnFull(column){
        return column.element.offsetHeight >= MAX_COLUMN_HEIGHT;
    }

    updateEmptyState(){
        const hasCards = this.columns.some(col => col.cards.length > 0);
        document.getElementById("empty-state").classList.toggle("visible", !hasCards)
    }
}
