"use strict";

const page = document.getElementById("page");
let shelf = null;

async function loadShelf() {
  if (!shelf) {
    const response = await fetch("novels/index.json", { cache: "no-cache" });
    shelf = await response.json();
  }
  return shelf;
}

function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function lastRead(slug) {
  return Number(localStorage.getItem(`read:${slug}`)) || 0;
}

function showShelf(novels) {
  document.title = "Novel Shelf";
  const list = element("ul", { class: "shelf" });
  for (const novel of novels) {
    const characters = novel.episodes.reduce((sum, episode) => sum + episode.length, 0);
    list.append(element("li", {},
      element("a", { href: `#/${novel.slug}` }, novel.title),
      element("p", { class: "description" }, novel.description),
      element("p", { class: "meta" }, `${novel.episodes.length}화 · ${characters.toLocaleString()}자 · ${novel.method}`)));
  }
  page.replaceChildren(element("h1", {}, "서가"), list);
}

function showContents(novel) {
  document.title = novel.title;
  const last = lastRead(novel.slug);
  const list = element("ol", { class: "contents" });
  novel.episodes.forEach((episode, index) => {
    const number = index + 1;
    list.append(element("li", {},
      element("a", { href: `#/${novel.slug}/${number}`, class: number === last ? "last" : "" },
        element("span", {}, episode.title),
        element("span", { class: "meta" }, `${episode.length.toLocaleString()}자`))));
  });
  const header = [
    element("h1", {}, novel.title),
    element("p", { class: "description" }, novel.description),
    element("p", { class: "method" }, novel.method),
  ];
  if (last) header.push(element("a", { class: "resume", href: `#/${novel.slug}/${last}` }, `${last}화부터 이어 읽기`));
  page.replaceChildren(...header, list);
}

async function showEpisode(novel, number) {
  const episode = novel.episodes[number - 1];
  const response = await fetch(`novels/${novel.slug}/${episode.file}`);
  const blocks = (await response.text()).trim().split(/\n\s*\n/);
  blocks.shift();
  const text = element("div", { class: "text" });
  for (const block of blocks) {
    text.append(block.trim() === "*" ? element("hr") : element("p", {}, block.trim()));
  }
  const turn = element("nav", { class: "turn" },
    number > 1 ? element("a", { href: `#/${novel.slug}/${number - 1}` }, "← 이전 화") : element("span"),
    element("a", { href: `#/${novel.slug}` }, "목차"),
    number < novel.episodes.length ? element("a", { href: `#/${novel.slug}/${number + 1}` }, "다음 화 →") : element("span"));
  document.title = `${episode.title} · ${novel.title}`;
  page.replaceChildren(element("article", { class: "episode" }, element("h1", {}, episode.title), text, turn));
  localStorage.setItem(`read:${novel.slug}`, String(number));
  window.scrollTo(0, 0);
}

async function route() {
  const [slug, number] = location.hash.replace(/^#\/?/, "").split("/");
  const novels = await loadShelf();
  const novel = novels.find((candidate) => candidate.slug === slug);
  if (!novel) return showShelf(novels);
  const index = Number(number);
  if (index >= 1 && index <= novel.episodes.length) return showEpisode(novel, index);
  showContents(novel);
}

function applyTextSize(size) {
  document.documentElement.style.setProperty("--text-size", `${size}px`);
  localStorage.setItem("text-size", String(size));
}

document.querySelectorAll("[data-size]").forEach((button) => {
  button.addEventListener("click", () => {
    const current = Number(localStorage.getItem("text-size")) || 18;
    applyTextSize(Math.min(26, Math.max(14, current + Number(button.dataset.size))));
  });
});

async function showOffline() {
  if (!("serviceWorker" in navigator)) return;
  const status = document.getElementById("offline");
  await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const novels = await loadShelf();
  const files = novels.flatMap((novel) => novel.episodes.map((episode) => `novels/${novel.slug}/${episode.file}`));
  const cache = await caches.open("shelf");
  for (let tries = 0; tries < 60; tries += 1) {
    const saved = (await Promise.all(files.map((file) => cache.match(file)))).filter(Boolean).length;
    status.textContent = saved === files.length ? "오프라인 저장됨" : `저장 중 ${saved}/${files.length}`;
    if (saved === files.length) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

applyTextSize(Number(localStorage.getItem("text-size")) || 18);
window.addEventListener("hashchange", route);
route();
showOffline();
