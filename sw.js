"use strict";

const CACHE = "shelf";
const INDEX = "novels/index.json";
const VIEWER = ["app/App/App.css?v=aca098a129cd", "app/App/App.js?v=a8c0a711b9e9", "app/Data/Library/Library.js?v=f973d1ca5254", "app/Data/Library/Model/Novel.js?v=2bf761d56844", "app/Data/Library/Model/Sentence.js?v=35efef8af349", "app/Data/Marks/Marks.js?v=9e105382b463", "app/Data/Marks/Model/Anchor.js?v=05db30bbe864", "app/Data/Reading/Reading.js?v=62c8dca366c9", "app/Data/Settings/Settings.js?v=ec78281d127f", "app/Data/Update/Update.js?v=1e54d9c866d3", "app/Navigation/BackSwipe.js?v=fa63205e8bff", "app/Navigation/CoverFlight.js?v=413700264373", "app/Navigation/Navigation.css?v=e58584899d77", "app/Navigation/Navigation.js?v=4dcfcd3f9c43", "app/Navigation/Transition.js?v=2ccb13438abc", "app/Paging/Curl/Curl.css?v=c3170d729ed1", "app/Paging/Curl/Curl.js?v=56cdf15ce460", "app/Paging/Curl/Model/Fold.js?v=581da2d91a5f", "app/Paging/Gesture/Gesture.js?v=814e83f46781", "app/Paging/Motion/Motion.js?v=6e9d6741405d", "app/Paging/Pager/Pager.js?v=bee05bf20d92", "app/Screen/Book/Book.css?v=129f976cb515", "app/Screen/Book/Book.js?v=837ba300b983", "app/Screen/Comment/Comment.css?v=7852a7e29055", "app/Screen/Comment/Comment.js?v=3e9c59b02778", "app/Screen/EpisodeText/EpisodeText.css?v=a25fc9032641", "app/Screen/EpisodeText/EpisodeText.js?v=5db6cfa3ac27", "app/Screen/Marking/Marking.css?v=ece0c1f44804", "app/Screen/Marking/Marking.js?v=4b621d80e384", "app/Screen/Marks/Marks.css?v=d5c2c784b935", "app/Screen/Marks/Marks.js?v=2a8e22d07855", "app/Screen/Reader/Reader.css?v=d019448f7426", "app/Screen/Reader/Reader.js?v=13cabca11f8e", "app/Screen/ReaderSettings/ReaderSettings.js?v=7b13c2f96a38", "app/Screen/Settings/Settings.css?v=ae8863db654a", "app/Screen/Settings/Settings.js?v=a26af0d00f10", "app/Screen/Shelf/Shelf.css?v=55f3fe322341", "app/Screen/Shelf/Shelf.js?v=a61b6c05bc67", "app/Screen/Storage/Storage.css?v=1c4769fc3b07", "app/Screen/Storage/Storage.js?v=ef2bdc6023e8", "app/Screen/ViewSettings/ViewSettings.css?v=5f3c0318bb5a", "app/Screen/ViewSettings/ViewSettings.js?v=b5b66b68c136", "app/UI/Bar/Bar.css?v=f53f2a6e4c6d", "app/UI/Bar/Bar.js?v=3af946b27258", "app/UI/Control/Control.css?v=4719b395f5b6", "app/UI/Control/Control.js?v=9193ac8646d8", "app/UI/Cover/Cover.css?v=5b453a0d2930", "app/UI/Cover/Cover.js?v=bc3c24dcfb89", "app/UI/Element/Element.js?v=6cf7faf48623", "app/UI/Format/Format.js?v=d38ae34680ea", "app/UI/Icon/Icon.js?v=ddec65b74527", "app/UI/Marble/Marble.js?v=32dbf6be9779", "app/UI/Menu/Menu.css?v=2356e193dae0", "app/UI/Menu/Menu.js?v=5b8c6e2afaed", "app/UI/Progress/Progress.css?v=9ce87c66fe68", "app/UI/Progress/Progress.js?v=25ce912c07de", "app/UI/Screen/Screen.css?v=05368594fdc5", "app/UI/Screen/Screen.js?v=f8426e3e2642", "app/UI/Sheet/Sheet.css?v=c77a4dd9555c", "app/UI/Sheet/Sheet.js?v=6ec6f89bdb12", "app/UI/Theme/Theme.css?v=a9399bdaa721", "app/UI/Theme/Theme.js?v=664e162079c5", "app/UI/Toast/Toast.css?v=c56b0649bc7a", "app/UI/Toast/Toast.js?v=2086e963218a"];
const SHELL = ["./", "index.html", "manifest.json", INDEX, "icon/apple-touch-icon.png", "icon/icon-192.png", "icon/icon-512.png", ...VIEWER];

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
