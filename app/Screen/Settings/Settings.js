import { element } from "../../UI/Element/Element.js";
import { group } from "../../UI/Control/Control.js";

// The pages the settings menu leads to, by their name in the address.
const pages = {
  reading: {
    title: "읽기 설정",
    nodes: ({ view }) => {
      const { size, theme, font, mode, leading, margin, align, awake } = view.controls;
      return [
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
        element("button", { type: "button", class: "plain reset", onclick: () => view.reset() }, "기본값으로 되돌리기"),
      ];
    },
  },
};

// The settings menu, or the page `name` names. `view` holds the reader's view controls; `version` is the app's build.
export function settings(name, { storage, view, version }) {
  const page = pages[name];
  if (page) return { title: page.title, back: { href: "#/settings", label: "설정" }, nodes: [titled(page.title), ...page.nodes({ view })] };
  return {
    title: "설정",
    back: { href: "#/", label: "서가" },
    nodes: [
      titled("설정"),
      group([{ label: "읽기 설정", href: "#/settings/reading" }]),
      element("section", { class: "group" },
        element("h3", { class: "group-title" }, "정보"),
        element("div", { class: "group-body" },
          element("div", { class: "row" }, element("span", { class: "row-label" }, "앱 버전"), element("span", { class: "row-detail" }, version || "개발판")),
          storage.row)),
    ],
  };
}

function titled(title) {
  return element("header", { class: "settings-head" }, element("h1", { class: "large-title" }, title));
}
