import { sizes } from "../../Data/Settings/Settings.js";
import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { Sheet } from "../../UI/Sheet/Sheet.js";
import { Segmented, Tiles, Stepper, Slider, Switch, group } from "../../UI/Control/Control.js";

const themes = [
  { value: "auto", label: "자동" },
  { value: "white", label: "흰색" },
  { value: "paper", label: "종이" },
  { value: "dark", label: "어둡게" },
];

// The reader's view settings in a sheet. The page behind it changes as the settings do.
export class ReaderSettings {
  constructor(settings, onToggle) {
    this.settings = settings;
    const change = (key) => (value) => settings.change({ [key]: value });
    this.controls = {
      size: new Stepper({
        down: { label: "글자 작게", content: element("span", { class: "size-glyph small" }, "가") },
        up: { label: "글자 크게", content: element("span", { class: "size-glyph large" }, "가") },
        onStep: (step) => settings.change({ size: Math.min(sizes.max, Math.max(sizes.min, settings.values.size + step)) }),
      }),
      brightness: new Slider({ label: "밝기", min: 40, max: 100, low: icon("moon"), high: icon("sun"), onInput: change("brightness") }),
      theme: new Tiles({ label: "배경", onChange: change("theme"), className: "themes", options: themes.map((theme) => ({ ...theme, preview: element("span", { class: `swatch ${theme.value}` }, "가") })) }),
      font: new Tiles({ label: "글꼴", onChange: change("font"), className: "fonts", options: [
        { value: "serif", label: "명조", preview: element("span", { class: "sample serif" }, "가나다") },
        { value: "sans", label: "고딕", preview: element("span", { class: "sample sans" }, "가나다") },
      ] }),
      mode: new Segmented({ label: "넘기기", onChange: change("mode"), options: [
        { value: "curl", label: "책장" }, { value: "slide", label: "밀기" }, { value: "none", label: "없음" }, { value: "scroll", label: "스크롤" },
      ] }),
      leading: new Segmented({ label: "줄 간격", onChange: change("leading"), options: [
        { value: "tight", icon: "leading-tight", title: "좁게" }, { value: "normal", icon: "leading-normal", title: "보통" }, { value: "loose", icon: "leading-loose", title: "넓게" },
      ] }),
      margin: new Segmented({ label: "여백", onChange: change("margin"), options: [
        { value: "narrow", icon: "margin-narrow", title: "좁게" }, { value: "normal", icon: "margin-normal", title: "보통" }, { value: "wide", icon: "margin-wide", title: "넓게" },
      ] }),
      align: new Segmented({ label: "정렬", onChange: change("align"), options: [
        { value: "justify", icon: "align-justify", title: "양쪽 정렬" }, { value: "start", icon: "align-start", title: "왼쪽 정렬" },
      ] }),
      awake: new Switch({ label: "화면 꺼짐 방지", onChange: (on) => settings.change({ awake: on ? "on" : "off" }) }),
    };
    const { size, brightness, theme, font, mode, leading, margin, align, awake } = this.controls;
    this.sheetView = new Sheet({ title: "보기 설정", dim: false, onToggle });
    this.sheetView.panel.classList.add("reader-settings");
    this.sheetView.body.append(
      element("section", { class: "group text-card" }, element("div", { class: "group-body" },
        element("div", { class: "card-row" }, size.node),
        element("div", { class: "card-row" }, brightness.node))),
      element("section", { class: "group" }, element("h3", { class: "group-title" }, "배경"), theme.node),
      element("section", { class: "group" }, element("h3", { class: "group-title" }, "글꼴"), font.node),
      element("section", { class: "group" }, element("h3", { class: "group-title" }, "넘기기"), mode.node),
      group([
        { label: "줄 간격", control: leading.node },
        { label: "여백", control: margin.node },
        { label: "정렬", control: align.node },
        { label: "화면 꺼짐 방지", control: awake.node },
      ], "레이아웃"),
      element("button", { type: "button", class: "plain reset", onclick: () => settings.reset() }, "기본값으로 되돌리기"));
    this.node = this.sheetView.node;
    this.show(settings.values);
    settings.listen((values) => this.show(values));
  }

  get isOpen() {
    return this.sheetView.isOpen;
  }

  open() {
    this.sheetView.open();
  }

  close() {
    this.sheetView.close();
  }

  show(values) {
    const { size, brightness, theme, font, mode, leading, margin, align, awake } = this.controls;
    size.set(values.size, sizes);
    brightness.set(values.brightness);
    theme.set(values.theme);
    font.set(values.font);
    mode.set(values.mode);
    leading.set(values.leading);
    margin.set(values.margin);
    align.set(values.align);
    awake.set(values.awake === "on");
  }
}
