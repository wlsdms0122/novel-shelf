"use strict";

const CACHE = "shelf";
const SHELL = ["./", "index.html", "app.js", "style.css", "manifest.json", "novels/index.json",
  "icon/apple-touch-icon.png", "icon/icon-192.png", "icon/icon-512.png"];

async function saveEpisodes(cache, index) {
  const novels = await index.json();
  const missing = [];
  for (const novel of novels) {
    for (const episode of novel.episodes) {
      const url = `novels/${novel.slug}/${episode.file}`;
      if (!(await cache.match(url))) missing.push(url);
    }
  }
  await cache.addAll(missing);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    await saveEpisodes(cache, await cache.match("novels/index.json"));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    const network = fetch(request).then(async (response) => {
      if (response.ok) {
        await cache.put(request, response.clone());
        if (new URL(request.url).pathname.endsWith("/novels/index.json")) await saveEpisodes(cache, response.clone());
      }
      return response;
    });
    event.waitUntil(network.catch(() => {}));
    return cached || network;
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "refresh") return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const fresh = async (url) => {
        const response = await fetch(url, { cache: "reload" });
        if (!response.ok) throw new Error(url);
        await cache.put(url, response);
      };
      await Promise.all(SHELL.map(fresh));
      const novels = await (await cache.match("novels/index.json")).json();
      const episodes = novels.flatMap((novel) => novel.episodes.map((episode) => `novels/${novel.slug}/${episode.file}`));
      await Promise.all(episodes.map(fresh));
      port.postMessage({ ok: true });
    } catch {
      port.postMessage({ ok: false });
    }
  })());
});
