"use strict";

const $ = (id) => document.getElementById(id);
const page = $("page");
const scroller = $("scroller");
const bar = $("bar");
const reader = $("reader");
const viewport = $("viewport");
const flow = $("flow");
const turnLayer = $("turn");
const sheet = $("sheet");
const scrubber = $("scrubber");

const defaults = { mode: "curl", size: 18, font: "serif", leading: "normal", margin: "normal", align: "justify", theme: "auto", brightness: 100, awake: "off" };
const sizes = { min: 14, max: 28 };
const leadings = { tight: 1.6, normal: 1.85, loose: 2.1 };
const margins = { narrow: 16, normal: 24, wide: 36 };
const themeColors = { white: "#fdfcfa", paper: "#f7f3ec", dark: "#1c1a17" };
const charactersPerMinute = 600;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let shelf = null;
let offline = "";
let settings = loadSettings();
let current = null;
let wakeLock = null;
let stopHero = () => {};
let barThreshold = 40;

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
  if (saved.mode === "page") saved.mode = "curl";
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

function opened(slug) {
  return Number(localStorage.getItem(`opened:${slug}`)) || 0;
}

function percent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

function duration(characters) {
  const minutes = Math.max(1, Math.round(characters / charactersPerMinute));
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}시간 ${minutes % 60}분` : `${hours}시간`;
}

function count(characters) {
  return characters >= 10000 ? `${(characters / 10000).toFixed(1).replace(/\.0$/, "")}만 자` : `${characters.toLocaleString()}자`;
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

function totalLength(novel) {
  return novel.episodes.reduce((sum, episode) => sum + episode.length, 0);
}

function readLength(novel) {
  const seen = progress(novel.slug);
  return novel.episodes.reduce((sum, episode, index) => {
    const ratio = seen[index + 1] || 0;
    return sum + episode.length * (ratio >= 0.98 ? 1 : ratio);
  }, 0);
}

// Pieces

function titleParts(title) {
  const split = title.indexOf(": ");
  return split < 0 ? { series: "", name: title } : { series: title.slice(0, split), name: title.slice(split + 2) };
}

function coverNode(novel, size) {
  const { series, name } = titleParts(novel.title);
  const node = element("div", { class: `book ${size}`, "aria-hidden": "true" },
    element("div", { class: "book-title" },
      series ? element("span", { class: "book-series" }, series) : "",
      element("span", { class: "book-name" }, name)),
    element("span", { class: "book-mark" }, `${novel.episodes.length}화`));
  node.dataset.slug = novel.slug;
  Cover.paint(node, novel.slug);
  return node;
}

function meter(ratio) {
  return element("span", { class: "meter", style: `--fill: ${ratio}` });
}

function ring(ratio) {
  return element("span", { class: "ring", style: `--fill: ${ratio}`, "aria-hidden": "true" });
}

// Top bar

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

function updateBar() {
  bar.classList.toggle("solid", scroller.scrollTop > barThreshold);
}

scroller.addEventListener("scroll", updateBar, { passive: true });

// Shelf and contents

function leaveReader() {
  if (!current) return;
  if (reloadPending) location.reload();
  settleMotion();
  Curl.clear();
  current = null;
  reader.hidden = true;
  closeSheet();
  document.body.classList.remove("reading");
  bar.hidden = false;
  scroller.hidden = false;
  releaseWake();
}

function leaveScreen() {
  leaveReader();
  stopHero();
  stopHero = () => {};
}

function continueCard(novel) {
  const point = resumePoint(novel);
  const episode = novel.episodes[point.number - 1];
  const total = totalLength(novel);
  const done = readLength(novel);
  const finished = point.ratio === 1;
  return element("a", { class: "continue", href: finished ? `#/${novel.slug}` : `#/${novel.slug}/${point.number}` },
    coverNode(novel, "small"),
    element("div", { class: "continue-body" },
      element("p", { class: "eyebrow" }, finished ? "다 읽은 책" : "이어 읽기"),
      element("h3", {}, novel.title),
      element("p", { class: "meta" }, episode.title),
      meter(done / total),
      element("p", { class: "meta" }, finished ? "끝까지 읽었어요" : `${percent(done / total)} · 남은 시간 ${duration(total - done)}`)),
    element("span", { class: "play", "aria-hidden": "true" }));
}

