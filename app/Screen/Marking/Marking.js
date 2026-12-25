import { element } from "../../UI/Element/Element.js";
import { Menu } from "../../UI/Menu/Menu.js";

// Marking the open episode. A hold selects a sentence and dragging on selects up to another; a menu then draws a line, adds a comment or copies.
export class Marking {
  // `viewport` is the node the episode shows through. `comment` is the sheet of a mark. `notify` shows a sentence.
  constructor({ marks, comment, notify, viewport }) {
    this.marks = marks;
    this.comment = comment;
    this.notify = notify;
    this.viewport = viewport;
    this.current = null;
    this.selection = null;
    this.highlight = element("div", { class: "selection", "aria-hidden": "true" });
    this.menu = new Menu({ label: "고른 문장", onClose: () => this.clear() });
    this.nodes = [this.highlight, this.menu.node];
  }

  get isOpen() {
    return this.menu.isOpen || this.comment.isOpen;
  }

  open(slug, number, text) {
    this.clear();
    this.current = { slug, number, text };
    this.paint();
  }

  close() {
    this.dismiss();
    this.current = null;
  }

  dismiss() {
    this.clear();
    this.comment.close();
  }

  paint() {
    if (!this.current) return;
    const { slug, number, text } = this.current;
    text.paint(this.marks.placed(slug, number, text.prose));
  }

  // Where a mark starts on screen, or null when the episode does not hold it.
  boxOf(id) {
    const { text } = this.current;
    const place = text.places.find(({ mark }) => mark.id === id);
    return place ? text.boxes(place.start, place.end)[0] : null;
  }

  get bounds() {
    return this.viewport.getBoundingClientRect();
  }

  // Resolves whether the point is on the text.
  begin(x, y) {
    const { text } = this.current;
    const sentence = text.sentenceNear(x, y, this.bounds, text.lineHeight);
    if (!sentence) return false;
    this.selection = { origin: sentence, start: sentence.start, end: sentence.end };
    this.highlightSelection();
    return true;
  }

  extend(x, y) {
    const sentence = this.current.text.sentenceNear(x, y, this.bounds);
    if (!sentence) return;
    const { origin } = this.selection;
    const start = Math.min(origin.start, sentence.start);
    const end = Math.max(origin.end, sentence.end);
    if (start === this.selection.start && end === this.selection.end) return;
    this.selection = { origin, start, end };
    this.highlightSelection();
  }

  finish(cancelled) {
    if (!this.selection) return;
    if (cancelled) return this.clear();
    const { start, end } = this.selection;
    const boxes = this.highlightSelection();
    const target = {
      left: Math.min(...boxes.map((box) => box.left)), right: Math.max(...boxes.map((box) => box.right)),
      top: Math.min(...boxes.map((box) => box.top)), bottom: Math.max(...boxes.map((box) => box.bottom)),
    };
    const drawn = this.current.text.places.find((place) => place.start <= start && place.end >= end);
    this.menu.open([
      drawn ? { label: "줄 지우기", run: () => this.comment.remove(this.current.slug, drawn.mark.id, () => this.paint()) } : { label: "줄 긋기", run: () => this.draw(start, end) },
      { label: "댓글", run: () => this.write(drawn ? drawn.mark.id : this.draw(start, end)) },
      { label: "복사", run: () => this.copy(start, end) },
    ], target, this.bounds);
  }

  // Opens the mark at a point. Resolves whether there is one.
  tap(x, y) {
    const place = this.current.text.placeAt(x, y, this.bounds);
    if (!place) return false;
    this.comment.open(this.current.slug, place.mark, { onChange: () => this.paint() });
    return true;
  }

  draw(start, end) {
    const { slug, number, text } = this.current;
    const id = this.marks.draw(slug, number, text.prose, start, end);
    this.paint();
    return id;
  }

  write(id) {
    const { slug } = this.current;
    this.comment.open(slug, this.marks.find(slug, id), { onChange: () => this.paint(), writing: true });
  }

  async copy(start, end) {
    try {
      await navigator.clipboard.writeText(this.current.text.prose.slice(start, end));
      this.notify("복사했어요");
    } catch {
      this.notify("복사하지 못했어요");
    }
  }

  // Covers the selected text on screen. Returns the boxes it covers.
  highlightSelection() {
    const bounds = this.bounds;
    const { start, end } = this.selection;
    const boxes = this.current.text.boxes(start, end).filter((box) => box.right > bounds.left && box.left < bounds.right && box.bottom > bounds.top && box.top < bounds.bottom);
    this.highlight.replaceChildren(...boxes.map((box) => element("span", { style: `left: ${box.left}px; top: ${box.top}px; width: ${box.width}px; height: ${box.height}px` })));
    return boxes;
  }

  clear() {
    this.selection = null;
    this.highlight.replaceChildren();
    this.menu.close();
  }
}
