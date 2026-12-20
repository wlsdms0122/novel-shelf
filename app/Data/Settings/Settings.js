export const defaults = { mode: "curl", size: 18, font: "serif", leading: "normal", margin: "normal", align: "justify", theme: "auto", brightness: 100, awake: "off" };
export const sizes = { min: 14, max: 28 };
export const leadings = { tight: 1.6, normal: 1.85, loose: 2.1 };
export const margins = { narrow: 16, normal: 24, wide: 36 };

// How the reader looks, kept on this device.
export class Settings {
  constructor(storage) {
    this.storage = storage;
    this.values = this.load();
    this.listeners = [];
  }

  // Returns a function that stops listening.
  listen(listener) {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((other) => other !== listener); };
  }

  change(patch) {
    this.values = { ...this.values, ...patch };
    this.storage.setItem("settings", JSON.stringify(this.values));
    for (const listener of this.listeners) listener(this.values, patch);
  }

  reset() {
    this.change({ ...defaults });
  }

  load() {
    let saved = {};
    try { saved = JSON.parse(this.storage.getItem("settings")) || {}; } catch {}
    const legacySize = Number(this.storage.getItem("text-size"));
    if (!saved.size && legacySize) saved.size = legacySize;
    if (saved.mode === "page") saved.mode = "curl";
    return { ...defaults, ...saved };
  }
}
