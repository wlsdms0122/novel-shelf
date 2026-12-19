import { element } from "../Element/Element.js";

export function meter(ratio) {
  return element("span", { class: "meter", style: `--fill: ${ratio}` });
}

export function ring(ratio) {
  return element("span", { class: "ring", style: `--fill: ${ratio}`, "aria-hidden": "true" });
}
