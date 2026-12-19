import { titleParts } from "../../Data/Library/Model/Novel.js";
import { paint } from "../Marble/Marble.js";
import { element } from "../Element/Element.js";

// A book's cover: the marbled image with its typeset title. `size` is small, shelf or large.
export function cover(novel, size) {
  const { series, name } = titleParts(novel.title);
  const node = element("div", { class: `book ${size}`, "aria-hidden": "true", "data-slug": novel.slug },
    element("div", { class: "book-title" },
      series ? element("span", { class: "book-series" }, series) : null,
      element("span", { class: "book-name" }, name)),
    element("span", { class: "book-mark" }, `${novel.episodes.length}화`));
  paint(node, novel.slug);
  return node;
}
