"use strict";

const $ = (id) => document.getElementById(id);
const page = $("page");
const scroller = $("scroller");
const reader = $("reader");
const viewport = $("viewport");
const flow = $("flow");
const sheet = $("sheet");
const scrubber = $("scrubber");

const defaults = { mode: "page", size: 18, font: "serif", leading: "normal", margin: "normal", align: "justify", theme: "auto", awake: "off" };
const sizes = { min: 14, max: 28 };
const leadings = { tight: 1.6, normal: 1.85, loose: 2.1 };
const margins = { narrow: 16, normal: 24, wide: 36 };
const themeColors = { white: "#fdfcfa", paper: "#f7f3ec", dark: "#1c1a17" };

let shelf = null;
let offline = "";
let settings = loadSettings();
let current = null;
let wakeLock = null;

function episodeURL(novel, episode) {
  return `novels/${novel.slug}/${episode.file}?v=${episode.version}`;
}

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

function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("settings")) || {}; } catch {}
  const legacySize = Number(localStorage.getItem("text-size"));
  if (!saved.size && legacySize) saved.size = legacySize;
  return { ...defaults, ...saved };
}

function saveSettings() {
  localStorage.setItem("settings", JSON.stringify(settings));
}

// Reading place

function lastRead(slug) {
  return Number(localStorage.getItem(`read:${slug}`)) || 0;
}

function place(slug) {
  return Number(localStorage.getItem(`place:${slug}`)) || 0;
}

function percent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

function progress(slug) {
  try {
    const saved = JSON.parse(localStorage.getItem(`progress:${slug}`));
    if (saved) return saved;
  } catch {}
  const last = lastRead(slug);
  const seeded = {};
  for (let number = 1; number < last; number += 1) seeded[number] = 1;
  if (last) seeded[last] = place(slug);
  return seeded;
}

function recordProgress(slug, number, ratio) {
  const map = progress(slug);
  if ((map[number] || 0) >= ratio) return;
  map[number] = Number(ratio.toFixed(4));
  localStorage.setItem(`progress:${slug}`, JSON.stringify(map));
}

function resumePoint(novel) {
  const last = lastRead(novel.slug);
  if (!last) return null;
  const ratio = place(novel.slug);
  if (ratio < 0.98) return { number: last, ratio };
  if (last < novel.episodes.length) return { number: last + 1, ratio: 0 };
  return { number: last, ratio: 1 };
}

// Shelf and contents

function setBar(heading, backTo, backLabel) {
  $("title").textContent = heading;
  document.title = heading;
  const back = $("back");
  back.hidden = !backTo;
  if (backTo) {
    back.href = backTo;
    back.replaceChildren(element("span", {}, backLabel));
  }
}

function leaveReader() {
  if (!current) return;
  current = null;
  reader.hidden = true;
  closeSheet();
  document.body.classList.remove("reading");
  $("bar").hidden = false;
  scroller.hidden = false;
  releaseWake();
}

function showShelf(novels) {
  leaveReader();
  setBar("서가");
  const list = element("ul", { class: "shelf" });
  for (const novel of novels) {
    const characters = novel.episodes.reduce((sum, episode) => sum + episode.length, 0);
    const point = resumePoint(novel);
    const facts = element("p", { class: "facts meta" },
      element("span", {}, `${novel.episodes.length}화`),
      element("span", {}, `${characters.toLocaleString()}자`));
    if (point) facts.append(element("span", { class: "reading-now" }, point.ratio === 1 ? "다 읽음" : `${point.number}화 읽는 중`));
    list.append(element("li", {}, element("a", { href: `#/${novel.slug}` },
      element("h2", {}, novel.title),
      element("p", { class: "description" }, novel.description),
      facts)));
  }
  page.replaceChildren(list, storagePanel());
  scroller.scrollTop = 0;
}

