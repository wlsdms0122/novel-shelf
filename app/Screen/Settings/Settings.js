import { element } from "../../UI/Element/Element.js";
import { group } from "../../UI/Control/Control.js";

// The pages the settings menu leads to, by their name in the address.
const pages = {
  storage: { title: "저장과 업데이트", nodes: ({ storage }) => [storage.section] },
  display: {
    title: "화면",
    nodes: ({ view }) => [
      element("section", { class: "group" }, element("h3", { class: "group-title" }, "배경"), view.controls.theme.node),
      group([{ label: "화면 꺼짐 방지", control: view.controls.awake.node }]),
    ],
  },
  text: {
    title: "글자",
    nodes: ({ view }) => [
      element("section", { class: "group" }, element("h3", { class: "group-title" }, "글꼴"), view.controls.font.node),
      element("section", { class: "group text-card" }, element("h3", { class: "group-title" }, "크기"),
        element("div", { class: "group-body" }, element("div", { class: "card-row" }, view.controls.size.node))),
      group([
        { label: "줄 간격", control: view.controls.leading.node },
        { label: "여백", control: view.controls.margin.node },
        { label: "정렬", control: view.controls.align.node },
      ], "문단"),
    ],
  },
  mode: {
    title: "넘기기",
    nodes: ({ view }) => [element("section", { class: "group" }, view.controls.modeList.node)],
  },
};

// The settings menu, or the page `name` names. `view` holds the reader's view controls; `version` is the app's build.
export function settings(name, { storage, view, version }) {
  const page = pages[name];
  if (page) return { title: page.title, back: { href: "#/settings", label: "설정" }, nodes: [titled(page.title), ...page.nodes({ storage, view })] };
  return {
    title: "설정",
    back: { href: "#/", label: "서가" },
    nodes: [
      titled("설정"),
      group([{ label: "저장과 업데이트", detail: storage.summary, href: "#/settings/storage" }]),
      group([
        { label: "화면", detail: view.summaries.display, href: "#/settings/display" },
        { label: "글자", detail: view.summaries.text, href: "#/settings/text" },
        { label: "넘기기", detail: view.summaries.mode, href: "#/settings/mode" },
      ], "읽기"),
      element("button", { type: "button", class: "plain reset", onclick: () => view.reset() }, "읽기 설정 기본값으로 되돌리기"),
      group([{ label: "앱 버전", detail: version || "개발판" }], "정보"),
    ],
  };
}

function titled(title) {
  return element("header", { class: "settings-head" }, element("h1", { class: "large-title" }, title));
}
