import { Library } from "../Data/Library/Library.js";
import { Reading } from "../Data/Reading/Reading.js";
import { Settings } from "../Data/Settings/Settings.js";
import { Update } from "../Data/Update/Update.js";
import { Navigation } from "../Navigation/Navigation.js";
import { BackSwipe } from "../Navigation/BackSwipe.js";
import { CoverFlight } from "../Navigation/CoverFlight.js";
import { element } from "../UI/Element/Element.js";
import { applyTheme } from "../UI/Theme/Theme.js";
import { Bar } from "../UI/Bar/Bar.js";
import { Toast } from "../UI/Toast/Toast.js";
import { flow, grain } from "../UI/Marble/Marble.js";
import { shelf } from "../Screen/Shelf/Shelf.js";
import { book } from "../Screen/Book/Book.js";
import { Reader } from "../Screen/Reader/Reader.js";
import { Storage } from "../Screen/Storage/Storage.js";

// Owns the app's state and puts the screen for each address on the page.
class App {
  constructor(root, storage) {
    this.root = root;
    this.library = new Library("novels/index.json");
    this.reading = new Reading(storage);
    this.settings = new Settings(storage);
    this.update = new Update(storage);
    this.navigation = new Navigation((place) => this.render(place));
    this.place = null;
    this.stopHero = () => {};
    this.reloadPending = false;

    this.bar = new Bar();
    this.page = element("main", { class: "page" });
    this.scroller = element("div", { class: "scroller" }, this.page);
    this.toast = new Toast();
    this.reader = new Reader({ reading: this.reading, settings: this.settings, navigate: (hash, movement) => this.navigation.navigate(hash, movement) });
    this.storage = new Storage({ update: this.update, check: () => this.check() });
    this.backSwipe = new BackSwipe({ page: this.scroller, bar: this.bar.node }, {
      enabled: () => !this.reader.isOpen && Boolean(this.navigation.parent),
      preview: () => this.preview(this.navigation.parent),
      back: () => this.navigation.navigate(this.navigation.parent, "swipe"),
      flight: new CoverFlight(),
    });
    document.body.append(this.bar.node, this.scroller, this.reader.node, this.storage.node, this.toast.node);

    this.scroller.addEventListener("scroll", () => this.bar.follow(this.scroller.scrollTop), { passive: true });
    fitScreen(root);
    window.addEventListener("resize", () => fitScreen(root));
    applyTheme(this.settings.values, root);
    this.settings.listen((values) => applyTheme(values, root));
    root.style.setProperty("--grain", `url(${grain()})`);
    this.update.watch(() => this.newVersion());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") this.resume(); });
    blockBrowserGestures();
  }

  async start() {
    await this.navigation.route();
    if (sessionStorage.getItem("updated")) {
      sessionStorage.removeItem("updated");
      this.toast.show("새 버전으로 업데이트했어요");
    }
    await this.update.register();
    this.storage.follow(await this.library.load());
  }

  async render(place) {
    this.backSwipe.reset();
    this.place = place;
    let novels;
    try {
      novels = await this.library.load();
    } catch {
      return this.showNote(null, "목록을 불러오지 못했어요. 인터넷에 연결된 상태에서 다시 열어 주세요.");
    }
    const novel = novels.find((candidate) => candidate.slug === place.slug);
    if (!novel) return this.showShelf(novels);
    if (place.number >= 1 && place.number <= novel.episodes.length) return this.showEpisode(novel, place.number, place.from);
    this.showBook(novel);
  }

