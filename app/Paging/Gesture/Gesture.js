const holdDelay = 400;
const holdSlop = 10;

// Reads pointers on a surface as taps, horizontal drags, and holds that may drag on in any direction.
export class Gesture {
  constructor(surface, { enabled, onTap, onDragStart, onDragMove, onDragEnd, onHoldStart, onHoldMove, onHoldEnd }) {
    this.handlers = { enabled, onTap, onDragStart, onDragMove, onDragEnd, onHoldStart, onHoldMove, onHoldEnd };
    this.active = null;
    this.held = false;
    this.tapped = false;
    surface.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", (event) => this.up(event));
    window.addEventListener("pointercancel", () => this.cancel());
    // A held touch does not scroll the surface, and neither a hold nor a tap goes on to click what it brought up under the finger.
    surface.addEventListener("touchmove", (event) => { if (this.held && event.cancelable) event.preventDefault(); }, { passive: false });
    surface.addEventListener("touchend", (event) => { if ((this.held || this.tapped) && event.cancelable) event.preventDefault(); }, { passive: false });
  }

  down(event) {
    if (!event.isPrimary) return;
    this.held = false;
    this.tapped = false;
    clearTimeout(this.active?.timer);
    this.active = null;
    if (!this.handlers.enabled()) return;
    this.active = {
      x: event.clientX, y: event.clientY, dragging: false, velocity: 0, lastX: event.clientX, lastY: event.clientY, lastT: event.timeStamp, startT: event.timeStamp, target: event.target,
      timer: setTimeout(() => this.hold(), holdDelay),
    };
  }

  hold() {
    const { lastX, lastY, target } = this.active;
    if (target.closest("a, button, input")) return;
    this.held = this.handlers.onHoldStart(lastX, lastY);
  }

  // Drops a hold when an event from before its time arrives after it: on a busy page the timer can run ahead of waiting events.
  checkHold(event) {
    if (!this.held || event.timeStamp - this.active.startT >= holdDelay) return;
    this.held = false;
    this.handlers.onHoldEnd(true);
  }

  move(event) {
    const active = this.active;
    if (!active || !event.isPrimary) return;
    this.checkHold(event);
    if (this.held) return this.handlers.onHoldMove(event.clientX, event.clientY);
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    const dt = Math.max(1, event.timeStamp - active.lastT);
    active.velocity = 0.7 * ((event.clientX - active.lastX) / dt) + 0.3 * active.velocity;
    active.lastX = event.clientX;
    active.lastY = event.clientY;
    active.lastT = event.timeStamp;
    if (Math.abs(dx) > holdSlop || Math.abs(dy) > holdSlop) clearTimeout(active.timer);
    if (!active.dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      active.dragging = this.handlers.onDragStart(dx < 0 ? 1 : -1, active.y);
      if (!active.dragging) return;
      clearTimeout(active.timer);
    }
    this.handlers.onDragMove(dx, dy);
  }

  up(event) {
    const active = this.active;
    if (!active || !event.isPrimary) return;
    clearTimeout(active.timer);
    this.checkHold(event);
    this.active = null;
    if (this.held) return this.handlers.onHoldEnd(false);
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (active.dragging) return this.handlers.onDragEnd(dx, dy, active.velocity, false);
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
    if (active.target.closest("a, button, input")) return;
    this.tapped = true;
    this.handlers.onTap(event.clientX, event.clientY);
  }

  cancel() {
    const active = this.active;
    if (!active) return;
    clearTimeout(active.timer);
    this.active = null;
    if (this.held) this.handlers.onHoldEnd(true);
    else if (active.dragging) this.handlers.onDragEnd(0, 0, 0, true);
  }
}
