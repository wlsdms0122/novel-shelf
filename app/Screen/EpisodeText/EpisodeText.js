import { episodeBlocks, episodeProse } from "../../Data/Library/Model/Novel.js";
import { sentences } from "../../Data/Library/Model/Sentence.js";
import { element } from "../../UI/Element/Element.js";

// The text of an episode on the page. It tells where its prose is on screen and shows the lines drawn under it.
export class EpisodeText {
  constructor(text) {
    this.prose = episodeProse(text);
    this.paragraphs = [];
    let start = 0;
    this.nodes = episodeBlocks(text).map((block) => {
      if (block.kind === "break") return element("hr");
      const node = element("p", {}, block.text);
      const base = start;
      this.paragraphs.push({
        node, start: base, end: base + block.text.length, marked: false,
        sentences: sentences(block.text).map((sentence) => ({ start: base + sentence.start, end: base + sentence.end })),
      });
      start += block.text.length + 1;
      return node;
    });
    this.places = [];
  }

  // Draws a line under each place of { mark, start, end }, given in reading order.
  paint(places) {
    this.places = places;
    for (const paragraph of this.paragraphs) {
      const own = places.filter((place) => place.start < paragraph.end && place.end > paragraph.start);
      if (!own.length && !paragraph.marked) continue;
      paragraph.marked = own.length > 0;
      const parts = [];
      let at = paragraph.start;
      for (const { mark, start, end } of own) {
        const from = Math.max(at, start);
        const to = Math.min(paragraph.end, end);
        parts.push(this.prose.slice(at, from), element("mark", { class: mark.comment ? "commented" : null }, this.prose.slice(from, to)));
        at = to;
      }
      parts.push(this.prose.slice(at, paragraph.end));
      paragraph.node.replaceChildren(...parts.filter(Boolean));
    }
  }

  // The boxes on screen of the prose from `start` to `end`, one or more for each line.
  boxes(start, end) {
    const boxes = [];
    const range = document.createRange();
    for (const paragraph of this.paragraphs) {
      if (paragraph.start >= end || paragraph.end <= start) continue;
      const texts = document.createTreeWalker(paragraph.node, NodeFilter.SHOW_TEXT);
      let at = paragraph.start;
      while (texts.nextNode()) {
        const node = texts.currentNode;
        const from = Math.max(start, at) - at;
        const to = Math.min(end, at + node.length) - at;
        at += node.length;
        if (from >= to) continue;
        range.setStart(node, from);
        range.setEnd(node, to);
        boxes.push(...[...range.getClientRects()].filter((box) => box.width > 0));
      }
    }
    return boxes;
  }

  // The sentence on the line nearest to a point within `bounds`, or null when no line is within `reach` above or below.
  sentenceNear(x, y, bounds, reach = Infinity) {
    const shown = this.paragraphs.filter(({ node }) => [...node.getClientRects()].some((box) => meets(box, bounds)));
    return this.nearest(shown.flatMap((paragraph) => paragraph.sentences), x, y, bounds, reach, Infinity);
  }

  // The place whose line of text holds a point within `bounds`, or null.
  placeAt(x, y, bounds) {
    return this.nearest(this.places, x, y, bounds, this.lineHeight / 2, 4);
  }

  get lineHeight() {
    return this.paragraphs.length ? parseFloat(getComputedStyle(this.paragraphs[0].node).lineHeight) : 0;
  }

  // Distances are from the middle of a line up or down, and from the ends of a stretch of text sideways.
  nearest(passages, x, y, bounds, reachY, reachX) {
    let best = null;
    for (const passage of passages) {
      for (const box of this.boxes(passage.start, passage.end)) {
        if (!meets(box, bounds)) continue;
        const dy = Math.abs(y - (box.top + box.bottom) / 2);
        const dx = Math.max(box.left - x, x - box.right, 0);
        if (dy > reachY || dx > reachX) continue;
        if (!best || dy < best.dy - 1 || (dy < best.dy + 1 && dx < best.dx)) best = { passage, dy, dx };
      }
    }
    return best?.passage || null;
  }
}

function meets(box, bounds) {
  return box.right > bounds.left && box.left < bounds.right && box.bottom > bounds.top && box.top < bounds.bottom;
}