  // The screen at `hash` as it would open, for showing underneath the one leaving.
  preview(hash) {
    const novels = this.library.novels;
    const slug = (hash || "").replace(/^#\/?/, "");
    const novel = novels?.find((candidate) => candidate.slug === slug);
    if (!novels || (slug && !novel)) return null;
    const [kind, nodes] = novel ? ["book-page", book(novel, this.reading).nodes] : ["library", shelf(novels, this.reading)];
    return element("main", { class: `page ${kind}` }, nodes);
  }

  showShelf(novels) {
    const leaving = this.page.querySelector(".hero .book")?.dataset.slug;
    this.leave();
    this.showPage("library", shelf(novels, this.reading), { title: "서가", back: null, action: this.storage.button, threshold: 44 });
    const match = leaving && this.page.querySelector(`.books .book[data-slug="${leaving}"]`);
    if (match) match.style.viewTransitionName = "cover";
  }

  showBook(novel) {
    this.leave();
    const { nodes, canvas } = book(novel, this.reading);
    this.showPage("book-page", nodes, { title: novel.title, back: { href: "#/", label: "서가" }, action: null, threshold: 200 });
    requestAnimationFrame(() => {
      if (canvas.isConnected) this.stopHero = flow(canvas, novel.slug);
    });
  }

  async showEpisode(novel, number, from) {
    this.stopHero();
    this.stopHero = () => {};
    let text;
    try {
      text = await this.library.episodeText(novel, novel.episodes[number - 1]);
    } catch {
      this.leave();
      return this.showNote({ href: `#/${novel.slug}`, label: "목차" }, "이 화를 불러오지 못했어요. 인터넷에 연결된 상태에서 서가를 한 번 열면 모든 화가 이 기기에 저장돼요.");
    }
    this.bar.node.hidden = true;
    this.scroller.hidden = true;
    document.body.classList.add("reading");
    this.reader.show(novel, number, text, from);
  }

  showNote(back, message) {
    this.showPage("", [element("p", { class: "note" }, message)], { title: "서가", back, action: null, threshold: 0 });
  }

  showPage(kind, nodes, bar) {
    this.bar.set(bar);
    document.title = bar.title;
    this.page.className = `page ${kind}`;
    this.page.replaceChildren(...nodes.filter(Boolean));
    this.scroller.scrollTop = 0;
    this.bar.follow(0);
  }

  // Leaves the reader and the book page's moving hero.
  leave() {
    this.stopHero();
    this.stopHero = () => {};
    if (!this.reader.isOpen) return;
    if (this.reloadPending) this.reloadNow();
    this.reader.leave();
    document.body.classList.remove("reading");
    this.bar.node.hidden = false;
    this.scroller.hidden = false;
  }

  // Checks the list and the app version. Resolves to a sentence for the reader.
  async check() {
    let added;
    try {
      added = await this.library.reload();
    } catch {
      return "인터넷에 연결되지 않았어요";
    }
    await this.update.check().catch(() => {});
    if (added === null) return "이미 최신이에요";
    this.storage.follow(this.library.novels);
    if (!this.reader.isOpen && this.place) this.render(this.place);
    return added ? `새 화 ${added}개를 받았어요` : "목록을 새로 받았어요";
  }

  async resume() {
    this.update.check().catch(() => {});
    let added;
    try {
      added = await this.library.reload();
    } catch {
      return;
    }
    if (added === null) return;
    this.storage.follow(this.library.novels);
    if (!this.reader.isOpen && this.place) this.render(this.place);
    if (added) this.toast.show(`새 화 ${added}개가 올라왔어요`);
  }

  // A new version took over. The page reloads now, or when the open episode is left.
  newVersion() {
    if (this.reader.isOpen) this.reloadPending = true;
    else this.reloadNow();
  }

  reloadNow() {
    sessionStorage.setItem("updated", "1");
    location.reload();
  }
}

// The app's height. An installed app fills the whole screen, which iOS can report shorter than it draws when the status bar is translucent.
function fitScreen(root) {
  const installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const portrait = innerHeight >= innerWidth;
  const screenHeight = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  root.style.setProperty("--app-height", `${installed ? Math.max(innerHeight, screenHeight) : innerHeight}px`);
}

function blockBrowserGestures() {
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(type, (event) => event.preventDefault());
  }
  document.addEventListener("touchmove", (event) => {
    if (event.touches.length > 1) event.preventDefault();
  }, { passive: false });
  document.addEventListener("dblclick", (event) => event.preventDefault());
  document.addEventListener("contextmenu", (event) => event.preventDefault());
}

new App(document.documentElement, localStorage).start();
