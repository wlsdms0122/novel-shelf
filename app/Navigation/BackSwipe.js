const edgeWidth = 24;
const commitRatio = 0.3;
const commitVelocity = 0.5;

// Dragging from the left edge to the right carries the screen with the finger; letting go far or fast enough goes back.
export class BackSwipe {
  constructor(nodes, { enabled, back }) {
    this.nodes = nodes;
    this.enabled = enabled;
    this.back = back;
    this.active = null;
    document.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", (event) => this.up(event));
    window.addEventListener("pointercancel", () => this.settle(false));
  }

  down(event) {
    if (!event.isPrimary || event.clientX >= edgeWidth || !this.enabled()) return;
    this.active = { x: event.clientX, y: event.clientY, dx: 0, dragging: false, velocity: 0, lastX: event.clientX, lastT: event.timeStamp };
  }

  move(event) {
    const active = this.active;
    if (!active || !event.isPrimary) return;
    const dx = event.clientX - active.x;
    const dt = Math.max(1, event.timeStamp - active.lastT);
    active.velocity = 0.7 * ((event.clientX - active.lastX) / dt) + 0.3 * active.velocity;
    active.lastX = event.clientX;
    active.lastT = event.timeStamp;
    if (!active.dragging) {
      const dy = event.clientY - active.y;
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx <= 0 || Math.abs(dx) < Math.abs(dy)) { this.active = null; return; }
      active.dragging = true;
      for (const node of this.nodes) node.classList.add("swiping");
    }
    active.dx = Math.max(0, dx);
    this.place(active.dx);
  }

  up(event) {
    if (!this.active || !event.isPrimary) return;
    const { dx, velocity } = this.active;
    this.settle(dx > innerWidth * commitRatio || velocity > commitVelocity);
  }

  settle(commit) {
    const active = this.active;
    this.active = null;
    if (!active?.dragging) return;
    if (commit) return this.back();
    for (const node of this.nodes) {
      node.classList.remove("swiping");
      node.classList.add("returning");
      node.addEventListener("transitionend", () => node.classList.remove("returning"), { once: true });
    }
    this.place(0);
  }

  // Puts the screen back in place without motion, once the screen it carried is gone.
  reset() {
    this.active = null;
    for (const node of this.nodes) node.classList.remove("swiping", "returning");
    this.place(0);
  }

  place(dx) {
    for (const node of this.nodes) node.style.transform = dx ? `translateX(${dx}px)` : "";
  }
}
