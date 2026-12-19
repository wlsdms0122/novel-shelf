const edgeWidth = 24;
const commitRatio = 0.3;
const commitVelocity = 0.5;
const restTime = 100;
const underShift = 30;
const underDim = 0.92;

// Dragging from the left edge to the right carries the screen with the finger over the screen it goes back to; letting go far or fast enough goes back.
export class BackSwipe {
  // `page` and `bar` move with the finger. `preview` gives the screen to show underneath, and `back` goes there. `flight` follows the swipe too.
  constructor({ page, bar }, { enabled, preview, back, flight }) {
    this.page = page;
    this.bar = bar;
    this.enabled = enabled;
    this.preview = preview;
    this.back = back;
    this.flight = flight;
    this.active = null;
    this.under = null;
    document.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", (event) => this.up(event));
    window.addEventListener("pointercancel", () => this.settle(false));
  }

  get nodes() {
    return [this.page, this.bar, this.under].filter(Boolean);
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
      this.showUnder();
      for (const node of this.nodes) node.classList.remove("returning");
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
    if (commit) return this.commit(active.dx);
    for (const node of this.nodes) {
      node.classList.remove("swiping");
      node.classList.add("returning");
    }
    this.flight?.returning();
    const done = (event) => {
      if (event.target !== this.page) return;
      this.page.removeEventListener("transitionend", done);
      if (this.page.classList.contains("returning")) this.reset();
    };
    this.page.addEventListener("transitionend", done);
    this.place(0);
  }

  // The screen slides away from where the finger left it while the screen underneath comes forward.
  commit(dx) {
    const ratio = Math.min(1, dx / innerWidth);
    const root = document.documentElement.style;
    root.setProperty("--swipe-under", `${-underShift * (1 - ratio)}%`);
    root.setProperty("--swipe-dim", String(underDim + (1 - underDim) * ratio));
    this.page.style.viewTransitionName = "swiped-page";
    this.bar.style.viewTransitionName = "swiped-bar";
    this.flight?.commit();
    this.back();
  }

  showUnder() {
    const screen = this.preview();
    if (!screen) return;
    this.under = document.createElement("div");
    this.under.className = "under";
    this.under.append(screen);
    this.page.before(this.under);
    this.flight?.start(this.page, screen);
  }

  // Puts the screen back in place without motion, once the screen it carried is gone.
  reset() {
    this.active = null;
    this.flight?.reset();
    this.under?.remove();
    this.under = null;
    for (const node of [this.page, this.bar]) {
      node.classList.remove("swiping", "returning");
      node.style.transform = "";
      node.style.viewTransitionName = "";
    }
  }

  place(dx) {
    const ratio = Math.min(1, dx / innerWidth);
    this.page.style.transform = dx ? `translateX(${dx}px)` : "";
    this.bar.style.transform = dx ? `translateX(${dx}px)` : "";
    if (this.under) {
      this.under.style.transform = `translateX(${-underShift * (1 - ratio)}%)`;
      this.under.style.filter = `brightness(${underDim + (1 - underDim) * ratio})`;
    }
    this.flight?.place(ratio);
  }
}
