// While a back swipe carries a book's page away, its cover moves toward the same book's cover on the screen underneath, as far as the swipe has gone.
export class CoverFlight {
  constructor() {
    this.node = null;
  }

  start(page, under) {
    const from = page.querySelector(".hero .book");
    const to = from && under?.querySelector(`.books .book[data-slug="${from.dataset.slug}"]`);
    if (!to) return;
    const rect = from.getBoundingClientRect();
    this.from = from;
    this.to = to;
    this.rect = rect;
    this.node = from.cloneNode(true);
    this.node.classList.add("flight");
    Object.assign(this.node.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, viewTransitionName: "" });
    document.body.append(this.node);
    from.style.visibility = "hidden";
    from.style.viewTransitionName = "";
    to.style.visibility = "hidden";
  }

  // `ratio` is how far the swipe has gone, from 0 to 1.
  place(ratio) {
    if (!this.node) return;
    const start = this.rect;
    const end = this.to.getBoundingClientRect();
    const x = (end.left - start.left) * ratio;
    const y = (end.top - start.top) * ratio;
    const scaleX = 1 + (end.width / start.width - 1) * ratio;
    const scaleY = 1 + (end.height / start.height - 1) * ratio;
    this.node.style.transform = ratio ? `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})` : "";
  }

  returning() {
    this.node?.classList.add("returning");
  }

  // The view transition carries the cover the rest of the way.
  commit() {
    if (this.node) this.node.style.viewTransitionName = "cover";
  }

  reset() {
    if (!this.node) return;
    this.node.remove();
    this.node = null;
    this.from.style.visibility = "";
    this.from.style.viewTransitionName = "cover";
    this.to.style.visibility = "";
  }
}
