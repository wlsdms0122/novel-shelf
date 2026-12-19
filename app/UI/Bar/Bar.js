import { element } from "../Element/Element.js";
import { icon } from "../Icon/Icon.js";

// The top bar of the shelf and a book's page, covering the status bar too: a back button, a title that shows once the large title scrolls away, and an action.
export class Bar {
  constructor() {
    this.back = element("a", { class: "back glass", "data-nav": "back", hidden: true });
    this.title = element("h1", { class: "bar-title" });
    this.action = element("div", { class: "bar-action" });
    this.node = element("header", { class: "bar" }, this.back, this.title, this.action);
  }

  // `back` is { href, label } or null; `action` is a node or null.
  set({ title, back, action, threshold }) {
    this.title.textContent = title;
    this.back.hidden = !back;
    if (back) {
      this.back.href = back.href;
      this.back.replaceChildren(icon("back"), element("span", {}, back.label));
    }
    this.action.replaceChildren(...(action ? [action] : []));
    this.threshold = threshold;
  }

  follow(scrollTop) {
    this.node.classList.toggle("solid", scrollTop > this.threshold);
  }
}
