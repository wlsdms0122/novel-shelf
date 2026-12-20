import { element } from "../Element/Element.js";
import { icon } from "../Icon/Icon.js";

// Form controls of the app. Each keeps its node and shows a value through `set`.

export class RoundButton {
  constructor({ label, content, onClick }) {
    this.node = element("button", { type: "button", class: "round glass", "aria-label": label, onclick: onClick }, content);
  }
}

// One choice out of a few. Options are { value, label, icon?, title? }.
export class Segmented {
  constructor({ options, label, onChange, className = "" }) {
    this.buttons = options.map((option) => element("button", {
      type: "button", class: "segment", "data-value": option.value, "aria-label": option.title || null,
      onclick: () => onChange(option.value),
    }, option.icon ? icon(option.icon) : null, option.label ? element("span", {}, option.label) : null));
    this.node = element("div", { class: `segmented ${className}`, role: "group", "aria-label": label }, element("span", { class: "thumb", "aria-hidden": "true" }), ...this.buttons);
  }

  set(value) {
    const index = this.buttons.findIndex((button) => button.dataset.value === value);
    this.buttons.forEach((button, at) => button.setAttribute("aria-pressed", String(at === index)));
    this.node.style.setProperty("--count", String(this.buttons.length));
    this.node.style.setProperty("--index", String(Math.max(0, index)));
  }
}

// One choice out of a list, the chosen row checked. Options are { value, label }.
export class Choices {
  constructor({ options, label, onChange }) {
    this.buttons = options.map((option) => element("button", {
      type: "button", class: "row choice", "data-value": option.value, onclick: () => onChange(option.value),
    }, element("span", { class: "row-label" }, option.label), icon("check")));
    this.node = element("div", { class: "group-body", role: "group", "aria-label": label }, ...this.buttons);
  }

  set(value) {
    for (const button of this.buttons) button.setAttribute("aria-pressed", String(button.dataset.value === value));
  }
}

// Choices shown as previews with a label under each. Options are { value, label, preview }.
export class Tiles {
  constructor({ options, label, onChange, className = "" }) {
    this.buttons = options.map((option) => element("button", {
      type: "button", class: "tile", "data-value": option.value, onclick: () => onChange(option.value),
    }, element("span", { class: "tile-preview" }, option.preview), element("span", { class: "tile-label" }, option.label)));
    this.node = element("div", { class: `tiles ${className}`, role: "group", "aria-label": label }, ...this.buttons);
  }

  set(value) {
    for (const button of this.buttons) button.setAttribute("aria-pressed", String(button.dataset.value === value));
  }
}

export class Stepper {
  constructor({ down, up, onStep }) {
    this.less = element("button", { type: "button", class: "step-less", "aria-label": down.label, onclick: () => onStep(-1) }, down.content);
    this.more = element("button", { type: "button", class: "step-more", "aria-label": up.label, onclick: () => onStep(1) }, up.content);
    this.value = element("output", { class: "step-value" });
    this.node = element("div", { class: "stepper" }, this.less, this.value, this.more);
  }

  set(value, { min, max }) {
    this.value.value = String(value);
    this.less.disabled = value <= min;
    this.more.disabled = value >= max;
  }
}

export class Slider {
  constructor({ label, min, max, low, high, onInput }) {
    this.input = element("input", { type: "range", min, max, step: 1, "aria-label": label, oninput: (event) => onInput(Number(event.target.value)) });
    this.min = min;
    this.max = max;
    this.node = element("div", { class: "slider" }, low, this.input, high);
  }

  set(value) {
    this.input.value = String(value);
    this.input.style.setProperty("--fill", String((value - this.min) / (this.max - this.min)));
  }
}

export class Switch {
  constructor({ label, onChange }) {
    this.input = element("input", { type: "checkbox", role: "switch", class: "switch", "aria-label": label, onchange: (event) => onChange(event.target.checked) });
    this.node = this.input;
  }

  set(on) {
    this.input.checked = on;
  }
}

// An inset grouped list. Rows are { label, detail?, control?, href?, onClick? }.
export function group(rows, title) {
  return element("section", { class: "group" },
    title ? element("h3", { class: "group-title" }, title) : null,
    element("div", { class: "group-body" }, rows.map(row)));
}

function row({ label, detail, control, href, onClick }) {
  const content = [element("span", { class: "row-label" }, label), detail ? element("span", { class: "row-detail" }, detail) : null, control || null];
  if (href) return element("a", { class: "row link", href }, ...content, icon("forward"));
  if (onClick) return element("button", { type: "button", class: "row link", onclick: onClick }, ...content, icon("forward"));
  return element("div", { class: "row" }, ...content);
}
