import { element } from "../../UI/Element/Element.js";
import { Sheet } from "../../UI/Sheet/Sheet.js";

// The sheet of a mark: its passage, and its comment to read, write or remove. What is written is kept as it is typed.
export class Comment {
  // `notify` shows a sentence with an optional action.
  constructor({ marks, notify }) {
    this.marks = marks;
    this.notify = notify;
    this.current = null;
    this.quote = element("blockquote", { class: "quote" });
    this.input = element("textarea", { class: "comment-input", rows: 3, placeholder: "댓글 쓰기", "aria-label": "댓글", oninput: () => this.keep() });
    this.sheet = new Sheet({ title: "댓글", dim: false, onToggle: (open) => { if (!open) this.closed(); } });
    this.sheet.body.append(
      this.quote, this.input,
      element("button", { type: "button", class: "primary", onclick: () => this.close() }, "완료"),
      element("button", { type: "button", class: "plain", onclick: () => this.removeCurrent() }, "줄 지우기"));
    this.node = this.sheet.node;
    this.node.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      this.close();
    });
  }

  get isOpen() {
    return this.sheet.isOpen;
  }

  // `onChange` runs when the mark is changed. `writing` starts with the keyboard up.
  open(slug, mark, { onChange, writing = false }) {
    this.current = { slug, mark, onChange };
    this.quote.textContent = mark.anchor.quote;
    this.input.value = mark.comment;
    this.sheet.open();
    if (writing) this.input.focus({ preventScroll: true });
  }

  close() {
    this.sheet.close();
  }

  keep() {
    const { slug, mark } = this.current;
    this.marks.change(slug, mark.id, { comment: this.input.value.trim() });
  }

  closed() {
    this.input.blur();
    const { onChange } = this.current;
    this.current = null;
    onChange();
  }

  removeCurrent() {
    const { slug, mark, onChange } = this.current;
    this.remove(slug, mark.id, onChange);
  }

  // Removes a mark with its comment, and offers to put it back.
  remove(slug, id, onChange) {
    const mark = this.marks.find(slug, id);
    this.marks.remove(slug, id);
    if (this.isOpen) this.close();
    else onChange();
    this.notify("줄을 지웠어요", { label: "되돌리기", run: () => { this.marks.restore(slug, mark); onChange(); } });
  }
}