function showShelf(novels) {
  leaveScreen();
  setBar("서가");
  barThreshold = 44;
  const episodes = novels.reduce((sum, novel) => sum + novel.episodes.length, 0);
  const parts = [element("header", { class: "library-head" },
    element("h1", { class: "large-title" }, "서가"),
    element("p", { class: "meta" }, `책 ${novels.length}권 · ${episodes}화`))];
  const recent = novels.filter((novel) => resumePoint(novel)).sort((a, b) => opened(b.slug) - opened(a.slug))[0];
  if (recent) parts.push(continueCard(recent));
  parts.push(element("h2", { class: "section-title" }, "책장"));
  const grid = element("ul", { class: "books" });
  for (const novel of novels) {
    const total = totalLength(novel);
    const done = readLength(novel);
    const point = resumePoint(novel);
    let state = `${novel.episodes.length}화 · ${duration(total)}`;
    if (point) state = point.ratio === 1 ? "다 읽음" : `${point.number}화 읽는 중 · ${percent(done / total)}`;
    grid.append(element("li", {}, element("a", { class: "book-card", href: `#/${novel.slug}` },
      coverNode(novel, "shelf"),
      element("p", { class: "card-title" }, novel.title),
      point ? meter(done / total) : "",
      element("p", { class: point && point.ratio < 1 ? "meta reading-now" : "meta" }, state))));
  }
  parts.push(grid, storagePanel());
  page.replaceChildren(...parts);
  page.className = "library";
  scroller.scrollTop = 0;
  updateBar();
}

