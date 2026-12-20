import { element } from "../Element/Element.js";
import { Bar } from "../Bar/Bar.js";

// One screen of the app: a scrolling page under its top bar. A transition moves it as a whole.
export class Screen {
  // `kind` names the page for its styles; `bar` is what the top bar shows. `run` starts what the screen runs while it is shown and returns how to stop it.
  constructor(kind, nodes, bar, run = () => () => {}) {
    this.title = bar.title;
    this.run = run;
    this.bar = new Bar(bar);
    this.page = element("main", { class: `page ${kind}` }, nodes);
    this.scroller = element("div", { class: "scroller" }, this.page);
    this.node = element("div", { class: "screen" }, this.scroller, this.bar.node);
    this.stop = () => {};
    this.scroller.addEventListener("scroll", () => this.bar.follow(this.scroller.scrollTop), { passive: true });
  }

  start() {
    this.stop = this.run();
  }

  remove() {
    this.stop();
    this.node.remove();
  }
}
