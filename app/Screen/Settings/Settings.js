import { element } from "../../UI/Element/Element.js";
import { group } from "../../UI/Control/Control.js";

// The app's settings: what this device keeps and updates, then how the reader looks.
export function settings(storage, view) {
  const { size, theme, font, mode, leading, margin, align, awake } = view.controls;
  return [
    element("header", { class: "settings-head" }, element("h1", { class: "large-title" }, "설정")),
    storage.section,
    element("section", { class: "group" }, element("h3", { class: "group-title" }, "배경"), theme.node),
    element("section", { class: "group" }, element("h3", { class: "group-title" }, "글꼴"), font.node),
    element("section", { class: "group text-card" }, element("h3", { class: "group-title" }, "글자 크기"),
      element("div", { class: "group-body" }, element("div", { class: "card-row" }, size.node))),
    element("section", { class: "group" }, element("h3", { class: "group-title" }, "넘기기"), mode.node),
    group([
      { label: "줄 간격", control: leading.node },
      { label: "여백", control: margin.node },
      { label: "정렬", control: align.node },
      { label: "화면 꺼짐 방지", control: awake.node },
    ], "레이아웃"),
    element("button", { type: "button", class: "plain reset", onclick: () => view.reset() }, "보기 설정 기본값으로 되돌리기"),
  ];
}
