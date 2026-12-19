// The history of an app: shelf, a book's page and the episode stack. Moving between episodes replaces the entry.
export class Navigation {
  constructor(render) {
    this.render = render;
    this.lastHash = null;
    this.carried = undefined;
    this.pendingMotion = null;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    document.addEventListener("click", (event) => this.follow(event));
    window.addEventListener("hashchange", () => this.route());
  }

  // `how` is push, replace or back; `movement` is forward, back or fade.
  navigate(hash, how = "push", movement) {
    this.pendingMotion = movement || (how === "back" ? "back" : how === "replace" ? "fade" : "forward");
    if (how === "replace") {
      this.carried = history.state?.from ?? null;
      location.replace(hash);
    } else if (how === "back") {
      if (history.state?.from && normal(history.state.from) === normal(hash)) return history.back();
      this.carried = null;
      location.replace(hash);
    } else {
      location.hash = hash;
    }
  }

  follow(event) {
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    if (link.dataset.nav) {
      event.preventDefault();
      this.navigate(link.getAttribute("href"), link.dataset.nav);
      return;
    }
    const cover = link.querySelector(".book");
    if (cover) {
      document.querySelectorAll(".book").forEach((node) => { node.style.viewTransitionName = ""; });
      cover.style.viewTransitionName = "cover";
    }
    this.pendingMotion = "forward";
  }

  async route() {
    if (!history.state) history.replaceState({ from: this.carried !== undefined ? this.carried : this.lastHash }, "");
    this.carried = undefined;
    this.lastHash = normal(location.hash);
    const movement = this.pendingMotion;
    this.pendingMotion = null;
    const [slug = "", number = "", from = ""] = location.hash.replace(/^#\/?/, "").split("/");
    const place = { slug, number: Number(number) || 0, from };
    if (!movement || !document.startViewTransition || this.calm.matches) return this.render(place);
    const root = document.documentElement;
    root.dataset.motion = movement;
    const transition = document.startViewTransition(() => this.render(place));
    transition.finished.finally(() => {
      delete root.dataset.motion;
      document.querySelectorAll(".books .book").forEach((node) => { node.style.viewTransitionName = ""; });
    });
  }
}

function normal(hash) {
  return (hash || "").replace(/\/end$/, "").replace(/^#?\/?$/, "#/") || "#/";
}
