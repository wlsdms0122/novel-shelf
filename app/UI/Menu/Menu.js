import { element } from "../Element/Element.js";

const gap = 10;
const inset = 12;

// A small row of actions floating by what they act on. A tap outside closes it.
export class Menu {
  constructor({ label, onClose = () => {} }) {
    this.onClose = onClose;
    this.panel = element("div", { class: "menu glass", role: "menu", "aria-label": label });
    this.node = element("div", { class: "menu-layer", hidden: true, onclick: () => this.close() }, this.panel);
  }

  get isOpen() {
    return !this.node.hidden;
  }

  // Shows `items`, each { label, run }, above `target` inside `bounds`, below it when there is no room, or over it. Both are rects on screen.
  open(items, target, bounds) {
    this.panel.replaceChildren(...items.map(({ label, run }) =>
      element("button", { type: "button", class: "menu-item", role: "menuitem", onclick: (event) => { event.stopPropagation(); this.close(); run(); } }, label)));
    this.node.hidden = false;
    const { offsetWidth: width, offsetHeight: height } = this.panel;
    const above = target.top - gap - height;
    const below = target.bottom + gap;
    const top = above >= bounds.top ? above : below + height <= bounds.bottom ? below : (bounds.top + bounds.bottom - height) / 2;
    const left = Math.min(bounds.right - inset - width, Math.max(bounds.left + inset, (target.left + target.right - width) / 2));
    Object.assign(this.panel.style, { top: `${top}px`, left: `${left}px` });
  }

  close() {
    if (!this.isOpen) return;
    this.node.hidden = true;
    this.onClose();
  }
}
