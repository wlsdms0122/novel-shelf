import { overFrame, underFrame } from "./Transition.js";

const edgeWidth = 24;
const commitRatio = 0.3;
const commitVelocity = 0.5;
const restTime = 100;

// Dragging from the left edge to the right carries the screen with the finger over the screen it goes back to; letting go far or fast enough goes back.
export class BackSwipe {
  // `current` gives the screen that moves with the finger. `preview` gives the screen to show underneath, and `back` goes there and takes it as the next screen. `flight` follows the swipe too.
  constructor({ enabled, current, preview, back, flight }) {
    this.enabled = enabled;
    this.current = current;
    this.preview = preview;
    this.back = back;
    this.flight = flight;
    this.active = null;
    this.page = null;
    this.under = null;
    this.progress = 0;
    document.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", (event) => this.up(event));
    window.addEventListener("pointercancel", () => this.settle(false));
  }

  get nodes() {
    return [this.page, this.under].filter(Boolean);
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
      this.discard();
      this.page = this.current();
      this.showUnder();
      for (const node of this.nodes) node.classList.add("swiping");
    }
    active.dx = Math.max(0, dx);
    this.place(active.dx);
  }

  up(event) {
    if (!this.active || !event.isPrimary) return;
    const { dx, lastT } = this.active;
    const velocity = event.timeStamp - lastT > restTime ? 0 : this.active.velocity;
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
    }
    this.flight.returning();
    const page = this.page;
    const done = (event) => {
      if (event.target !== page) return;
      page.removeEventListener("transitionend", done);
      if (page.classList.contains("returning")) this.discard();
    };
    page.addEventListener("transitionend", done);
    this.place(0);
  }

  showUnder() {
    this.under = this.preview();
    if (!this.under) return;
    this.under.classList.add("under");
    this.page.before(this.under);
    this.flight.start(this.page, this.under);
  }

  // Leaves the screen underneath in place as the next screen.
  release() {
    for (const node of this.nodes) {
      node.classList.remove("swiping", "returning", "under");
      Object.assign(node.style, { transform: "", filter: "", boxShadow: "" });
    }
    this.page = null;
    this.under = null;
    this.progress = 0;
  }

  // Puts the screen back in place without motion and takes the screen underneath away.
  discard() {
    const under = this.under;
    this.flight.reset();
    this.release();
    under?.remove();
  }

  place(dx) {
    const ratio = Math.min(1, dx / innerWidth);
    this.progress = ratio;
    Object.assign(this.page.style, dx ? overFrame(ratio) : { transform: "", boxShadow: "" });
    if (this.under) Object.assign(this.under.style, underFrame(ratio));
    this.flight.place(ratio);
  }
}
