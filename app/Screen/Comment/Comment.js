import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { Sheet } from "../../UI/Sheet/Sheet.js";

// The sheet of a mark: its passage, and its comment to read, write or remove. What is written is kept as it is typed, and a mark left without words goes away.
export class Comment {
  // `notify` shows a sentence with an optional action.
  constructor({ marks, notify }) {
    this.marks = marks;
    this.notify = notify;
    this.current = null;
    this.quote = element("blockquote", { class: "quote" });
    this.input = element("textarea", { class: "comment-input", rows: 3, placeholder: "댓글 쓰기", "aria-label": "댓글", oninput: () => this.keep() });
    this.sheet = new Sheet({
      title: "댓글", dim: false, close: { label: "완료", icon: "check" },
      actions: [element("button", { type: "button", "aria-label": "지우기", onclick: () => this.removeCurrent() }, icon("trash"))],
      onToggle: (open) => { if (!open) this.closed(); },
    });
    this.sheet.body.append(this.quote, this.input);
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

  // `onChange` runs when the mark is changed. `writing` starts with the keyboard up. `replaced` is given for a mark just drawn: the marks to put back when nothing is written.
  open(slug, mark, { onChange, writing = false, replaced = null }) {
    this.current = { slug, mark, onChange, replaced };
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
    if (!this.current) return;
    const { slug, mark, onChange, replaced } = this.current;
    this.current = null;
    const isBlank = !this.input.value.trim();
    if (isBlank && replaced) {
      this.marks.remove(slug, [mark]);
      this.marks.restore(slug, replaced);
    } else if (isBlank && mark.comment) return this.remove(slug, mark, onChange);
    onChange();
  }

  removeCurrent() {
    const { slug, mark, onChange } = this.current;
    const written = this.marks.find(slug, mark.id);
    this.current = null;
    this.close();
    this.remove(slug, written, onChange);
  }

  // Removes a mark, and offers to put it back as given.
  remove(slug, mark, onChange) {
    this.marks.remove(slug, [mark]);
    onChange();
    this.notify("댓글을 지웠어요", { label: "되돌리기", run: () => { this.marks.restore(slug, [mark]); onChange(); } });
  }
}
