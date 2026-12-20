// Where the app is: the shelf, a book's page or an episode, each the parent of the next. Going back is going to the parent.
// The browser keeps a single entry for the app; the address records the place to open again.
export class Navigation {
  constructor(render) {
    this.render = render;
    this.pendingMotion = null;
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
    this.navigate(link.getAttribute("href"), link.dataset.nav || "forward");
  }

  route() {
    const movement = this.pendingMotion;
    this.pendingMotion = null;
    return this.render(placeOf(location.hash), movement);
  }
}

// The place an address names. `child` is the part after the slug: an episode's number, or the page of the settings.
export function placeOf(hash) {
  const [slug = "", child = "", from = ""] = hash.replace(/^#\/?/, "").split("/");
  return { slug, child, number: Number(child) || 0, from };
}

function parent(hash) {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return null;
  return parts.length === 1 ? "#/" : `#/${parts[0]}`;
}
