import { element } from "../Element/Element.js";

const threshold = 72;
const rest = 52;

// Pull to refresh on a scroller: pulling down from the top past the threshold runs `onRefresh` while a spinner turns.
export class Refresh {
  constructor(scroller, content, onRefresh) {
    this.scroller = scroller;
    this.content = content;
    this.onRefresh = onRefresh;
    this.mark = element("span", { class: "refresh-mark" });
    this.node = element("div", { class: "refresh", "aria-hidden": "true" }, this.mark);
    this.pull = null;
    this.busy = false;
    scroller.addEventListener("touchstart", (event) => this.start(event), { passive: true });
    scroller.addEventListener("touchmove", (event) => this.move(event), { passive: false });
    scroller.addEventListener("touchend", () => this.end());
    scroller.addEventListener("touchcancel", () => this.end());
  }

  start(event) {
    if (this.busy || event.touches.length > 1 || this.scroller.scrollTop > 0) return;
    this.pull = { y: event.touches[0].clientY, distance: 0 };
  }

  move(event) {
    if (!this.pull) return;
    const dy = event.touches[0].clientY - this.pull.y;
    if (dy <= 0 || this.scroller.scrollTop > 0) {
      if (this.pull.distance) this.show(0, false);
      this.pull.distance = 0;
      return;
    }
    event.preventDefault();
    this.pull.distance = threshold * 1.6 * (1 - Math.exp(-dy / (threshold * 2.2)));
    this.show(this.pull.distance, false);
  }

  async end() {
    if (!this.pull) return;
    const { distance } = this.pull;
    this.pull = null;
    if (distance < threshold) return this.show(0, true);
    this.busy = true;
    this.node.classList.add("busy");
    this.show(rest, true);
    try {
      await Promise.all([this.onRefresh(), new Promise((resolve) => setTimeout(resolve, 600))]);
    } finally {
      this.busy = false;
      this.node.classList.remove("busy");
      this.show(0, true);
    }
  }

  show(distance, animated) {
    const transition = animated ? "transform 420ms var(--spring)" : "none";
    this.content.style.transition = transition;
    this.content.style.transform = distance ? `translateY(${distance}px)` : "";
    this.node.style.transition = animated ? "opacity 200ms ease" : "none";
    this.node.style.opacity = String(Math.min(1, distance / threshold));
    this.mark.style.setProperty("--pull", String(Math.min(1, distance / threshold)));
  }
}
