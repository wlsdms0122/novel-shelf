import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { RoundButton } from "../../UI/Control/Control.js";

// A book's marks in reading order, each leading to its place. `entries` are the marks as looked up in the text.
// `open` shows the sheet of a mark that has no place; `notify` shows a sentence.
export function marks(novel, entries, { open, notify }) {
  const head = element("header", { class: "settings-head" }, element("h1", { class: "large-title" }, "밑줄과 댓글"));
  if (!entries.length) return { nodes: [head, element("p", { class: "note" }, "읽다가 문장을 길게 누르면 줄을 그을 수 있어요")], action: null };
  const sections = byEpisode(novel, entries).map(({ title, entries: own }) =>
    element("section", { class: "group" },
      element("h3", { class: "group-title" }, title),
      element("div", { class: "group-body" }, own.map((entry) => row(novel, entry, open)))));
  return { nodes: [head, ...sections], action: new RoundButton({ label: "내보내기", content: icon("share"), onClick: () => send(novel, entries, notify) }).node };
}

function byEpisode(novel, entries) {
  const numbers = [...new Set(entries.map((entry) => entry.mark.number))];
  return numbers.map((number) => ({ title: novel.episodes[number - 1]?.title || `${number}화`, entries: entries.filter((entry) => entry.mark.number === number) }));
}

function row(novel, { mark, lost }, open) {
  const content = [
    lost ? element("span", { class: "badge" }, "본문이 바뀜") : null,
    element("span", { class: "passage" }, mark.anchor.quote),
    mark.comment ? element("span", { class: "passage-comment" }, mark.comment) : null,
  ];
  if (lost) return element("button", { type: "button", class: "row mark-row", onclick: () => open(mark) }, ...content);
  return element("a", { class: "row mark-row", href: `#/${novel.slug}/${mark.number}/${mark.id}` }, ...content);
}

// The marks as text to hand to whoever edits the novel: episode, passage, comment.
export function marksText(novel, entries) {
  const sections = byEpisode(novel, entries).map(({ title, entries: own }) => [`## ${title}`, ...own.map(({ mark, lost }) => [
    mark.anchor.quote.split("\n").map((line) => `> ${line}`).join("\n>\n"),
    lost ? "(본문이 바뀜)" : null,
    mark.comment ? `댓글: ${mark.comment}` : null,
  ].filter(Boolean).join("\n\n"))].join("\n\n"));
  return [`# ${novel.title}`, ...sections].join("\n\n") + "\n";
}

async function send(novel, entries, notify) {
  const text = marksText(novel, entries);
  if (navigator.share) {
    try {
      return await navigator.share({ text });
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    notify("복사했어요");
  } catch {
    notify("내보내지 못했어요");
  }
}
