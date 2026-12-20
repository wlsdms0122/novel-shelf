import { element } from "../Element/Element.js";
import { icon } from "../Icon/Icon.js";

// The top bar of a screen: a back button, a title that shows once the large title scrolls away, and an action.
export class Bar {
  // `back` is { href, label } or null; `action` is a node or null.
  constructor({ title, back, action, threshold }) {
    this.threshold = threshold;
    this.back = back && element("a", { class: "back glass", "data-nav": "back", href: back.href }, icon("back"), element("span", {}, back.label));
    this.node = element("header", { class: "bar" },
      this.back,
      element("h1", { class: "bar-title" }, title),
      element("div", { class: "bar-action" }, action));
  }

  follow(scrollTop) {
    this.node.classList.toggle("solid", scrollTop > this.threshold);
  }
}
