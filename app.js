"use strict";

const page = document.getElementById("page");
const title = document.getElementById("title");
const back = document.getElementById("back");
const typeButton = document.getElementById("type-button");
const typePanel = document.getElementById("type-panel");
const typeSize = document.getElementById("type-size");
const progress = document.getElementById("progress");
const sizes = { min: 14, max: 26, initial: 18 };
let shelf = null;
let offline = "";
let reading = null;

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

function place(slug) {
  return Number(localStorage.getItem(`place:${slug}`)) || 0;
}

function percent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

function resumePoint(novel) {
  const last = lastRead(novel.slug);
  if (!last) return null;
  const ratio = place(novel.slug);
  if (ratio < 0.98) return { number: last, ratio };
  if (last < novel.episodes.length) return { number: last + 1, ratio: 0 };
  return { number: last, ratio: 1 };
}

function setBar({ heading, backTo, backLabel, tools }) {
  title.textContent = heading;
  document.title = heading;
  back.hidden = !backTo;
  if (backTo) {
    back.href = backTo;
    back.replaceChildren(element("span", {}, backLabel));
  }
  typeButton.hidden = !tools;
  progress.hidden = !tools;
  if (!tools) closePanel();
}

function offlineNote() {
  return element("p", { class: "note", id: "offline" }, offline);
}

function showShelf(novels) {
  reading = null;
  setBar({ heading: "서가" });
  const list = element("ul", { class: "shelf" });
  for (const novel of novels) {
    const characters = novel.episodes.reduce((sum, episode) => sum + episode.length, 0);
    const point = resumePoint(novel);
    const facts = element("p", { class: "facts meta" },
      element("span", {}, `${novel.episodes.length}화`),
      element("span", {}, `${characters.toLocaleString()}자`));
    if (point) facts.append(element("span", { class: "reading" }, point.ratio === 1 ? "다 읽음" : `${point.number}화 읽는 중`));
    list.append(element("li", {}, element("a", { href: `#/${novel.slug}` },
      element("h2", {}, novel.title),
      element("p", { class: "description" }, novel.description),
      facts)));
  }
  page.replaceChildren(list, offlineNote());
  window.scrollTo(0, 0);
}

function showContents(novel) {
  reading = null;
  setBar({ heading: novel.title, backTo: "#/", backLabel: "서가" });
  const point = resumePoint(novel);
  const here = point && point.ratio < 1 ? point.number : 0;
  let resume;
  if (!point) resume = element("a", { class: "primary", href: `#/${novel.slug}/1` }, "1화부터 읽기");
  else if (point.ratio === 1) resume = element("a", { class: "primary", href: `#/${novel.slug}/1` }, "다 읽었어요, 1화부터 다시 읽기");
  else if (point.ratio === 0) resume = element("a", { class: "primary", href: `#/${novel.slug}/${here}` }, `${here}화 읽기`);
  else resume = element("a", { class: "primary", href: `#/${novel.slug}/${here}` },
    `${here}화 이어 읽기`, element("span", { class: "meta" }, percent(point.ratio)));
  const list = element("ol", { class: "contents" });
  novel.episodes.forEach((episode, index) => {
    const number = index + 1;
    const state = number === here ? "here" : !point || number > (here || novel.episodes.length) ? "" : "done";
    const row = element("a", { href: `#/${novel.slug}/${number}`, class: state },
      element("span", { class: "number" }, String(number)),
      element("span", {}, episode.title),
      element("span", { class: "meta" }, number === here ? (point.ratio > 0 ? "읽는 중" : "읽을 차례") : `${episode.length.toLocaleString()}자`));
    list.append(element("li", {}, row));
  });
  page.replaceChildren(element("section", { class: "cover" },
    element("h2", {}, novel.title),
    element("p", { class: "description" }, novel.description),
    element("p", { class: "method meta" }, novel.method),
    resume), list);
  window.scrollTo(0, 0);
}

function turnLink(novel, number, direction) {
  const episode = novel.episodes[number - 1];
  const next = direction === "next";
  return element("a", { href: `#/${novel.slug}/${number}`, class: next ? "next primary" : "previous" },
    element("span", { class: "label" }, next ? "다음 화" : "이전 화"),
    element("span", { class: "name" }, episode.title));
}

