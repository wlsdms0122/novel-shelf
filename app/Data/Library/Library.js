import { episodeURL } from "./Model/Novel.js";

// The list of novels the viewer reads, and their episode texts.
export class Library {
  constructor(url) {
    this.url = url;
    this.novels = null;
  }

  async load() {
    if (!this.novels) this.novels = await this.fetchList();
    return this.novels;
  }

  // Fetches the list again. Resolves to the added episode count, or null when nothing changed.
  async reload() {
    const fresh = await this.fetchList();
    const before = this.novels;
    if (JSON.stringify(fresh) === JSON.stringify(before)) return null;
    this.novels = fresh;
    const count = (novels) => (novels || []).reduce((sum, novel) => sum + novel.episodes.length, 0);
    return Math.max(0, count(fresh) - count(before));
  }

  async episodeText(novel, episode) {
    const response = await fetch(episodeURL(novel, episode));
    if (!response.ok) throw new Error(String(response.status));
    return response.text();
  }

  async fetchList() {
    const response = await fetch(this.url, { cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
}
