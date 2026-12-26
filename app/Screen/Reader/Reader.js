import { margins } from "../../Data/Settings/Settings.js";
import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { RoundButton } from "../../UI/Control/Control.js";
import { percent } from "../../UI/Format/Format.js";
import { Pager } from "../../Paging/Pager/Pager.js";
import { Curl } from "../../Paging/Curl/Curl.js";
import { Motion, easeInOut, easeOut } from "../../Paging/Motion/Motion.js";
import { Gesture } from "../../Paging/Gesture/Gesture.js";
import { EpisodeText } from "../EpisodeText/EpisodeText.js";
import { Marking } from "../Marking/Marking.js";
import { ReaderSettings } from "../ReaderSettings/ReaderSettings.js";

const tapEdge = 0.3;

// The reading screen of one episode. It turns pages within the episode and, at its edges, moves to the next or previous one.
export class Reader {
  constructor({ reading, settings, marks, comment, notify, navigate }) {
    this.reading = reading;
    this.settings = settings;
    this.navigate = navigate;
    this.current = null;
    this.wakeLock = null;
    this.chromeAt = 0;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");

    this.flow = element("div", { class: "flow" });
    this.viewport = element("div", { class: "viewport" }, this.flow);
    this.marking = new Marking({ marks, comment, notify, viewport: this.viewport });
    this.turnLayer = element("div", { class: "turn", hidden: true });
    this.folio = element("p", { class: "folio", "aria-live": "polite" });
    this.title = element("p", { class: "heading-title" });
    this.book = element("p", { class: "subtitle" });
    this.back = element("a", { class: "round glass", "data-nav": "back", "aria-label": "목차" }, icon("back"));
    this.sheet = new ReaderSettings(settings, (open) => this.sheetToggled(open));
    this.tool = new RoundButton({ label: "보기 설정", content: "가", onClick: () => this.toggleSheet() }).node;
    this.tool.classList.add("tool");
    this.tool.setAttribute("aria-expanded", "false");
    this.previous = element("a", { class: "step", "data-nav": "fade", "aria-label": "이전 화" }, icon("back"));
    this.next = element("a", { class: "step", "data-nav": "fade", "aria-label": "다음 화" }, icon("forward"));
    this.scrubber = element("input", { type: "range", min: 0, max: 1, step: 1, value: 0, "aria-label": "이 화 안에서 위치", oninput: () => this.scrub() });
    this.position = element("p", { class: "meta" });
    this.node = element("section", { class: "reader", hidden: true },
      this.viewport, this.turnLayer, ...this.marking.nodes,
      element("div", { class: "grain", "aria-hidden": "true" }),
      this.folio,
      element("div", { class: "dim", "aria-hidden": "true" }),
      element("header", { class: "reader-top" }, this.back, element("div", { class: "heading glass" }, this.title, this.book), this.tool),
      element("footer", { class: "reader-bottom glass" }, this.previous, element("div", { class: "scrub" }, this.scrubber, this.position), this.next),
      this.sheet.node);

    this.pager = new Pager(this.viewport, this.flow);
    this.curl = new Curl(this.turnLayer);
    this.motion = new Motion();
    new Gesture(this.viewport, {
      enabled: () => Boolean(this.current),
      onTap: (x, y) => this.tap(x, y),
      onDragStart: (direction, y) => this.dragStart(direction, y),
      onDragMove: (dx, dy) => this.dragMove(dx, dy),
      onDragEnd: (dx, dy, velocity, cancelled) => this.dragEnd(dx, dy, velocity, cancelled),
      onHoldStart: (x, y) => this.holdStart(x, y),
      onHoldMove: (x, y) => this.marking.extend(x, y),
      onHoldEnd: (cancelled) => this.marking.finish(cancelled),
    });
    this.viewport.addEventListener("scroll", () => this.scrolled(), { passive: true });
    document.addEventListener("keydown", (event) => this.key(event));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") this.holdWake(); });
    let resizing = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(resizing);
      const ratio = this.pager.ratio;
      resizing = requestAnimationFrame(() => this.layout(ratio));
    });
    settings.listen((values, patch) => {
      if (!this.current) return;
      if (Object.keys(patch).some((key) => key !== "brightness" && key !== "awake")) this.layout(this.pager.ratio);
      if ("awake" in patch) values.awake === "on" ? this.holdWake() : this.releaseWake();
    });
  }

  get isOpen() {
    return Boolean(this.current);
  }

  get paged() {
    return this.settings.values.mode !== "scroll";
  }

  // `from` is "end" when coming back from the next episode, which opens this one at its last page, or the id of a mark to open at. `fade` crosses the text over from the episode shown.
  async show(novel, number, text, from, fade = false) {
    const fading = fade && this.isOpen && !this.calm.matches;
    const request = this.request = {};
    if (fading) await this.fadeText(0, 160);
    if (this.request !== request) return;
    const episode = novel.episodes[number - 1];
    this.motion.settle();
    this.curl.clear();
    const body = new EpisodeText(text);
    this.flow.replaceChildren(
      element("header", { class: "chapter-head" }, element("p", { class: "chapter-book" }, novel.title), element("h2", {}, episode.title)),
      ...body.nodes,
      this.ending(novel, number));

    this.marking.open(novel.slug, number, { text, version: episode.version }, body);

    const wasReading = this.isOpen;
    const markId = from && from !== "end" ? from : null;
    const resuming = from === "end" ? 1 : this.reading.lastRead(novel.slug) === number ? this.reading.place(novel.slug) : 0;
    this.current = { novel, number, counts: !from };
    this.reading.open(novel.slug, number);
    document.title = `${episode.title} · ${novel.title}`;
    this.title.textContent = episode.title;
    this.book.textContent = novel.title;
    this.back.href = markId ? `#/${novel.slug}/marks` : `#/${novel.slug}`;
    this.setStep(this.previous, novel, number - 1);
    this.setStep(this.next, novel, number + 1);
    this.node.hidden = false;
    if (from) history.replaceState(null, "", `#/${novel.slug}/${number}`);
    this.layout(resuming >= 0.98 && from !== "end" ? 0 : resuming);
    const box = markId && this.marking.boxOf(markId);
    if (box) {
      this.pager.reveal(box);
      this.update();
    }
    this.current.startTop = this.viewport.scrollTop;
    if (!wasReading) this.showChrome();
    this.holdWake();
    if (fading) await this.fadeText(1, 240);
  }

  fadeText(opacity, duration) {
    this.fading?.cancel();
    this.fading = this.viewport.animate({ opacity: [1 - opacity, opacity] }, { duration, easing: "ease", fill: "forwards" });
    return this.fading.finished.catch(() => {});
  }

  leave() {
    if (!this.current) return;
    this.motion.settle();
    this.curl.clear();
    this.marking.close();
    this.current = null;
    this.request = null;
    this.fading?.cancel();
    this.node.hidden = true;
    this.sheet.close();
    this.releaseWake();
  }

  ending(novel, number) {
    const note = number < novel.episodes.length ? `${number}화 끝` : "마지막 화예요";
    return element("div", { class: "ending" }, element("span", { class: "ending-mark", "aria-hidden": "true" }), element("span", { class: "meta" }, note));
  }

  setStep(link, novel, number) {
    const exists = number >= 1 && number <= novel.episodes.length;
    link.setAttribute("aria-disabled", String(!exists));
    if (exists) link.href = `#/${novel.slug}/${number}`;
    else link.removeAttribute("href");
  }

  layout(ratio) {
    if (!this.current) return;
    this.motion.settle();
    this.curl.clear();
    this.marking.clear();
    this.node.classList.toggle("page-mode", this.paged);
    this.node.classList.toggle("scroll-mode", !this.paged);
    this.pager.layout(this.paged, margins[this.settings.values.margin], ratio);
    this.update();
  }

  // Shows the position and saves it.
  update() {
    if (!this.current) return;
    const { novel, number, counts } = this.current;
    const ratio = this.pager.ratio;
    this.reading.mark(novel.slug, number, ratio, counts);
    if (this.paged) {
      const label = `${this.pager.page + 1} / ${this.pager.pages}`;
      this.folio.textContent = label;
      this.position.textContent = `${label}쪽`;
      this.scrubber.max = String(this.pager.pages - 1);
      this.scrubber.value = String(this.pager.page);
    } else {
      this.folio.textContent = percent(ratio);
      this.position.textContent = percent(ratio);
      this.scrubber.max = "1000";
      this.scrubber.value = String(Math.round(ratio * 1000));
    }
    const max = Number(this.scrubber.max);
    this.scrubber.style.setProperty("--fill", String(max ? Number(this.scrubber.value) / max : 0));
  }

  go(index, animated = false) {
    this.pager.go(index, animated);
    this.update();
  }

  turn(direction) {
    if (!this.current) return;
    this.motion.settle();
    this.hideChrome();
    this.current.counts = true;
    if (!this.paged) {
      const top = this.viewport.scrollTop;
      const atEdge = direction > 0 ? top >= this.pager.scrollRange() - 1 : top <= 0;
      if (!atEdge) return this.viewport.scrollBy({ top: this.viewport.clientHeight * 0.9 * direction, behavior: this.calm.matches ? "auto" : "smooth" });
      return this.cross(direction);
    }
    const target = this.pager.page + direction;
    if (target < 0 || target >= this.pager.pages) return this.cross(direction);
    if (this.curling) return this.curlTap(direction);
    this.go(target, this.settings.values.mode === "slide" && !this.calm.matches);
  }

  get curling() {
    return this.settings.values.mode === "curl" && !this.calm.matches;
  }

  cross(direction) {
    const { novel, number } = this.current;
    const next = number + direction;
    if (next < 1 || next > novel.episodes.length) return;
    this.navigate(`#/${novel.slug}/${next}${direction < 0 ? "/end" : ""}`, "fade");
  }

  // Curl

  curlStart(direction, cornerY) {
    const width = this.node.clientWidth;
    const top = this.pager.page;
    if (direction > 0) this.pager.place(top + 1);
    this.curl.build(this.flow, direction > 0 ? top : top - 1, this.pager.pages, this.pager.width);
    return { direction, corner: { x: width, y: cornerY }, turned: { x: -width, y: cornerY } };
  }

  curlRender(point, corner) {
    this.curl.render(point, corner, this.node.clientWidth, this.node.clientHeight);
  }

  curlFinish(state, from, commit, length, arc) {
    const forward = state.direction > 0;
    const to = forward === commit ? state.turned : state.corner;
    const height = this.node.clientHeight;
    const lift = state.corner.y > height / 2 ? -1 : 1;
    const shape = arc ? easeInOut : easeOut;
    this.motion.run(length, (t) => {
      const e = shape(t);
      const rise = arc ? Math.sin(Math.PI * e) * height * 0.1 * lift : 0;
      this.curlRender({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e + rise }, state.corner);
    }, () => {
      this.curl.clear();
      this.go(this.pager.page + (commit ? state.direction : 0));
    });
  }

  curlTap(direction) {
    const state = this.curlStart(direction, this.node.clientHeight);
    const from = direction > 0 ? state.corner : state.turned;
    this.curlRender(from, state.corner);
    this.curlFinish(state, from, true, 620, true);
  }

  // Touch

  tap(x, y) {
    this.motion.settle();
    if (this.marking.tap(x, y)) return this.hideChrome();
    const across = x / window.innerWidth;
    if (!this.paged) return this.toggleChrome();
    if (across < tapEdge) this.turn(-1);
    else if (across > 1 - tapEdge) this.turn(1);
    else this.toggleChrome();
  }

  holdStart(x, y) {
    this.motion.settle();
    if (!this.marking.begin(x, y)) return false;
    this.hideChrome();
    return true;
  }

  // Resolves whether the drag is taken. A scrolling episode leaves horizontal drags alone.
  dragStart(direction, y) {
    if (!this.paged) return false;
    this.motion.settle();
    this.hideChrome();
    this.current.counts = true;
    const target = this.pager.page + direction;
    let kind;
    if (target < 0 || target >= this.pager.pages) kind = "edge";
    else if (this.curling) kind = "curl";
    else kind = this.settings.values.mode === "slide" ? "slide" : "flat";
    this.drag = { kind, direction, curl: kind === "curl" ? this.curlStart(direction, y > this.node.clientHeight / 2 ? this.node.clientHeight : 0) : null };
    return true;
  }

  curlPoint(dx, dy) {
    const { corner, turned, direction } = this.drag.curl;
    if (direction > 0) return { x: corner.x + dx * 1.1, y: corner.y + dy * 0.6 };
    return { x: turned.x + dx * 2, y: corner.y + dy * 0.6 };
  }

  dragMove(dx, dy) {
    const { kind, curl } = this.drag;
    if (kind === "curl") this.curlRender(this.curlPoint(dx, dy), curl.corner);
    else if (kind === "slide") this.pager.place(this.pager.page, dx);
    else if (kind === "edge" && this.settings.values.mode === "slide") this.pager.place(this.pager.page, dx * 0.3);
  }

  dragEnd(dx, dy, velocity, cancelled) {
    const { kind, direction, curl } = this.drag;
    const width = this.pager.width;
    const flung = direction > 0 ? velocity < -0.35 : velocity > 0.35;
    const far = direction > 0 ? dx < -width * 0.22 : dx > width * 0.22;
    const commit = !cancelled && (flung || far);
    if (kind === "curl") this.curlFinish(curl, this.curlPoint(dx, dy), commit, commit ? 340 : 280, false);
    else if (kind === "slide") {
      if (commit) this.go(this.pager.page + direction, true);
      else this.pager.place(this.pager.page, 0, true);
    } else if (kind === "flat") {
      if (commit) this.go(this.pager.page + direction);
    } else if (kind === "edge") {
      this.pager.place(this.pager.page, 0, this.settings.values.mode === "slide");
      if (!cancelled && Math.abs(dx) > 70) this.cross(direction);
    }
    this.drag = null;
  }

  scrolled() {
    if (this.paged || !this.current) return;
    if (!this.current.counts && Math.abs(this.viewport.scrollTop - this.current.startTop) > 40) this.current.counts = true;
    if (!this.sheet.isOpen && Math.abs(this.viewport.scrollTop - this.chromeAt) > 40) this.hideChrome();
    requestAnimationFrame(() => this.update());
  }

  scrub() {
    if (!this.current) return;
    this.motion.settle();
    this.current.counts = true;
    if (this.paged) this.go(Number(this.scrubber.value));
    else { this.pager.scrollTo(Number(this.scrubber.value) / 1000); this.update(); }
  }

  key(event) {
    if (!this.current) return;
    if (this.marking.isOpen) { if (event.key === "Escape") this.marking.dismiss(); return; }
    if (event.key === "Escape") { if (this.sheet.isOpen) this.sheet.close(); else this.hideChrome(); return; }
    if (this.sheet.isOpen || event.metaKey || event.ctrlKey || event.altKey || event.target === this.scrubber) return;
    if (["ArrowRight", "PageDown", " "].includes(event.key)) { event.preventDefault(); this.turn(event.shiftKey && event.key === " " ? -1 : 1); }
    if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); this.turn(-1); }
  }

  // Chrome: the floating bars over the page

  showChrome() {
    this.chromeAt = this.viewport.scrollTop;
    this.node.classList.add("chrome");
  }

  hideChrome() {
    this.node.classList.remove("chrome");
  }

  toggleChrome() {
    if (this.node.classList.contains("chrome")) this.hideChrome();
    else this.showChrome();
  }

  toggleSheet() {
    if (this.sheet.isOpen) this.sheet.close();
    else this.sheet.open();
  }

  sheetToggled(open) {
    this.tool.setAttribute("aria-expanded", String(open));
    if (open) this.showChrome();
  }

  // Keeps the screen on while an episode is open, when the setting asks for it.

  async holdWake() {
    if (this.settings.values.awake !== "on" || !this.current || this.wakeLock || !("wakeLock" in navigator)) return;
    try {
      this.wakeLock = await navigator.wakeLock.request("screen");
      this.wakeLock.addEventListener("release", () => { this.wakeLock = null; });
    } catch {
      this.wakeLock = null;
    }
  }

  releaseWake() {
    this.wakeLock?.release();
    this.wakeLock = null;
  }
}
