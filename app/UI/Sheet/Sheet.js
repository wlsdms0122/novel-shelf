import { element } from "../Element/Element.js";
import { icon } from "../Icon/Icon.js";

// A bottom sheet over its host. It closes with its close button, a tap outside, Escape or a drag down on its head.
export class Sheet {
  constructor({ title, dim = true, onToggle = () => {} }) {
    this.onToggle = onToggle;
    this.body = element("div", { class: "sheet-body" });
    this.head = element("header", { class: "sheet-head" },
      element("span", { class: "grabber", "aria-hidden": "true" }),
      element("h2", {}, title),
      element("button", { type: "button", class: "sheet-close", "aria-label": "닫기", onclick: () => this.close() }, icon("close")));
    this.panel = element("div", { class: "sheet", role: "dialog", "aria-label": title, inert: true }, this.head, this.body);
    this.scrim = element("div", { class: `scrim${dim ? "" : " clear"}`, onclick: () => this.close() });
    this.node = element("div", { class: "sheet-layer" }, this.scrim, this.panel);
    this.followDrag();
  }

  get isOpen() {
    return this.node.classList.contains("open");
  }

  open() {
    if (this.isOpen) return;
    this.panel.inert = false;
    this.panel.style.removeProperty("--drag");
    this.node.classList.add("open");
    this.onToggle(true);
  }

  close() {
    if (!this.isOpen) return;
    this.panel.inert = true;
    this.node.classList.remove("open");
    this.onToggle(false);
  }

  followDrag() {
    let drag = null;
    this.head.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.target.closest("button")) return;
      drag = { y: event.clientY, at: event.timeStamp, dy: 0 };
      this.head.setPointerCapture(event.pointerId);
      this.panel.classList.add("dragging");
    });
    this.head.addEventListener("pointermove", (event) => {
      if (!drag) return;
      drag.dy = Math.max(0, event.clientY - drag.y);
      this.panel.style.setProperty("--drag", `${drag.dy}px`);
    });
    const end = (event) => {
      if (!drag) return;
      const fast = drag.dy / Math.max(1, event.timeStamp - drag.at) > 0.5;
      const dismiss = drag.dy > this.panel.offsetHeight / 4 || (fast && drag.dy > 20);
      drag = null;
      this.panel.classList.remove("dragging");
      if (dismiss) this.close();
      else this.panel.style.removeProperty("--drag");
    };
    this.head.addEventListener("pointerup", end);
    this.head.addEventListener("pointercancel", end);
  }
}
