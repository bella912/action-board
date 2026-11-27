// CHECKLIST MODEL  (js/board/checklist.js)
// Owns: one card's checklist data and the rules for changing it.
// Needs: nothing. No DOM, no modal, no saving.
// Exposes: the Checklist class. Every ImageCard creates one.
//
// Every method that changes the data calls `onChange` afterwards. The card
// passes in what that means (today: saveBoard), so this file never has to know.
// Items look like { id, text, done }, the same shape old saves already use.

export class Checklist {
    constructor(items = [], onChange = () => {}) {
        this.items = items;
        this.onChange = onChange;
    }

    // ---- reading ----
    get percent() {
        if (!this.items.length) return 0;
        const done = this.items.filter(i => i.done).length;
        return Math.round((done / this.items.length) * 100);
    }

    get(id) {
        return this.items.find(i => i.id === id) || null;
    }

    toData() {
        return this.items;
    }

    // ---- changing ----
    // Replaces everything without calling onChange. Used when restoring a save,
    // because restoring is reading data, not changing it.
    load(items) {
        this.items = items || [];
    }

    // Adds a step after `afterId`, or at the end. Returns the new item.
    add(afterId = null, text = "New item") {
        const item = {
            id: "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
            text,
            done: false,
        };
        const at = afterId ? this.items.findIndex(i => i.id === afterId) : -1;
        if (at === -1) this.items.push(item);
        else this.items.splice(at + 1, 0, item);
        this.onChange();
        return item;
    }

    // Returns { item, index } (what restore() needs for undo), or null.
    remove(id) {
        const index = this.items.findIndex(i => i.id === id);
        if (index === -1) return null;
        const [item] = this.items.splice(index, 1);
        this.onChange();
        return { item, index };
    }

    restore(item, index) {
        this.items.splice(index, 0, item);
        this.onChange();
    }

    toggle(id, done) {
        const item = this.get(id);
        if (!item) return;
        item.done = done;
        this.onChange();
    }

    setText(id, text) {
        const item = this.get(id);
        if (!item) return;
        item.text = text;
        this.onChange();
    }

    // Moves the step with this id to `toIndex`. Looked up by id so undo still
    // works after other changes have shifted the positions.
    move(id, toIndex) {
        const from = this.items.findIndex(i => i.id === id);
        if (from === -1) return;
        const [item] = this.items.splice(from, 1);
        this.items.splice(toIndex, 0, item);
        this.onChange();
    }
}