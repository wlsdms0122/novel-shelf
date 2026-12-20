// Where the app is: the shelf, a book's page or an episode, each the parent of the next. Going back is going to the parent.
// The browser keeps a single entry for the app; the address records the place to open again.
export class Navigation {
  constructor(render) {
    this.render = render;
    this.pendingMotion = null;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    document.addEventListener("click", (event) => this.follow(event));
    window.addEventListener("hashchange", () => this.route());
  }

  get parent() {
    return parent(location.hash);
  }

  // `movement` is forward, back, swipe or fade.
  navigate(hash, movement = "forward") {
    history.replaceState(null, "", hash);
    this.pendingMotion = movement;
    return this.route();
  }

  back() {
    const hash = this.parent;
    if (hash) return this.navigate(hash, "back");
  }

  follow(event) {
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    event.preventDefault();
    const cover = link.querySelector(".book");
    if (cover) {
      document.querySelectorAll(".book").forEach((node) => { node.style.viewTransitionName = ""; });
      cover.style.viewTransitionName = "cover";
    }
    this.navigate(link.getAttribute("href"), link.dataset.nav || "forward");
  }

  async route() {
    const movement = this.pendingMotion;
    this.pendingMotion = null;
    const [slug = "", number = "", from = ""] = location.hash.replace(/^#\/?/, "").split("/");
    const place = { slug, number: Number(number) || 0, from };
    if (!movement || !document.startViewTransition || this.calm.matches) return this.render(place);
    const root = document.documentElement;
    root.dataset.motion = movement;
    const transition = document.startViewTransition(() => {
      root.dataset.arriving = "";
      return this.render(place);
    });
    transition.finished.finally(() => {
      delete root.dataset.motion;
      delete root.dataset.arriving;
      document.querySelectorAll(".books .book").forEach((node) => { node.style.viewTransitionName = ""; });
    });
  }
}

function parent(hash) {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return null;
  return parts.length === 1 ? "#/" : `#/${parts[0]}`;
}
