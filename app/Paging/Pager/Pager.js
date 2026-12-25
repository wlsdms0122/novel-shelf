// Lays an episode out as columns one viewport wide, or as one scrolling column, and keeps the position in it.
export class Pager {
  constructor(viewport, flow) {
    this.viewport = viewport;
    this.flow = flow;
    this.paged = true;
    this.page = 0;
    this.pages = 1;
  }

  get width() {
    return this.viewport.clientWidth;
  }

  get ratio() {
    if (this.paged) return this.pages > 1 ? this.page / (this.pages - 1) : 0;
    return Math.min(1, Math.max(0, this.viewport.scrollTop / this.scrollRange()));
  }

  layout(paged, margin, ratio) {
    this.paged = paged;
    if (paged) {
      this.flow.style.columnWidth = `${this.width - margin * 2}px`;
      this.flow.style.columnGap = `${margin * 2}px`;
      this.place(0);
      this.pages = Math.max(1, Math.round(this.flow.scrollWidth / this.width));
      this.go(Math.round(ratio * (this.pages - 1)));
    } else {
      this.flow.style.columnWidth = "";
      this.flow.style.columnGap = "";
      this.flow.style.transition = "";
      this.flow.style.transform = "";
      this.pages = 1;
      this.viewport.scrollTop = ratio * this.scrollRange();
    }
  }

  place(index, offset = 0, animated = false) {
    this.flow.style.transition = animated ? "transform 340ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
    this.flow.style.transform = `translate3d(${-index * this.width + offset}px, 0, 0)`;
  }

  go(index, animated = false) {
    this.page = Math.min(this.pages - 1, Math.max(0, index));
    this.place(this.page, 0, animated);
  }

  // Goes to where `box`, a place of the flow on screen now, can be read.
  reveal(box) {
    const { left, top, height } = this.viewport.getBoundingClientRect();
    if (this.paged) this.go(this.page + Math.floor((box.left - left) / this.width));
    else this.viewport.scrollTop += box.top - top - height / 4;
  }

  scrollTo(ratio) {
    this.viewport.scrollTop = ratio * this.scrollRange();
  }

  scrollRange() {
    return Math.max(1, this.viewport.scrollHeight - this.viewport.clientHeight);
  }
}