function showContents(novel) {
  leaveReader();
  setBar(novel.title, "#/", "서가");
  const point = resumePoint(novel);
  const here = point && point.ratio < 1 ? point.number : 0;
  let resume;
  if (!point) resume = element("a", { class: "primary", href: `#/${novel.slug}/1` }, "1화부터 읽기");
  else if (point.ratio === 1) resume = element("a", { class: "primary", href: `#/${novel.slug}/1` }, "다 읽었어요, 1화부터 다시 읽기");
  else if (point.ratio === 0) resume = element("a", { class: "primary", href: `#/${novel.slug}/${here}` }, `${here}화 읽기`);
  else resume = element("a", { class: "primary", href: `#/${novel.slug}/${here}` },
    `${here}화 이어 읽기`, element("span", { class: "meta" }, percent(point.ratio)));
  const list = element("ol", { class: "contents" });
  const seen = progress(novel.slug);
  novel.episodes.forEach((episode, index) => {
    const number = index + 1;
    const read = seen[number] || 0;
    const state = number === here ? "here" : read >= 0.98 ? "done" : "";
    let side = `${episode.length.toLocaleString()}자`;
    if (number === here) side = point.ratio > 0 ? `읽는 중 ${percent(point.ratio)}` : "읽을 차례";
    else if (read >= 0.98) side = "다 읽음";
    else if (read > 0) side = `${percent(read)} 읽음`;
    list.append(element("li", {}, element("a", { href: `#/${novel.slug}/${number}`, class: state },
      element("span", { class: "number" }, String(number)),
      element("span", {}, episode.title),
      element("span", { class: "meta" }, side))));
  });
  page.replaceChildren(element("section", { class: "cover" },
    element("h2", {}, novel.title),
    element("p", { class: "description" }, novel.description),
    element("p", { class: "method meta" }, novel.method),
    resume), list);
  scroller.scrollTop = 0;
}

// Reader

function episodeHref(novel, number) {
  return `#/${novel.slug}/${number}`;
}

function setStep(link, novel, number) {
  const exists = number >= 1 && number <= novel.episodes.length;
  link.setAttribute("aria-disabled", String(!exists));
  if (exists) link.href = episodeHref(novel, number);
  else link.removeAttribute("href");
}

async function showEpisode(novel, number, from) {
  const episode = novel.episodes[number - 1];
  let source;
  try {
    const response = await fetch(episodeURL(novel, episode));
    if (!response.ok) throw new Error(String(response.status));
    source = await response.text();
  } catch {
    leaveReader();
    setBar(novel.title, `#/${novel.slug}`, "목차");
    page.replaceChildren(element("p", { class: "note" },
      "이 화를 불러오지 못했어요. 인터넷에 연결된 상태에서 서가를 한 번 열면 모든 화가 이 기기에 저장돼요."));
    return;
  }
  const blocks = source.trim().split(/\n\s*\n/);
  blocks.shift();
  const nodes = [element("h2", {}, episode.title)];
  for (const block of blocks) nodes.push(block.trim() === "*" ? element("hr") : element("p", {}, block.trim()));
  const ending = element("div", { class: "ending" });
  if (number < novel.episodes.length) {
    ending.append(element("span", { class: "meta" }, `${number}화 끝`),
      element("a", { class: "next-episode", href: episodeHref(novel, number + 1), "data-nav": "replace" },
        element("span", { class: "meta" }, "다음 화"), element("span", {}, novel.episodes[number].title)));
  } else {
    ending.append(element("span", { class: "meta" }, "마지막 화예요"),
      element("a", { class: "next-episode", href: `#/${novel.slug}`, "data-nav": "back" }, element("span", {}, "목차로")));
  }
  nodes.push(ending);
  flow.replaceChildren(...nodes);

  const wasReading = Boolean(current);
  const resuming = from === "end" ? 1 : lastRead(novel.slug) === number ? place(novel.slug) : 0;
  current = { novel, number, page: 0, pages: 1, tracking: from !== "end" };
  localStorage.setItem(`read:${novel.slug}`, String(number));
  document.title = `${episode.title} · ${novel.title}`;
  $("reader-title").textContent = episode.title;
  $("reader-back").href = `#/${novel.slug}`;
  setStep($("previous-episode"), novel, number - 1);
  setStep($("next-episode"), novel, number + 1);

  $("bar").hidden = true;
  scroller.hidden = true;
  reader.hidden = false;
  document.body.classList.add("reading");
  if (from === "end") history.replaceState(history.state, "", episodeHref(novel, number));
  layout(resuming >= 0.98 && from !== "end" ? 0 : resuming);
  current.startTop = viewport.scrollTop;
  if (!wasReading) showChrome();
  holdWake();
}

function pageWidth() {
  return viewport.clientWidth;
}

