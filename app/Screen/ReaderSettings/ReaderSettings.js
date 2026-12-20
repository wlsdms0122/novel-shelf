import { element } from "../../UI/Element/Element.js";
import { Sheet } from "../../UI/Sheet/Sheet.js";
import { group } from "../../UI/Control/Control.js";
import { ViewSettings } from "../ViewSettings/ViewSettings.js";

// The reader's view settings in a sheet. The page behind it changes as the settings do.
export class ReaderSettings {
  constructor(settings, onToggle) {
    const view = new ViewSettings(settings);
    const { size, brightness, theme, font, mode, leading, margin, align, awake } = view.controls;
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
      element("button", { type: "button", class: "plain reset", onclick: () => view.reset() }, "기본값으로 되돌리기"));
    this.node = this.sheetView.node;
    view.listen();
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
}
