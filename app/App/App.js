import { Library } from "../Data/Library/Library.js";
import { Marks } from "../Data/Marks/Marks.js";
import { Reading } from "../Data/Reading/Reading.js";
import { Settings } from "../Data/Settings/Settings.js";
import { Update } from "../Data/Update/Update.js";
import { Navigation, placeOf } from "../Navigation/Navigation.js";
import { Transition } from "../Navigation/Transition.js";
import { BackSwipe } from "../Navigation/BackSwipe.js";
import { CoverFlight } from "../Navigation/CoverFlight.js";
import { element } from "../UI/Element/Element.js";
import { applyTheme } from "../UI/Theme/Theme.js";
import { Screen } from "../UI/Screen/Screen.js";
import { Toast } from "../UI/Toast/Toast.js";
import { flow, grain } from "../UI/Marble/Marble.js";
import { shelf } from "../Screen/Shelf/Shelf.js";
import { book } from "../Screen/Book/Book.js";
import { Reader } from "../Screen/Reader/Reader.js";
import { Comment } from "../Screen/Comment/Comment.js";
import { marks } from "../Screen/Marks/Marks.js";
import { Storage } from "../Screen/Storage/Storage.js";
import { ViewSettings } from "../Screen/ViewSettings/ViewSettings.js";
import { settings } from "../Screen/Settings/Settings.js";