function layout(ratio = currentRatio()) {
  if (!current) return;
  reader.classList.toggle("page-mode", settings.mode === "page");
  reader.classList.toggle("scroll-mode", settings.mode === "scroll");
  if (settings.mode === "page") {
    const width = pageWidth();
    const margin = margins[settings.margin];
    flow.style.columnWidth = `${width - margin * 2}px`;
    flow.style.columnGap = `${margin * 2}px`;
    flow.style.transform = "translateX(0)";
    current.pages = Math.max(1, Math.round(flow.scrollWidth / width));
    goToPage(Math.round(ratio * (current.pages - 1)));
  } else {
    flow.style.columnWidth = "";
    flow.style.columnGap = "";
    flow.style.transform = "";
    viewport.scrollTop = ratio * scrollRange();
    update();
  }
}

function scrollRange() {
  return Math.max(1, viewport.scrollHeight - viewport.clientHeight);
}

function currentRatio() {
  if (!current) return 0;
  if (settings.mode === "page") return current.pages > 1 ? current.page / (current.pages - 1) : 0;
  return Math.min(1, Math.max(0, viewport.scrollTop / scrollRange()));
}

function goToPage(index) {
  current.page = Math.min(current.pages - 1, Math.max(0, index));
  flow.style.transform = `translateX(${-current.page * pageWidth()}px)`;
  update();
}

function update() {
  if (!current) return;
  const ratio = currentRatio();
  localStorage.setItem(`place:${current.novel.slug}`, ratio.toFixed(4));
  if (current.tracking) recordProgress(current.novel.slug, current.number, ratio);
  if (settings.mode === "page") {
    const label = `${current.page + 1} / ${current.pages}`;
    $("folio").textContent = label;
    $("position").textContent = `${label}쪽`;
    scrubber.max = String(current.pages - 1);
    scrubber.value = String(current.page);
  } else {
    $("folio").textContent = percent(ratio);
    $("position").textContent = percent(ratio);
    scrubber.max = "1000";
    scrubber.value = String(Math.round(ratio * 1000));
  }
}

function turn(direction) {
  if (!current) return;
  const { novel, number } = current;
  reader.classList.remove("chrome");
  current.tracking = true;
  if (settings.mode === "page") {
    const target = current.page + direction;
    if (target >= 0 && target < current.pages) return goToPage(target);
  } else {
    const step = viewport.clientHeight * 0.9 * direction;
    const atEdge = direction > 0 ? viewport.scrollTop >= scrollRange() - 1 : viewport.scrollTop <= 0;
    if (!atEdge) return viewport.scrollBy({ top: step });
  }
  const next = number + direction;
  if (next < 1 || next > novel.episodes.length) return;
  navigate(episodeHref(novel, next) + (direction < 0 ? "/end" : ""), "replace");
}

let chromeAt = 0;
function showChrome() {
  chromeAt = viewport.scrollTop;
  reader.classList.add("chrome");
}

function toggleChrome() {
  if (sheetOpen()) return closeSheet();
  if (reader.classList.contains("chrome")) reader.classList.remove("chrome");
  else showChrome();
}

// Touch: tap zones and swipes in page mode, taps in scroll mode

let press = null;
viewport.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary) return;
  press = { x: event.clientX, y: event.clientY, edge: event.clientX < 24 };
});
viewport.addEventListener("pointercancel", () => { press = null; });
viewport.addEventListener("pointerup", (event) => {
  if (!press || !event.isPrimary) return;
  const dx = event.clientX - press.x;
  const dy = event.clientY - press.y;
  const edge = press.edge && dx > 10;
  press = null;
  if (event.target.closest("a, button")) return;
  if (edge) return;
  if (settings.mode === "page" && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return turn(dx < 0 ? 1 : -1);
  if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
  if (sheetOpen()) return closeSheet();
  if (settings.mode === "scroll") return toggleChrome();
  const x = event.clientX / window.innerWidth;
  if (x < 0.3) turn(-1);
  else if (x > 0.7) turn(1);
  else toggleChrome();
});
viewport.addEventListener("scroll", () => {
  if (settings.mode === "scroll") {
    if (current && !current.tracking && Math.abs(viewport.scrollTop - current.startTop) > 40) current.tracking = true;
    if (!sheetOpen() && Math.abs(viewport.scrollTop - chromeAt) > 40) reader.classList.remove("chrome");
    requestAnimationFrame(update);
  }
}, { passive: true });

scrubber.addEventListener("input", () => {
  if (!current) return;
  current.tracking = true;
  if (settings.mode === "page") goToPage(Number(scrubber.value));
  else { viewport.scrollTop = (Number(scrubber.value) / 1000) * scrollRange(); update(); }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { if (sheetOpen()) closeSheet(); else reader.classList.remove("chrome"); return; }
  if (!current || sheetOpen() || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target === scrubber) return;
  if (["ArrowRight", "PageDown", " "].includes(event.key)) { event.preventDefault(); turn(event.shiftKey && event.key === " " ? -1 : 1); }
  if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); turn(-1); }
});