async function showEpisode(novel, number) {
  const episode = novel.episodes[number - 1];
  setBar({ heading: novel.title, backTo: `#/${novel.slug}`, backLabel: "목차", tools: true });
  let source;
  try {
    const response = await fetch(`novels/${novel.slug}/${episode.file}`);
    if (!response.ok) throw new Error(String(response.status));
    source = await response.text();
  } catch {
    reading = null;
    page.replaceChildren(element("p", { class: "note" },
      "이 화를 불러오지 못했어요. 인터넷에 연결된 상태에서 서가를 한 번 열면 모든 화가 이 기기에 저장돼요."));
    return;
  }
  const blocks = source.trim().split(/\n\s*\n/);
  blocks.shift();
  const text = element("div", { class: "text" });
  for (const block of blocks) {
    text.append(block.trim() === "*" ? element("hr") : element("p", {}, block.trim()));
  }
  const turn = element("nav", { class: "turn" });
  if (number > 1) turn.append(turnLink(novel, number - 1, "previous"));
  if (number < novel.episodes.length) turn.append(turnLink(novel, number + 1, "next"));
  else turn.append(element("a", { href: `#/${novel.slug}`, class: "next primary" },
    element("span", { class: "label" }, "마지막 화"), element("span", { class: "name" }, "목차로")));
  document.title = `${episode.title} · ${novel.title}`;
  page.replaceChildren(element("article", { class: "episode" }, element("h2", {}, episode.title), text, turn));
  const resuming = lastRead(novel.slug) === number ? place(novel.slug) : 0;
  localStorage.setItem(`read:${novel.slug}`, String(number));
  reading = { slug: novel.slug };
  window.scrollTo(0, resuming > 0 && resuming < 0.98 ? resuming * scrollRange() : 0);
  trackScroll();
}

function scrollRange() {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

let scheduled = false;
function trackScroll() {
  if (!reading || scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    if (!reading) return;
    const ratio = Math.min(1, Math.max(0, window.scrollY / scrollRange()));
    progress.firstElementChild.style.transform = `scaleX(${ratio})`;
    localStorage.setItem(`place:${reading.slug}`, ratio.toFixed(4));
  });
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

function currentSize() {
  return Number(localStorage.getItem("text-size")) || sizes.initial;
}

function applyTextSize(size) {
  document.documentElement.style.setProperty("--text-size", `${size}px`);
  localStorage.setItem("text-size", String(size));
  typeSize.value = String(size);
  typePanel.querySelector('[data-size="-1"]').disabled = size <= sizes.min;
  typePanel.querySelector('[data-size="1"]').disabled = size >= sizes.max;
}

function closePanel() {
  typePanel.hidden = true;
  typeButton.setAttribute("aria-expanded", "false");
}

typeButton.addEventListener("click", () => {
  const open = typePanel.hidden;
  typePanel.hidden = !open;
  typeButton.setAttribute("aria-expanded", String(open));
});

typePanel.querySelectorAll("[data-size]").forEach((button) => {
  button.addEventListener("click", () => {
    const anchor = window.scrollY / scrollRange();
    applyTextSize(Math.min(sizes.max, Math.max(sizes.min, currentSize() + Number(button.dataset.size))));
    window.scrollTo(0, anchor * scrollRange());
  });
});

document.addEventListener("click", (event) => {
  if (!typePanel.hidden && !typePanel.contains(event.target) && event.target !== typeButton) closePanel();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") return closePanel();
  if (!reading || event.metaKey || event.ctrlKey || event.altKey) return;
  const link = document.querySelector(event.key === "ArrowLeft" ? ".turn .previous" : event.key === "ArrowRight" ? ".turn .next" : null);
  if (link) location.hash = link.getAttribute("href");
});

async function showOffline() {
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const novels = await loadShelf();
  const files = novels.flatMap((novel) => novel.episodes.map((episode) => `novels/${novel.slug}/${episode.file}`));
  const cache = await caches.open("shelf");
  for (let tries = 0; tries < 60; tries += 1) {
    const saved = (await Promise.all(files.map((file) => cache.match(file)))).filter(Boolean).length;
    offline = saved === files.length ? `${files.length}화 모두 이 기기에 저장됨, 인터넷 없이 읽을 수 있어요` : `오프라인용으로 저장하는 중 ${saved}/${files.length}화`;
    const note = document.getElementById("offline");
    if (note) note.textContent = offline;
    if (saved === files.length) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

applyTextSize(currentSize());
window.addEventListener("scroll", trackScroll, { passive: true });
window.addEventListener("hashchange", route);
route();
showOffline();
