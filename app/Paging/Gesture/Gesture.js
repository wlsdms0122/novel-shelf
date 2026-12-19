const edgeWidth = 24;

// Reads pointers on a surface as taps and horizontal drags. A drag from the left edge to the right is left to the system's back swipe.
export class Gesture {
  constructor(surface, { enabled, onTap, onDragStart, onDragMove, onDragEnd }) {
    this.handlers = { enabled, onTap, onDragStart, onDragMove, onDragEnd };
    this.active = null;
    surface.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", (event) => this.up(event));
    window.addEventListener("pointercancel", () => this.cancel());
  }

  down(event) {
    if (!event.isPrimary || !this.handlers.enabled()) return;
    this.active = { x: event.clientX, y: event.clientY, edge: event.clientX < edgeWidth, dragging: false, system: false, velocity: 0, lastX: event.clientX, lastT: event.timeStamp, target: event.target };
  }

  move(event) {
    const active = this.active;
    if (!active || !event.isPrimary) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    const dt = Math.max(1, event.timeStamp - active.lastT);
    active.velocity = 0.7 * ((event.clientX - active.lastX) / dt) + 0.3 * active.velocity;
    active.lastX = event.clientX;
    active.lastT = event.timeStamp;
    if (active.system) return;
    if (!active.dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      if (active.edge && dx > 0) { active.system = true; return; }
      active.dragging = this.handlers.onDragStart(dx < 0 ? 1 : -1, active.y);
      if (!active.dragging) return;
    }
    this.handlers.onDragMove(dx, dy);
  }

  up(event) {
    const active = this.active;
    if (!active || !event.isPrimary) return;
    this.active = null;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (active.dragging) return this.handlers.onDragEnd(dx, dy, active.velocity, false);
    if (active.system || Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
    if (active.target.closest("a, button, input")) return;
    this.handlers.onTap(event.clientX / window.innerWidth);
  }

  cancel() {
    if (this.active?.dragging) this.handlers.onDragEnd(0, 0, 0, true);
    this.active = null;
  }
}