// Settings

function applySettings() {
  const root = document.documentElement;
  root.style.setProperty("--text-size", `${settings.size}px`);
  root.style.setProperty("--leading", String(leadings[settings.leading]));
  root.style.setProperty("--margin", `${margins[settings.margin]}px`);
  root.style.setProperty("--align", settings.align);
  root.style.setProperty("--word-break", settings.align === "justify" ? "normal" : "keep-all");
  root.style.setProperty("--reading-font", settings.font === "serif" ? "var(--serif)" : "var(--sans)");
  if (settings.theme === "auto") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", settings.theme);
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    const dark = meta.media.includes("dark");
    meta.content = settings.theme === "auto" ? (dark ? themeColors.dark : themeColors.paper) : themeColors[settings.theme];
  });
  document.querySelectorAll("[data-setting]").forEach((group) => {
    group.querySelectorAll("button").forEach((button) => {
      button.type = "button";
      button.setAttribute("aria-pressed", String(settings[group.dataset.setting] === button.dataset.value));
    });
  });
  $("size-value").value = String(settings.size);
  $("size-down").disabled = settings.size <= sizes.min;
  $("size-up").disabled = settings.size >= sizes.max;
}

function changeSettings(change) {
  const ratio = currentRatio();
  settings = { ...settings, ...change };
  saveSettings();
  applySettings();
  layout(ratio);
  if ("awake" in change) settings.awake === "on" ? holdWake() : releaseWake();
}

document.querySelectorAll("[data-setting]").forEach((group) => {
  group.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) changeSettings({ [group.dataset.setting]: button.dataset.value });
  });
});
$("size-down").addEventListener("click", () => changeSettings({ size: Math.max(sizes.min, settings.size - 1) }));
$("size-up").addEventListener("click", () => changeSettings({ size: Math.min(sizes.max, settings.size + 1) }));
$("settings-reset").addEventListener("click", () => changeSettings({ ...defaults }));

function sheetOpen() {
  return reader.classList.contains("sheet-open");
}

function openSheet() {
  sheet.inert = false;
  sheet.style.removeProperty("--drag");
  reader.classList.add("sheet-open");
  showChrome();
  $("settings-button").setAttribute("aria-expanded", "true");
}

function closeSheet() {
  sheet.inert = true;
  reader.classList.remove("sheet-open");
  $("settings-button").setAttribute("aria-expanded", "false");
}

$("settings-button").addEventListener("click", () => (sheetOpen() ? closeSheet() : openSheet()));
$("sheet-done").addEventListener("click", closeSheet);
$("scrim").addEventListener("click", closeSheet);

let drag = null;
$("sheet-head").addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.target.closest("button")) return;
  drag = { y: event.clientY, at: event.timeStamp, dy: 0 };
  event.currentTarget.setPointerCapture(event.pointerId);
  sheet.classList.add("dragging");
});
$("sheet-head").addEventListener("pointermove", (event) => {
  if (!drag) return;
  drag.dy = Math.max(0, event.clientY - drag.y);
  sheet.style.setProperty("--drag", `${drag.dy}px`);
});
function endDrag(event) {
  if (!drag) return;
  const fast = drag.dy / Math.max(1, event.timeStamp - drag.at) > 0.5;
  const dismiss = drag.dy > sheet.offsetHeight / 4 || (fast && drag.dy > 20);
  drag = null;
  sheet.classList.remove("dragging");
  if (dismiss) closeSheet();
  else sheet.style.removeProperty("--drag");
}
$("sheet-head").addEventListener("pointerup", endDrag);
$("sheet-head").addEventListener("pointercancel", endDrag);

// Keep the screen on

