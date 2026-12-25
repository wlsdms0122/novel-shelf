import { episodeProse } from "../Library/Model/Novel.js";
import { anchorAt, isWhole, locate } from "./Model/Anchor.js";

// The lines drawn under passages of each novel and their comments, kept on this device.
// A mark is { id, number, anchor, comment }; `number` is the episode it is in.
export class Marks {
  constructor(storage) {
    this.storage = storage;
  }

  of(slug) {
    try {
      return JSON.parse(this.storage.getItem(`marks:${slug}`)) || [];
    } catch {
      return [];
    }
  }

  find(slug, id) {
    return this.of(slug).find((mark) => mark.id === id) || null;
  }

  // The marks of an episode found in its prose, as { mark, start, end } in reading order.
  placed(slug, number, prose) {
    return this.of(slug)
      .filter((mark) => mark.number === number)
      .map((mark) => ({ mark, ...locate(mark.anchor, prose) }))
      .filter((place) => place.end)
      .sort((a, b) => a.start - b.start);
  }

  // Draws a line from `start` to `end`. Lines it touches become one with it, comments included. Returns its id.
  draw(slug, number, prose, start, end) {
    const touching = this.placed(slug, number, prose).filter((place) => place.start < end && place.end > start);
    const merged = touching.map((place) => place.mark.id);
    const mark = {
      id: merged[0] || Date.now().toString(36),
      number,
      anchor: anchorAt(prose, Math.min(start, ...touching.map((place) => place.start)), Math.max(end, ...touching.map((place) => place.end))),
      comment: touching.map((place) => place.mark.comment).filter(Boolean).join("\n"),
    };
    this.save(slug, [...this.of(slug).filter((other) => !merged.includes(other.id)), mark]);
    return mark.id;
  }

  change(slug, id, patch) {
    this.save(slug, this.of(slug).map((mark) => (mark.id === id ? { ...mark, ...patch } : mark)));
  }

  remove(slug, id) {
    this.save(slug, this.of(slug).filter((mark) => mark.id !== id));
  }

  restore(slug, mark) {
    this.save(slug, [...this.of(slug).filter((other) => other.id !== mark.id), mark]);
  }

  save(slug, marks) {
    if (marks.length) this.storage.setItem(`marks:${slug}`, JSON.stringify(marks));
    else this.storage.removeItem(`marks:${slug}`);
  }

  // Every mark of a novel looked up in its text, in reading order, as { mark, start, lost, moved }.
  // A mark missing from its episode moves to the only other episode that holds it unchanged, and is lost without one.
  // `textOf` resolves to the text of an episode by number. A mark whose episode cannot be read is not lost.
  async gather(novel, textOf) {
    const proses = new Map();
    const proseOf = (number) => {
      if (!proses.has(number)) proses.set(number, textOf(number).then(episodeProse, () => null));
      return proses.get(number);
    };
    const numbers = novel.episodes.map((_, index) => index + 1);
    const entries = [];
    for (const mark of this.of(novel.slug)) {
      const own = numbers.includes(mark.number) ? await proseOf(mark.number) : "";
      const place = own && locate(mark.anchor, own);
      if (place || own === null) {
        entries.push({ mark, start: place?.start ?? Infinity, lost: false, moved: false });
        continue;
      }
      const others = await Promise.all(numbers.filter((number) => number !== mark.number).map(async (number) => ({ number, prose: await proseOf(number) })));
      const homes = others.filter(({ prose }) => prose && isWhole(mark.anchor, prose) && locate(mark.anchor, prose));
      if (homes.length === 1) {
        const [{ number, prose }] = homes;
        this.change(novel.slug, mark.id, { number });
        entries.push({ mark: { ...mark, number }, start: locate(mark.anchor, prose).start, lost: false, moved: true });
      } else entries.push({ mark, start: Infinity, lost: true, moved: false });
    }
    return entries.sort((a, b) => a.mark.number - b.mark.number || (a.start === b.start ? 0 : a.start - b.start));
  }
}