function showContents(novel) {
  leaveScreen();
  setBar(novel.title, "#/", "서가");
  barThreshold = 200;
  const point = resumePoint(novel);
  const here = point && point.ratio < 1 ? point.number : 0;
  const total = totalLength(novel);
  const done = readLength(novel);

  let label;
  let fill = 0;
  if (!point) label = "1화부터 읽기";
  else if (point.ratio === 1) label = "처음부터 다시 읽기";
  else if (point.ratio === 0) label = `${here}화 읽기`;
  else { label = `${here}화 이어 읽기`; fill = point.ratio; }
  const resume = element("a", { class: "primary", href: `#/${novel.slug}/${here || 1}`, style: `--fill: ${fill}` },
    element("span", {}, label), fill ? element("span", { class: "meta" }, percent(fill)) : "");

  const canvas = element("canvas", { class: "hero-canvas", "aria-hidden": "true" });
  const cover = coverNode(novel, "large");
  cover.style.viewTransitionName = "cover";
  const stats = element("p", { class: "stats" },
    element("span", {}, `${novel.episodes.length}화`),
    element("span", {}, count(total)),
    element("span", {}, point ? (point.ratio === 1 ? "다 읽음" : `${percent(done / total)} 읽음`) : `약 ${duration(total)}`));

  const list = element("ol", { class: "contents" });
  const seen = progress(novel.slug);
  novel.episodes.forEach((episode, index) => {
    const number = index + 1;
    const read = seen[number] || 0;
    const state = number === here ? "here" : read >= 0.98 ? "done" : "";
    let side = duration(episode.length);
    if (number === here) side = point.ratio > 0 ? `읽는 중 ${percent(point.ratio)}` : "읽을 차례";
    else if (read >= 0.98) side = "다 읽음";
    else if (read > 0) side = percent(read);
    list.append(element("li", {}, element("a", { href: `#/${novel.slug}/${number}`, class: state },
      element("span", { class: "number" }, String(number).padStart(2, "0")),
      element("span", { class: "episode-title" }, episode.title.replace(/^\d+화?\.\s*/, "")),
      element("span", { class: "meta side" }, read > 0 && read < 0.98 ? ring(read) : "", side))));
  });

  page.replaceChildren(
    element("section", { class: "hero" }, canvas, cover),
    element("section", { class: "book-head" },
      element("h2", {}, novel.title),
      stats,
      element("p", { class: "description" }, novel.description),
      element("p", { class: "method meta" }, novel.method),
      resume),
    element("h3", { class: "section-title" }, "목차"),
    list);
  page.className = "book-page";
  scroller.scrollTop = 0;
  updateBar();
  requestAnimationFrame(() => {
    if (canvas.isConnected) stopHero = Cover.flow(canvas, novel.slug);
  });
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
  stopHero();
  stopHero = () => {};
  const episode = novel.episodes[number - 1];
  let source;
  try {
    const response = await fetch(episodeURL(novel, episode));
    if (!response.ok) throw new Error(String(response.status));
    source = await response.text();
  } catch {
    leaveReader();
    setBar(novel.title, `#/${novel.slug}`, "목차");
    page.className = "";
    page.replaceChildren(element("p", { class: "note" },
      "이 화를 불러오지 못했어요. 인터넷에 연결된 상태에서 서가를 한 번 열면 모든 화가 이 기기에 저장돼요."));
    return;
  }
  settleMotion();
  Curl.clear();
  const blocks = source.trim().split(/\n\s*\n/);
  blocks.shift();
  const nodes = [element("header", { class: "chapter-head" },
    element("p", { class: "chapter-book" }, novel.title),
    element("h2", {}, episode.title))];
  for (const block of blocks) nodes.push(block.trim() === "*" ? element("hr") : element("p", {}, block.trim()));
  const ending = element("div", { class: "ending" }, element("span", { class: "ending-mark", "aria-hidden": "true" }));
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
  localStorage.setItem(`opened:${novel.slug}`, String(Date.now()));
  document.title = `${episode.title} · ${novel.title}`;
  $("reader-title").textContent = episode.title;
  $("reader-book").textContent = novel.title;
  $("reader-back").href = `#/${novel.slug}`;
  setStep($("previous-episode"), novel, number - 1);
  setStep($("next-episode"), novel, number + 1);

  bar.hidden = true;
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

function paged() {
  return settings.mode !== "scroll";
}

function layout(ratio = currentRatio()) {
  if (!current) return;
  settleMotion();
  Curl.clear();
  reader.classList.toggle("page-mode", paged());
  reader.classList.toggle("scroll-mode", !paged());
  if (paged()) {
    const width = pageWidth();
    const margin = margins[settings.margin];
    flow.style.columnWidth = `${width - margin * 2}px`;
    flow.style.columnGap = `${margin * 2}px`;
    placeFlow(0);
    current.pages = Math.max(1, Math.round(flow.scrollWidth / width));
    goToPage(Math.round(ratio * (current.pages - 1)));
  } else {
    flow.style.columnWidth = "";
    flow.style.columnGap = "";
    flow.style.transition = "";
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
  if (paged()) return current.pages > 1 ? current.page / (current.pages - 1) : 0;
  return Math.min(1, Math.max(0, viewport.scrollTop / scrollRange()));
}

function placeFlow(index, offset = 0, animated = false) {
  flow.style.transition = animated ? "transform 340ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
  flow.style.transform = `translate3d(${-index * pageWidth() + offset}px, 0, 0)`;
}

function goToPage(index, animated = false) {
  current.page = Math.min(current.pages - 1, Math.max(0, index));
  placeFlow(current.page, 0, animated);
  update();
}

function update() {
  if (!current) return;
  const ratio = currentRatio();
  localStorage.setItem(`place:${current.novel.slug}`, ratio.toFixed(4));
  if (current.tracking) recordProgress(current.novel.slug, current.number, ratio);
  const episode = current.novel.episodes[current.number - 1];
  const left = episode.length * (1 - ratio);
  const time = left < charactersPerMinute / 2 ? "곧 끝" : `${duration(left)} 남음`;
  if (paged()) {
    const label = `${current.page + 1} / ${current.pages}`;
    $("folio").textContent = label;
    $("position").textContent = `${label}쪽 · ${time}`;
    scrubber.max = String(current.pages - 1);
    scrubber.value = String(current.page);
  } else {
    $("folio").textContent = percent(ratio);
    $("position").textContent = `${percent(ratio)} · ${time}`;
    scrubber.max = "1000";
    scrubber.value = String(Math.round(ratio * 1000));
  }
  const max = Number(scrubber.max);
  scrubber.style.setProperty("--fill", String(max ? Number(scrubber.value) / max : 0));
}

// Page turning. A turn moves within the episode or, at its edges, to the next or previous episode.

let motion = null;

function animate(length, step, done) {
  const start = performance.now();
  const run = {
    frame: 0,
    finish() {
      cancelAnimationFrame(run.frame);
      if (motion === run) motion = null;
      step(1);
      done();
    },
  };
  const tick = (now) => {
    const t = Math.min(1, (now - start) / length);
    if (t >= 1) return run.finish();
    step(t);
    run.frame = requestAnimationFrame(tick);
  };
  motion = run;
  run.frame = requestAnimationFrame(tick);
}

function settleMotion() {
  if (motion) motion.finish();
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function crossEpisode(direction) {
  const { novel, number } = current;
  const next = number + direction;
  if (next < 1 || next > novel.episodes.length) return false;
  navigate(episodeHref(novel, next) + (direction < 0 ? "/end" : ""), "replace", "fade");
  return true;
}

function turn(direction) {
  if (!current) return;
  settleMotion();
  reader.classList.remove("chrome");
  current.tracking = true;
  if (!paged()) {
    const atEdge = direction > 0 ? viewport.scrollTop >= scrollRange() - 1 : viewport.scrollTop <= 0;
    if (!atEdge) return viewport.scrollBy({ top: viewport.clientHeight * 0.9 * direction, behavior: calm.matches ? "auto" : "smooth" });
    return crossEpisode(direction);
  }
  const target = current.page + direction;
  if (target < 0 || target >= current.pages) return crossEpisode(direction);
  if (settings.mode === "curl" && !calm.matches) return curlTap(direction);
  goToPage(target, settings.mode === "slide" && !calm.matches);
}

// Curl: the turning page folds along the perpendicular bisector of its corner and the point the corner is pulled to.

const Curl = (() => {
  let parts = null;

  function frame(pageIndex, pages) {
    const box = element("div", { class: "page-frame" });
    const copy = flow.cloneNode(true);
    copy.removeAttribute("id");
    copy.style.transition = "none";
    copy.style.transform = `translate3d(${-pageIndex * pageWidth()}px, 0, 0)`;
    box.append(copy);
    return [box, element("p", { class: "folio" }, `${pageIndex + 1} / ${pages}`)];
  }

  function build(pageIndex, pages) {
    const cast = element("div", { class: "band cast" });
    const leafShade = element("div", { class: "band leaf-shade" });
    const flapShade = element("div", { class: "band flap-shade" });
    const leaf = element("div", { class: "leaf" }, ...frame(pageIndex, pages), leafShade);
    const flap = element("div", { class: "flap" }, ...frame(pageIndex, pages), flapShade);
    turnLayer.replaceChildren(cast, leaf, element("div", { class: "flap-wrap" }, flap));
    turnLayer.hidden = false;
    parts = { leaf, flap, bands: [cast, leafShade, flapShade] };
  }

  function clip(points, inside) {
    const out = [];
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      const before = points[(index + points.length - 1) % points.length];
      const a = inside(before);
      const b = inside(point);
      const cross = () => {
        const t = a / (a - b);
        return [before[0] + (point[0] - before[0]) * t, before[1] + (point[1] - before[1]) * t];
      };
      if (b >= 0) {
        if (a < 0) out.push(cross());
        out.push(point);
      } else if (a >= 0) out.push(cross());
    }
    return out;
  }

  function polygon(points) {
    if (points.length < 3) return "polygon(0 0, 0 0, 0 0)";
    return `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
  }

  // Keeps the page attached at the spine, the left edge.
  function hold(point, corner, width, height) {
    let held = point;
    const pull = (center, radius) => {
      const dx = held.x - center.x;
      const dy = held.y - center.y;
      const distance = Math.hypot(dx, dy);
      if (distance > radius) held = { x: center.x + (dx / distance) * radius, y: center.y + (dy / distance) * radius };
    };
    pull({ x: 0, y: corner.y }, width);
    pull({ x: 0, y: height - corner.y }, Math.hypot(width, height));
    return held;
  }

  function render(pulled, corner) {
    if (!parts) return;
    const width = reader.clientWidth;
    const height = reader.clientHeight;
    const point = hold(pulled, corner, width, height);
    const dx = corner.x - point.x;
    const dy = corner.y - point.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.5) {
      parts.leaf.style.clipPath = "none";
      parts.flap.style.clipPath = polygon([]);
      parts.bands.forEach((band) => { band.style.opacity = "0"; });
      return;
    }
    const n = { x: dx / length, y: dy / length };
    const middle = { x: (corner.x + point.x) / 2, y: (corner.y + point.y) / 2 };
    const side = ([x, y]) => (x - middle.x) * n.x + (y - middle.y) * n.y;
    const rect = [[0, 0], [width, 0], [width, height], [0, height]];
    parts.leaf.style.clipPath = polygon(clip(rect, (p) => -side(p)));
    parts.flap.style.clipPath = polygon(clip(rect, side));
    const offset = 2 * (middle.x * n.x + middle.y * n.y);
    const a = 1 - 2 * n.x * n.x;
    const b = -2 * n.x * n.y;
    const d = 1 - 2 * n.y * n.y;
    parts.flap.style.transform = `matrix(${a}, ${b}, ${b}, ${d}, ${offset * n.x}, ${offset * n.y})`;
    const angle = Math.atan2(n.y, n.x);
    const strength = Math.min(1, length / 60) * Math.min(1, Math.max(0, (point.x + width) / (width * 0.4)));
    for (const band of parts.bands) {
      band.style.transform = `translate(${middle.x}px, ${middle.y}px) rotate(${angle}rad) translate(-50%, -50%)`;
      band.style.opacity = String(strength);
    }
  }

  function clear() {
    parts = null;
    turnLayer.hidden = true;
    turnLayer.replaceChildren();
  }

  return { build, render, clear };
})();

function curlStart(direction, cornerY) {
  const width = reader.clientWidth;
  const top = current.page;
  if (direction > 0) placeFlow(top + 1);
  Curl.build(direction > 0 ? top : top - 1, current.pages);
  return { direction, corner: { x: width, y: cornerY }, turned: { x: -width, y: cornerY } };
}

function curlFinish(state, from, commit, length, arc) {
  const forward = state.direction > 0;
  const to = forward === commit ? state.turned : state.corner;
  const lift = state.corner.y > reader.clientHeight / 2 ? -1 : 1;
  const shape = arc ? easeInOut : easeOut;
  animate(length, (t) => {
    const e = shape(t);
    const rise = arc ? Math.sin(Math.PI * e) * reader.clientHeight * 0.1 * lift : 0;
    Curl.render({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e + rise }, state.corner);
  }, () => {
    Curl.clear();
    if (commit) current.page += state.direction;
    placeFlow(current.page);
    update();
  });
}

function curlTap(direction) {
  const state = curlStart(direction, reader.clientHeight);
  const from = direction > 0 ? state.corner : state.turned;
  Curl.render(from, state.corner);
  curlFinish(state, from, true, 620, true);
}

// Touch: tap zones, and drags that follow the finger in page mode

let gesture = null;

viewport.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || !current) return;
  settleMotion();
  gesture = { x: event.clientX, y: event.clientY, edge: event.clientX < 24, kind: null, velocity: 0, lastX: event.clientX, lastT: event.timeStamp, target: event.target };
});

window.addEventListener("pointermove", (event) => {
  if (!gesture || !event.isPrimary || !current || !paged()) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  const dt = Math.max(1, event.timeStamp - gesture.lastT);
  gesture.velocity = 0.7 * ((event.clientX - gesture.lastX) / dt) + 0.3 * gesture.velocity;
  gesture.lastX = event.clientX;
  gesture.lastT = event.timeStamp;
  if (!gesture.kind) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
    if (gesture.edge && dx > 0) { gesture.kind = "system"; return; }
    beginDrag(dx < 0 ? 1 : -1);
  }
  moveDrag(dx, dy);
});

function beginDrag(direction) {
  reader.classList.remove("chrome");
  if (sheetOpen()) closeSheet();
  current.tracking = true;
  gesture.direction = direction;
  const target = current.page + direction;
  if (target < 0 || target >= current.pages) gesture.kind = "edge";
  else if (settings.mode === "curl" && !calm.matches) {
    gesture.kind = "curl";
    gesture.curl = curlStart(direction, gesture.y > reader.clientHeight / 2 ? reader.clientHeight : 0);
  } else gesture.kind = settings.mode === "slide" ? "slide" : "flat";
}

function curlPoint(dx, dy) {
  const { corner, turned, direction } = gesture.curl;
  if (direction > 0) return { x: corner.x + dx * 1.1, y: corner.y + dy * 0.6 };
  return { x: turned.x + dx * 2, y: corner.y + dy * 0.6 };
}

function moveDrag(dx, dy) {
  if (gesture.kind === "curl") Curl.render(curlPoint(dx, dy), gesture.curl.corner);
  else if (gesture.kind === "slide") placeFlow(current.page, dx);
  else if (gesture.kind === "edge" && settings.mode === "slide") placeFlow(current.page, dx * 0.3);
}

function endDrag(dx, dy, cancelled) {
  const { kind, direction, velocity } = gesture;
  const width = pageWidth();
  const flung = direction > 0 ? velocity < -0.35 : velocity > 0.35;
  const far = direction > 0 ? dx < -width * 0.22 : dx > width * 0.22;
  const commit = !cancelled && (flung || far);
  if (kind === "curl") curlFinish(gesture.curl, curlPoint(dx, dy), commit, commit ? 340 : 280, false);
  else if (kind === "slide") {
    if (commit) goToPage(current.page + direction, true);
    else placeFlow(current.page, 0, true);
  } else if (kind === "flat") {
    if (commit) goToPage(current.page + direction);
  } else if (kind === "edge") {
    placeFlow(current.page, 0, settings.mode === "slide");
    if (!cancelled && Math.abs(dx) > 70) crossEpisode(direction);
  }
}

window.addEventListener("pointerup", (event) => {
  if (!gesture || !event.isPrimary) return;
  const done = gesture;
  const dx = event.clientX - done.x;
  const dy = event.clientY - done.y;
  if (done.kind && done.kind !== "system") {
    endDrag(dx, dy, false);
    gesture = null;
    return;
  }
  gesture = null;
  if (done.kind === "system" || !current) return;
  if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
  if (done.target.closest("a, button")) return;
  if (sheetOpen()) return closeSheet();
  if (!paged()) return toggleChrome();
  const x = event.clientX / window.innerWidth;
  if (x < 0.3) turn(-1);
  else if (x > 0.7) turn(1);
  else toggleChrome();
});

window.addEventListener("pointercancel", () => {
  if (gesture?.kind && gesture.kind !== "system") endDrag(0, 0, true);
  gesture = null;
});

viewport.addEventListener("scroll", () => {
  if (paged()) return;
  if (current && !current.tracking && Math.abs(viewport.scrollTop - current.startTop) > 40) current.tracking = true;
  if (!sheetOpen() && Math.abs(viewport.scrollTop - chromeAt) > 40) reader.classList.remove("chrome");
  requestAnimationFrame(update);
}, { passive: true });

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

scrubber.addEventListener("input", () => {
  if (!current) return;
  settleMotion();
  current.tracking = true;
  if (paged()) goToPage(Number(scrubber.value));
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
  root.style.setProperty("--dim", String((100 - settings.brightness) / 100));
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
  $("brightness").value = String(settings.brightness);
}

function changeSettings(change) {
  const ratio = currentRatio();
  settings = { ...settings, ...change };
  saveSettings();
  applySettings();
  if (Object.keys(change).some((key) => key !== "brightness" && key !== "awake")) layout(ratio);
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
$("brightness").addEventListener("input", (event) => changeSettings({ brightness: Number(event.target.value) }));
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

let sheetDrag = null;
$("sheet-head").addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.target.closest("button")) return;
  sheetDrag = { y: event.clientY, at: event.timeStamp, dy: 0 };
  event.currentTarget.setPointerCapture(event.pointerId);
  sheet.classList.add("dragging");
});
$("sheet-head").addEventListener("pointermove", (event) => {
  if (!sheetDrag) return;
  sheetDrag.dy = Math.max(0, event.clientY - sheetDrag.y);
  sheet.style.setProperty("--drag", `${sheetDrag.dy}px`);
});
function endSheetDrag(event) {
  if (!sheetDrag) return;
  const fast = sheetDrag.dy / Math.max(1, event.timeStamp - sheetDrag.at) > 0.5;
  const dismiss = sheetDrag.dy > sheet.offsetHeight / 4 || (fast && sheetDrag.dy > 20);
  sheetDrag = null;
  sheet.classList.remove("dragging");
  if (dismiss) closeSheet();
  else sheet.style.removeProperty("--drag");
}
$("sheet-head").addEventListener("pointerup", endSheetDrag);
$("sheet-head").addEventListener("pointercancel", endSheetDrag);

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
  if (document.visibilityState !== "visible") return;
  holdWake();
  checkForUpdates();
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
let pendingMotion = null;

function normalHash(hash) {
  return (hash || "").replace(/\/end$/, "").replace(/^#?\/?$/, "#/") || "#/";
}

function navigate(hash, how, movement) {
  pendingMotion = movement || (how === "back" ? "back" : how === "replace" ? "fade" : "forward");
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
  const link = event.target.closest("a[href^='#']");
  if (!link) return;
  if (link.dataset.nav) {
    event.preventDefault();
    navigate(link.getAttribute("href"), link.dataset.nav);
    return;
  }
  const cover = link.querySelector(".book");
  if (cover) {
    document.querySelectorAll(".book").forEach((node) => { node.style.viewTransitionName = ""; });
    cover.style.viewTransitionName = "cover";
  }
  pendingMotion = "forward";
});

function render(novels) {
  const [slug, number, from] = location.hash.replace(/^#\/?/, "").split("/");
  const novel = novels.find((candidate) => candidate.slug === slug);
  if (!novel) {
    const leaving = document.querySelector(".hero .book")?.dataset.slug;
    showShelf(novels);
    const match = leaving && document.querySelector(`.books .book[data-slug="${leaving}"]`);
    if (match) match.style.viewTransitionName = "cover";
    return;
  }
  const index = Number(number);
  if (index >= 1 && index <= novel.episodes.length) return showEpisode(novel, index, from);
  showContents(novel);
}

async function route() {
  if (!history.state) history.replaceState({ from: carried !== undefined ? carried : lastHash }, "");
  carried = undefined;
  lastHash = normalHash(location.hash);
  const movement = pendingMotion;
  pendingMotion = null;
  const novels = await loadShelf();
  if (!movement || !document.startViewTransition || calm.matches) return render(novels);
  const root = document.documentElement;
  root.dataset.motion = movement;
  const transition = document.startViewTransition(() => render(novels));
  transition.finished.finally(() => {
    delete root.dataset.motion;
    document.querySelectorAll(".books .book").forEach((node) => { node.style.viewTransitionName = ""; });
  });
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
    element("div", {},
      element("p", { class: "meta", id: "offline" }, offline),
      element("p", { class: "meta", id: "storage-detail" }, refreshNote || checkedLabel())),
    button);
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

// Updates: when a new service worker no longer keeps the viewer files this page runs, the page reloads, or after the open chapter is closed. Coming back to the app also checks for a new index.

let reloadPending = false;

async function outdated() {
  const worker = navigator.serviceWorker.controller;
  if (worker && worker.state !== "activated") {
    await new Promise((resolve) => worker.addEventListener("statechange", () => { if (worker.state === "activated") resolve(); }));
  }
  const cache = await caches.open("shelf");
  const used = [...document.querySelectorAll("script[src], link[rel=stylesheet]")].map((node) => node.src || node.href);
  return (await Promise.all(used.map((url) => cache.match(url)))).some((hit) => !hit);
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", async () => {
    if (!(await outdated())) return;
    if (current) reloadPending = true;
    else location.reload();
  });
}

async function checkForUpdates() {
  navigator.serviceWorker?.getRegistration().then((registration) => registration?.update()).catch(() => {});
  try {
    const response = await fetch("novels/index.json", { cache: "no-cache" });
    const fresh = await response.json();
    if (JSON.stringify(fresh) === JSON.stringify(shelf)) return;
    shelf = fresh;
    if (!current) render(fresh);
  } catch {}
}

document.documentElement.style.setProperty("--grain", `url(${Cover.grain()})`);
applySettings();
window.addEventListener("hashchange", route);
route();
showOffline();