async function holdWake() {
  if (settings.awake !== "on" || !current || wakeLock || !("wakeLock" in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}

function releaseWake() {
  if (wakeLock) wakeLock.release();
  wakeLock = null;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") holdWake();
});

// Block browser gestures that do not belong in a reader

for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
document.addEventListener("touchmove", (event) => {
  if (event.touches.length > 1) event.preventDefault();
}, { passive: false });
document.addEventListener("dblclick", (event) => event.preventDefault());
document.addEventListener("contextmenu", (event) => event.preventDefault());

// Routing

// History: shelf, contents and an episode stack like app screens; moving between episodes replaces the entry

let lastHash = null;
let carried;

function normalHash(hash) {
  return (hash || "").replace(/\/end$/, "").replace(/^#?\/?$/, "#/") || "#/";
}

function navigate(hash, how) {
  if (how === "replace") {
    carried = history.state?.from ?? null;
    location.replace(hash);
  } else if (how === "back") {
    if (history.state?.from && normalHash(history.state.from) === normalHash(hash)) return history.back();
    carried = null;
    location.replace(hash);
  } else {
    location.hash = hash;
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-nav]");
  if (!link || !link.getAttribute("href")) return;
  event.preventDefault();
  navigate(link.getAttribute("href"), link.dataset.nav);
});

async function route() {
  if (!history.state) history.replaceState({ from: carried !== undefined ? carried : lastHash }, "");
  carried = undefined;
  lastHash = normalHash(location.hash);
  const [slug, number, from] = location.hash.replace(/^#\/?/, "").split("/");
  const novels = await loadShelf();
  const novel = novels.find((candidate) => candidate.slug === slug);
  if (!novel) return showShelf(novels);
  const index = Number(number);
  if (index >= 1 && index <= novel.episodes.length) return showEpisode(novel, index, from);
  showContents(novel);
}

let resizing = 0;
window.addEventListener("resize", () => {
  cancelAnimationFrame(resizing);
  const ratio = currentRatio();
  resizing = requestAnimationFrame(() => layout(ratio));
});

// Offline copy

let refreshNote = "";

function checkedLabel() {
  const checked = Number(localStorage.getItem("checked"));
  if (!checked) return "";
  const when = new Date(checked).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `${when}에 새로 받음`;
}

function storagePanel() {
  const button = element("button", { type: "button", class: "text-button", id: "refresh", "aria-label": "원고와 화면 새로 받기" }, "새로 받기");
  button.addEventListener("click", refresh);
  return element("section", { class: "storage" },
    element("p", { class: "meta", id: "offline" }, offline),
    button,
    element("p", { class: "meta", id: "storage-detail" }, refreshNote || checkedLabel()));
}

async function refresh() {
  const button = $("refresh");
  if (!("serviceWorker" in navigator) || !button) return;
  button.disabled = true;
  button.textContent = "받는 중…";
  const registration = await navigator.serviceWorker.ready;
  await registration.update().catch(() => {});
  const ready = await navigator.serviceWorker.ready;
  const result = await new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data);
    ready.active.postMessage({ type: "refresh" }, [channel.port2]);
    setTimeout(() => resolve({ ok: false }), 60000);
  });
  if (result.ok) {
    localStorage.setItem("checked", String(Date.now()));
    location.reload();
    return;
  }
  refreshNote = "인터넷에 연결되지 않아 받지 못했어요";
  const detail = $("storage-detail");
  if (detail) detail.textContent = refreshNote;
  button.disabled = false;
  button.textContent = "다시 받기";
}

async function showOffline() {
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const novels = await loadShelf();
  const files = novels.flatMap((novel) => novel.episodes.map((episode) => episodeURL(novel, episode)));
  const cache = await caches.open("shelf");
  for (let tries = 0; tries < 60; tries += 1) {
    const saved = (await Promise.all(files.map((file) => cache.match(file)))).filter(Boolean).length;
    offline = saved === files.length ? `${files.length}화 모두 이 기기에 저장됨` : `저장하는 중 ${saved}/${files.length}화`;
    if (saved === files.length && navigator.storage?.estimate) {
      const { usage } = await navigator.storage.estimate();
      if (usage) offline += `, ${(usage / 1024 / 1024).toFixed(1)}MB`;
    }
    const note = $("offline");
    if (note) note.textContent = offline;
    if (saved === files.length) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

applySettings();
window.addEventListener("hashchange", route);
route();
showOffline();
