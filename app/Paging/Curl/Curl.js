import { element } from "../../UI/Element/Element.js";
import { fold } from "./Model/Fold.js";

function polygon(points) {
  if (points.length < 3) return "polygon(0 0, 0 0, 0 0)";
  return `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
}

// The layers of a turning page drawn over the reader: the page with its folded part, and shadows along the fold.
export class Curl {
  constructor(layer) {
    this.layer = layer;
    this.parts = null;
  }

  // Copies the page at `pageIndex` of `flow` onto the turning leaf.
  build(flow, pageIndex, pages, pageWidth) {
    const frame = () => {
      const box = element("div", { class: "page-frame" });
      const copy = flow.cloneNode(true);
      copy.removeAttribute("id");
      copy.style.transition = "none";
      copy.style.transform = `translate3d(${-pageIndex * pageWidth}px, 0, 0)`;
      box.append(copy);
      return [box, element("p", { class: "folio" }, `${pageIndex + 1} / ${pages}`)];
    };
    const cast = element("div", { class: "band cast" });
    const leafShade = element("div", { class: "band leaf-shade" });
    const flapShade = element("div", { class: "band flap-shade" });
    const leaf = element("div", { class: "leaf" }, ...frame(), leafShade);
    const flap = element("div", { class: "flap" }, ...frame(), flapShade);
    this.layer.replaceChildren(cast, leaf, element("div", { class: "flap-wrap" }, flap));
    this.layer.hidden = false;
    this.parts = { leaf, flap, bands: [cast, leafShade, flapShade] };
  }

  render(pulled, corner, width, height) {
    if (!this.parts) return;
    const { leaf, flap, bands } = this.parts;
    const shape = fold(pulled, corner, width, height);
    if (!shape) {
      leaf.style.clipPath = "none";
      flap.style.clipPath = polygon([]);
      bands.forEach((band) => { band.style.opacity = "0"; });
      return;
    }
    leaf.style.clipPath = polygon(shape.flat);
    flap.style.clipPath = polygon(shape.folded);
    flap.style.transform = `matrix(${shape.reflection.join(", ")})`;
    const { middle, angle } = shape.line;
    for (const band of bands) {
      band.style.transform = `translate(${middle.x}px, ${middle.y}px) rotate(${angle}rad) translate(-50%, -50%)`;
      band.style.opacity = String(shape.strength);
    }
  }

  clear() {
    this.parts = null;
    this.layer.hidden = true;
    this.layer.replaceChildren();
  }
}
