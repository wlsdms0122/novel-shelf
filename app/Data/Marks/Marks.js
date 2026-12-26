import { episodeProse, filePlace } from "../Library/Model/Novel.js";
import { anchorAt, isWhole, locate } from "./Model/Anchor.js";

// The comments on passages of each novel, kept on this device.
// A mark is { id, number, anchor, comment, origin }. `number` is the episode it is in, and `origin` is where the passage was when it was marked, as { version, line, column } of the episode's file.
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

  // Marks the prose from `start` to `end` in a `version` of the text of an episode. Marks it touches become one with it, comments included.
  // Returns the mark and those it took the place of, as { mark, replaced }.
  draw(slug, number, { text, version }, start, end) {
    const prose = episodeProse(text);
    const touching = this.placed(slug, number, prose).filter((place) => place.start < end && place.end > start);
    const replaced = touching.map((place) => place.mark);
    const from = Math.min(start, ...touching.map((place) => place.start));
    const mark = {
      id: Date.now().toString(36),
      number,
      anchor: anchorAt(prose, from, Math.max(end, ...touching.map((place) => place.end))),
      comment: replaced.map((other) => other.comment).filter(Boolean).join("\n"),
      origin: { version, ...filePlace(text, from) },
    };
    this.save(slug, [...this.of(slug).filter((other) => !replaced.some(({ id }) => id === other.id)), mark]);
    return { mark, replaced };
  }

  change(slug, id, patch) {
    this.save(slug, this.of(slug).map((mark) => (mark.id === id ? { ...mark, ...patch } : mark)));
  }

  remove(slug, marks) {
    this.save(slug, this.of(slug).filter((other) => !marks.some(({ id }) => id === other.id)));
  }

  restore(slug, marks) {
    this.remove(slug, marks);
    this.save(slug, [...this.of(slug), ...marks]);
  }

  save(slug, marks) {
    if (marks.length) this.storage.setItem(`marks:${slug}`, JSON.stringify(marks));
    else this.storage.removeItem(`marks:${slug}`);
  }

  // Every mark of a novel looked up in its text, in reading order, as { mark, start, place, lost, moved }. `place` is where it is in the episode's file now, or null.
  // A mark missing from its episode moves to the only other episode that holds it unchanged, and is lost without one.
  // `textOf` resolves to the text of an episode by number. A mark whose episode cannot be read is not lost.
  async gather(novel, textOf) {
    const texts = new Map();
    const read = (number) => {
      if (!texts.has(number)) texts.set(number, textOf(number).catch(() => null));
      return texts.get(number);
    };
    const proseOf = async (number) => {
      const text = await read(number);
      return text === null ? null : episodeProse(text);
    };
    const found = async (mark, start, moved) => ({ mark, start, place: filePlace(await read(mark.number), start), lost: false, moved });
    const numbers = novel.episodes.map((_, index) => index + 1);
    const entries = [];
    for (const mark of this.of(novel.slug)) {
      const own = numbers.includes(mark.number) ? await proseOf(mark.number) : "";
      const place = own && locate(mark.anchor, own);
      if (place) {
        entries.push(await found(mark, place.start, false));
        continue;
      }
      if (own === null) {
        entries.push({ mark, start: Infinity, place: null, lost: false, moved: false });
        continue;
      }
      const others = await Promise.all(numbers.filter((number) => number !== mark.number).map(async (number) => ({ number, prose: await proseOf(number) })));
      const homes = others.filter(({ prose }) => prose && isWhole(mark.anchor, prose) && locate(mark.anchor, prose));
      if (homes.length === 1) {
        const [{ number, prose }] = homes;
        this.change(novel.slug, mark.id, { number });
        entries.push(await found({ ...mark, number }, locate(mark.anchor, prose).start, true));
      } else entries.push({ mark, start: Infinity, place: null, lost: true, moved: false });
    }
    return entries.sort((a, b) => a.mark.number - b.mark.number || (a.start === b.start ? 0 : a.start - b.start));
  }
}
