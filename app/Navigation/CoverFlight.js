// When one screen gives way to another that shows the same book's cover, a copy of the cover flies from its place on the first to its place on the second.
export class CoverFlight {
  constructor() {
    this.node = null;
    this.ratio = 0;
  }

  // Both screens are in place when it starts: the leaving one where it is, the arriving one where it will rest.
  start(leaving, arriving) {
    this.reset();
    const pair = coverPair(leaving, arriving);
    if (!pair) return;
    const [from, to] = pair;
    const start = from.getBoundingClientRect();
    const end = to.getBoundingClientRect();
    this.from = from;
    this.to = to;
    this.move = { x: end.left - start.left, y: end.top - start.top, scaleX: end.width / start.width, scaleY: end.height / start.height };
    this.node = from.cloneNode(true);
    this.node.classList.add("flight");
    Object.assign(this.node.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` });
    document.body.append(this.node);
    from.style.visibility = "hidden";
    to.style.visibility = "hidden";
    this.place(0);
  }

  // `ratio` is how far the cover has gone, from 0 to 1.
  place(ratio) {
    if (!this.node) return;
    this.ratio = ratio;
    this.node.style.transform = this.transform(ratio);
  }

  returning() {
    this.node?.classList.add("returning");
  }

  // Flies the rest of the way. Resolves to the animation, or null with nothing in flight.
  land(timing) {
    if (!this.node) return null;
    this.node.classList.remove("returning");
    return this.node.animate([{ transform: this.transform(this.ratio) }, { transform: this.transform(1) }], timing);
  }

  reset() {
    if (!this.node) return;
    this.node.remove();
    this.node = null;
    this.from.style.visibility = "";
    this.to.style.visibility = "";
  }

  transform(ratio) {
    const { x, y, scaleX, scaleY } = this.move;
    return `translate(${x * ratio}px, ${y * ratio}px) scale(${1 + (scaleX - 1) * ratio}, ${1 + (scaleY - 1) * ratio})`;
  }
}

// The book page's cover and the same book on the shelf, in the order of the two screens.
function coverPair(leaving, arriving) {
  const leavingHero = leaving.querySelector(".hero .book");
  const hero = leavingHero ?? arriving.querySelector(".hero .book");
  if (!hero) return null;
  const card = (leavingHero ? arriving : leaving).querySelector(`.books .book[data-slug="${hero.dataset.slug}"]`);
  if (!card) return null;
  return leavingHero ? [hero, card] : [card, hero];
}
