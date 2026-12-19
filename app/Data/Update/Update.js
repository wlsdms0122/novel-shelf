import { episodeURL } from "../Library/Model/Novel.js";

const cacheName = "shelf";

// The service worker's saved copy of the viewer and the episodes, and new versions of the viewer.
export class Update {
  constructor(storage) {
    this.storage = storage;
    this.supported = "serviceWorker" in navigator;
  }

  get build() {
    return document.querySelector('meta[name="build"]')?.content || "";
  }

  get checked() {
    return Number(this.storage.getItem("checked")) || 0;
  }

  async register() {
    if (!this.supported) return;
    await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
  }

  // How many episodes of the list are saved, and the bytes the site keeps.
  async saved(novels) {
    const files = novels.flatMap((novel) => novel.episodes.map((episode) => episodeURL(novel, episode)));
    if (!this.supported) return { saved: 0, total: files.length, bytes: 0 };
    const cache = await caches.open(cacheName);
    const saved = (await Promise.all(files.map((file) => cache.match(file)))).filter(Boolean).length;
    const bytes = saved === files.length && navigator.storage?.estimate ? (await navigator.storage.estimate()).usage || 0 : 0;
    return { saved, total: files.length, bytes };
  }

  // Asks the server for a newer service worker. A newer one installs in the background and `watch` reports it.
  async check() {
    if (!this.supported) return;
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
    this.storage.setItem("checked", String(Date.now()));
  }

  // Downloads the viewer and every episode again. Resolves to whether all of them arrived.
  async saveAll() {
    if (!this.supported) return false;
    await this.check().catch(() => {});
    const ready = await navigator.serviceWorker.ready;
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => resolve(Boolean(event.data?.ok));
      ready.active.postMessage({ type: "refresh" }, [channel.port2]);
      setTimeout(() => resolve(false), 60000);
    });
  }

  // Calls `ready` once a new service worker took over and no longer keeps the files this page runs.
  watch(ready) {
    if (!this.supported) return;
    navigator.serviceWorker.addEventListener("controllerchange", async () => {
      if (await this.outdated()) ready();
    });
  }

  async outdated() {
    const worker = navigator.serviceWorker.controller;
    if (worker && worker.state !== "activated") {
      await new Promise((resolve) => worker.addEventListener("statechange", () => { if (worker.state === "activated") resolve(); }));
    }
    const cache = await caches.open(cacheName);
    return (await Promise.all(viewerFiles().map((url) => cache.match(url)))).some((hit) => !hit);
  }
}

function viewerFiles() {
  const links = [...document.querySelectorAll('link[rel="stylesheet"], script[src]')].map((node) => node.href || node.src);
  const map = document.querySelector('script[type="importmap"]');
  const modules = map ? Object.values(JSON.parse(map.textContent).imports).map((url) => new URL(url, document.baseURI).href) : [];
  return [...links, ...modules];
}
