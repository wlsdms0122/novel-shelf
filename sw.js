"use strict";

const CACHE = "shelf";
const INDEX = "novels/index.json";
const SHELL = ["./", "index.html", "app.js?v=fc0e42224f4b", "cover.js?v=4f3dc5300036", "style.css?v=9913164e1b33", "manifest.json", INDEX,
  "icon/apple-touch-icon.png", "icon/icon-192.png", "icon/icon-512.png"];

function episodeURL(novel, episode) {
  return `novels/${novel.slug}/${episode.file}?v=${episode.version}`;
}

async function store(cache, url) {
  const response = await fetch(url, { cache: "reload" });
  if (!response.ok) throw new Error(url);
  await cache.put(url, response);
}

// Makes the saved episodes exactly the ones the index lists. Resolves to whether every one is saved.
async function mirror(cache, index) {
  const novels = await index.json();
  const wanted = new Set(novels.flatMap((novel) =>
    novel.episodes.map((episode) => new URL(episodeURL(novel, episode), self.registration.scope).href)));
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.includes("/novels/") && !path.endsWith(`/${INDEX}`) && !wanted.has(request.url)) await cache.delete(request);
  }
  const missing = [];
  for (const url of wanted) if (!(await cache.match(url))) missing.push(url);
  const results = await Promise.allSettled(missing.map((url) => store(cache, url)));
  return results.every((result) => result.status === "fulfilled");
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })));
    await mirror(cache, await cache.match(INDEX));
    await self.skipWaiting();
  })());
});

// Drops viewer files of earlier versions.
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const shell = new Set(SHELL.map((url) => new URL(url, self.registration.scope).href));
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (url.searchParams.has("v") && !url.pathname.includes("/novels/") && !shell.has(request.url)) await cache.delete(request);
  }
  await self.clients.claim();
})()));

// Online, the shell and the index always come fresh; the saved copy answers when offline or after a slow network.
async function freshFirst(event, cache, isIndex) {
  const url = event.request.url;
  const saved = await cache.match(url, { ignoreSearch: true });
  const network = fetch(url, { cache: "no-cache" }).then(async (response) => {
    if (!response.ok) throw new Error(String(response.status));
    await cache.put(url, response.clone());
    if (isIndex) event.waitUntil(mirror(cache, response.clone()));
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const slow = new Promise((resolve) => setTimeout(resolve, 4000)).then(() => saved || network);
  try {
    return await Promise.race([network, slow]);
  } catch {
    return saved || Response.error();
  }
}

async function savedFirst(request, cache) {
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (url.searchParams.has("v")) return savedFirst(request, cache);
    return freshFirst(event, cache, url.pathname.endsWith(`/${INDEX}`));
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "refresh") return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(SHELL.map((url) => store(cache, url)));
      port.postMessage({ ok: await mirror(cache, await cache.match(INDEX)) });
    } catch {
      port.postMessage({ ok: false });
    }
  })());
});
