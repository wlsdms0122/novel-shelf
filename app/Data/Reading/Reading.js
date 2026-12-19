import { totalLength } from "../Library/Model/Novel.js";

const finished = 0.98;

// Where the reader is in each novel, kept on this device.
export class Reading {
  constructor(storage) {
    this.storage = storage;
  }

  lastRead(slug) {
    return Number(this.storage.getItem(`read:${slug}`)) || 0;
  }

  place(slug) {
    return Number(this.storage.getItem(`place:${slug}`)) || 0;
  }

  opened(slug) {
    return Number(this.storage.getItem(`opened:${slug}`)) || 0;
  }

  // Read ratio of each episode number.
  progress(slug) {
    try {
      const saved = JSON.parse(this.storage.getItem(`progress:${slug}`));
      if (saved) return saved;
    } catch {}
    const last = this.lastRead(slug);
    const seeded = {};
    for (let number = 1; number < last; number += 1) seeded[number] = 1;
    if (last) seeded[last] = this.place(slug);
    return seeded;
  }

  open(slug, number) {
    this.storage.setItem(`read:${slug}`, String(number));
    this.storage.setItem(`opened:${slug}`, String(Date.now()));
  }

  // Saves the place in the open episode; `counts` also records it as read that far.
  mark(slug, number, ratio, counts) {
    this.storage.setItem(`place:${slug}`, ratio.toFixed(4));
    if (!counts) return;
    const map = this.progress(slug);
    if ((map[number] || 0) >= ratio) return;
    map[number] = Number(ratio.toFixed(4));
    this.storage.setItem(`progress:${slug}`, JSON.stringify(map));
  }

  // The episode and ratio to open next, or null before the first read. A ratio of 1 means the novel is finished.
  resumePoint(novel) {
    const last = this.lastRead(novel.slug);
    if (!last) return null;
    const ratio = this.place(novel.slug);
    if (ratio < finished) return { number: last, ratio };
    if (last < novel.episodes.length) return { number: last + 1, ratio: 0 };
    return { number: last, ratio: 1 };
  }

  readRatio(novel) {
    const seen = this.progress(novel.slug);
    const read = novel.episodes.reduce((sum, episode, index) => {
      const ratio = seen[index + 1] || 0;
      return sum + episode.length * (ratio >= finished ? 1 : ratio);
    }, 0);
    return read / totalLength(novel);
  }

  episodeState(slug, number) {
    const ratio = this.progress(slug)[number] || 0;
    return { ratio, done: ratio >= finished };
  }

  recent(novels) {
    return novels.filter((novel) => this.resumePoint(novel)).sort((a, b) => this.opened(b.slug) - this.opened(a.slug))[0] || null;
  }
}
