import { element } from "../Element/Element.js";
import { icon } from "../Icon/Icon.js";

const mediumRatio = 0.5;
const fastVelocity = 0.5;
const restTime = 100;

// A bottom sheet over its host. It closes with its close button, a tap outside, Escape or a drag down on its head. `actions` are buttons beside the close button.
// A sheet taller than half the screen opens at half height and drags between that and its full height.
export class Sheet {
  constructor({ title, dim = true, close = { label: "닫기", icon: "close" }, actions = [], onToggle = () => {} }) {
    this.onToggle = onToggle;
    this.detents = [];
    this.height = 0;
    this.body = element("div", { class: "sheet-body" });
    this.head = element("header", { class: "sheet-head" },
      element("span", { class: "grabber", "aria-hidden": "true" }),
      element("h2", {}, title),
      ...actions,
      element("button", { type: "button", "aria-label": close.label, onclick: () => this.close() }, icon(close.icon)));
    this.panel = element("div", { class: "sheet", role: "dialog", "aria-label": title, inert: true }, this.head, this.body);
    this.scrim = element("div", { class: `scrim${dim ? "" : " clear"}`, onclick: () => this.close() });
    this.node = element("div", { class: "sheet-layer" }, this.scrim, this.panel);
    this.followDrag();
    this.followKeyboard();
  }

  get isOpen() {
    return this.node.classList.contains("open");
  }

  open() {
    if (this.isOpen) return;
    this.panel.inert = false;
    this.panel.style.removeProperty("--drag");
    this.fit();
    this.node.classList.add("open");
    this.onToggle(true);
  }

  close() {
    if (!this.isOpen) return;
    this.panel.inert = true;
    this.node.classList.remove("open");
    this.onToggle(false);
  }

  // Measures the heights the sheet rests at: its full height, and half the screen when it is taller than that.
  fit() {
    this.panel.style.removeProperty("--sheet-height");
    const full = this.panel.offsetHeight;
    const medium = Math.round(this.node.clientHeight * mediumRatio);
    this.detents = full > medium + 48 ? [medium, full] : [full];
    this.rest(this.detents[0]);
  }

  rest(height) {
    this.height = height;
    if (this.detents.length > 1) this.panel.style.setProperty("--sheet-height", `${height}px`);
  }

  // Keeps what the sheet holds above the on-screen keyboard while its text is edited, and the sheet itself behind it. The keyboard covers the page without resizing it.
  followKeyboard() {
    const view = window.visualViewport;
    const lift = () => {
      const typing = this.isOpen && this.panel.contains(document.activeElement) && document.activeElement.matches("textarea");
      const covered = typing ? Math.max(0, this.node.getBoundingClientRect().bottom - view.offsetTop - view.height) : 0;
      this.panel.classList.toggle("typing", covered > 0);
      this.panel.style.setProperty("--keyboard", `${covered}px`);
    };
    view.addEventListener("resize", lift);
    view.addEventListener("scroll", lift);
  }

  followDrag() {
    let drag = null;
    this.head.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.target.closest("button")) return;
      drag = { y: event.clientY, height: this.height, down: 0, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 };
      this.head.setPointerCapture(event.pointerId);
      this.panel.classList.add("dragging");
    });
    this.head.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dt = Math.max(1, event.timeStamp - drag.lastT);
      drag.velocity = 0.7 * ((event.clientY - drag.lastY) / dt) + 0.3 * drag.velocity;
      drag.lastY = event.clientY;
      drag.lastT = event.timeStamp;
      const lowest = this.detents[0];
      const highest = this.detents[this.detents.length - 1];
      const height = Math.min(highest, drag.height - (event.clientY - drag.y));
      drag.down = Math.max(0, lowest - height);
      if (this.detents.length > 1) this.panel.style.setProperty("--sheet-height", `${Math.max(lowest, height)}px`);
      this.panel.style.setProperty("--drag", `${drag.down}px`);
    });
    const end = (event) => {
      if (!drag) return;
      const velocity = event.timeStamp - drag.lastT > restTime ? 0 : drag.velocity;
      const height = drag.height - (drag.lastY - drag.y);
      const dismiss = drag.down > this.detents[0] / 4 || (velocity > fastVelocity && drag.down > 20);
      drag = null;
      this.panel.classList.remove("dragging");
      this.panel.style.removeProperty("--drag");
      if (dismiss) return this.close();
      const aim = height - velocity * 200;
      this.rest(this.detents.reduce((best, detent) => (Math.abs(detent - aim) < Math.abs(best - aim) ? detent : best)));
    };
    this.head.addEventListener("pointerup", end);
    this.head.addEventListener("pointercancel", end);
  }
}