// Owns the app's state and puts the screen for each address on the page.
class App {
  constructor(root, storage) {
    this.root = root;
    this.library = new Library("novels/index.json");
    this.reading = new Reading(storage);
    this.settings = new Settings(storage);
    this.marks = new Marks(storage);
    this.update = new Update(storage);
    this.navigation = new Navigation((place, movement) => this.render(place, movement));
    this.place = null;
    this.screen = null;
    this.previewed = null;
    this.reloadPending = false;
    this.gathered = new WeakSet();

    this.toast = new Toast();
    this.comment = new Comment({ marks: this.marks, notify: (text, action) => this.toast.show(text, action) });
    this.reader = new Reader({
      reading: this.reading, settings: this.settings, marks: this.marks, comment: this.comment,
      notify: (text) => this.toast.show(text),
      navigate: (hash, movement) => this.navigation.navigate(hash, movement),
    });
    this.storage = new Storage({ update: this.update, check: () => this.check(), notify: (text) => this.toast.show(text) });
    this.transition = new Transition();
    this.flight = new CoverFlight();
    this.backSwipe = new BackSwipe({
      enabled: () => Boolean(this.screen) && !this.reader.isOpen && Boolean(this.navigation.parent),
      current: () => this.screen.node,
      preview: () => this.preview(this.navigation.parent),
      back: () => this.navigation.navigate(this.navigation.parent, "swipe"),
      flight: this.flight,
    });
    document.body.append(this.reader.node, this.comment.node, this.toast.node);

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

  // `movement` is how the screen arrives: forward, back, swipe or fade. Without one it replaces the screen in place, and "refresh" keeps the scroll too.
  async render(place, movement) {
    const previewed = this.previewed;
    this.previewed = null;
    this.place = place;
    if (movement === "swipe" && previewed) return this.show(previewed, movement);
    if (place.slug === "settings") return this.show(this.settingsScreen(place.child), movement);
    let novels;
    try {
      novels = await this.library.load();
    } catch {
      return this.show(this.note(null, "목록을 불러오지 못했어요. 인터넷에 연결된 상태에서 다시 열어 주세요."), movement);
    }
    const novel = novels.find((candidate) => candidate.slug === place.slug);
    if (novel && place.number >= 1 && place.number <= novel.episodes.length) return this.showEpisode(novel, place.number, place.from, movement);
    if (novel && place.child === "marks") {
      const entries = await this.gatherMarks(novel);
      if (this.place === place) this.show(this.marksScreen(novel, entries), movement);
      return;
    }
    this.show(this.screenAt(place, novels), movement);
  }

  // The screen at `place` when it is not an episode.
  screenAt(place, novels) {
    if (place.slug === "settings") return this.settingsScreen(place.child);
    const novel = novels.find((candidate) => candidate.slug === place.slug);
    return novel ? this.bookScreen(novel) : this.shelfScreen(novels);
  }

  // The screen at `hash` as it would open, shown underneath the one a swipe carries away. Going back by the swipe takes it as the next screen.
  preview(hash) {
    const novels = this.library.novels;
    if (!novels) return null;
    this.previewed = this.screenAt(placeOf(hash), novels);
    return this.previewed.node;
  }

  shelfScreen(novels) {
    return new Screen("library", shelf(novels, this.reading), { title: "서가", back: null, action: this.storage.button, threshold: 44 });
  }

  bookScreen(novel) {
    const { nodes, canvas } = book(novel, this.reading, this.marks.of(novel.slug).length);
    return new Screen("book-page", nodes, { title: novel.title, back: { href: "#/", label: "서가" }, action: null, threshold: 200 }, () => flow(canvas, novel.slug));
  }

  marksScreen(novel, entries) {
    const { nodes, action } = marks(novel, entries, {
      open: (mark) => this.comment.open(novel.slug, mark, { onChange: () => this.render(this.place, "refresh") }),
      clear: (own) => this.clearMarks(novel, own),
      notify: (text, action) => this.toast.show(text, action),
    });
    return new Screen("marks-page", nodes, { title: "댓글", back: { href: `#/${novel.slug}`, label: "목차" }, action, threshold: 44 });
  }

  // Removes marks of a novel, and offers to put them back.
  clearMarks(novel, marks) {
    const refresh = () => this.render(this.place, "refresh");
    this.marks.remove(novel.slug, marks);
    refresh();
    this.toast.show(`댓글 ${marks.length}개를 지웠어요`, { label: "되돌리기", run: () => { this.marks.restore(novel.slug, marks); refresh(); } });
  }

  gatherMarks(novel) {
    this.gathered.add(novel);
    return this.marks.gather(novel, (number) => this.library.episodeText(novel, novel.episodes[number - 1]));
  }

  // Once for each version of a novel, marks follow passages that moved to another episode.
  async followMarks(novel) {
    if (this.gathered.has(novel)) return;
    const entries = await this.gatherMarks(novel);
    if (entries.some((entry) => entry.moved)) this.reader.marking.paint();
  }

  // The settings menu, or the page of it `name` names.
  settingsScreen(name) {
    const view = new ViewSettings(this.settings);
    const { title, back, nodes } = settings(name, { storage: this.storage, view, version: this.update.build });
    return new Screen("settings-page", nodes, { title, back, action: null, threshold: 44 }, () => view.listen());
  }

  note(back, message) {
    return new Screen("", [element("p", { class: "note" }, message)], { title: "서가", back, action: null, threshold: 0 });
  }

  // Puts `screen` in place of the shown screen or episode.
  show(screen, movement) {
    if (this.reader.isOpen && this.reloadPending) return this.reloadNow();
    this.transition.settle();
    const leavingReader = this.reader.isOpen;
    const leaving = this.screen;
    const back = movement === "back" || movement === "swipe";
    const moving = back || movement === "forward";
    if (movement !== "swipe") this.backSwipe.discard();
    if (!screen.node.isConnected) (back && leaving ? leaving.node : this.reader.node).before(screen.node);
    if (movement === "refresh" && leaving) screen.scroller.scrollTop = leaving.scroller.scrollTop;
    this.screen = screen;
    document.title = screen.title;
    document.body.classList.remove("reading");
    screen.start();
    const from = leavingReader ? this.reader.node : leaving?.node;
    if (moving && from && movement !== "swipe") this.flight.start(from, screen.node);
    this.transition.slide(moving ? from : null, screen.node, {
      back,
      progress: movement === "swipe" ? this.backSwipe.progress : 0,
      flight: this.flight,
      done: () => {
        leaving?.remove();
        if (leavingReader) this.reader.leave();
        this.backSwipe.release();
      },
    });
  }

  async showEpisode(novel, number, from, movement) {
    let text;
    try {
      text = await this.library.episodeText(novel, novel.episodes[number - 1]);
    } catch {
      return this.show(this.note({ href: `#/${novel.slug}`, label: "목차" }, "이 화를 불러오지 못했어요. 인터넷에 연결된 상태에서 서가를 한 번 열면 모든 화가 이 기기에 저장돼요."), movement);
    }
    this.transition.settle();
    this.followMarks(novel);
    if (this.reader.isOpen) return this.reader.show(novel, number, text, from, movement === "fade");
    const leaving = this.screen;
    this.screen = null;
    this.backSwipe.discard();
    this.reader.show(novel, number, text, from);
    document.body.classList.add("reading");
    this.transition.slide(movement === "forward" ? leaving?.node : null, this.reader.node, { done: () => leaving?.remove() });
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
    if (!this.reader.isOpen && this.place) this.render(this.place, "refresh");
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
    if (!this.reader.isOpen && this.place) this.render(this.place, "refresh");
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
