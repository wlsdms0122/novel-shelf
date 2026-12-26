import { element } from "../Element/Element.js";

// A short message floating at the bottom, with an optional action.
export class Toast {
  constructor() {
    this.text = element("span", { class: "toast-text" });
    this.button = element("button", { type: "button", class: "toast-action", hidden: true });
    this.node = element("div", { class: "toast glass", role: "status", "aria-live": "polite" }, this.text, this.button);
    this.timer = 0;
  }

  show(message, action = null, length = action ? 5000 : 2800) {
    clearTimeout(this.timer);
    this.text.textContent = message;
    this.button.hidden = !action;
    if (action) {
      this.button.textContent = action.label;
      this.button.onclick = () => { this.hide(); action.run(); };
    }
    this.node.classList.add("shown");
    if (length) this.timer = setTimeout(() => this.hide(), length);
  }

  hide() {
    clearTimeout(this.timer);
    this.node.classList.remove("shown");
  }
}
