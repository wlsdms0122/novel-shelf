import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { RoundButton } from "../../UI/Control/Control.js";
import { episodePath } from "../../Data/Library/Model/Novel.js";

// A book's marks in reading order, each leading to its place. `entries` are the marks as looked up in the text.
// `open` shows the sheet of a mark that has no place, `clear` removes marks, and `notify` shows a sentence with an optional action.
export function marks(novel, entries, { open, clear, notify }) {
  const head = element("header", { class: "settings-head" }, element("h1", { class: "large-title" }, "댓글"));
  if (!entries.length) return { nodes: [head, element("p", { class: "note" }, "읽다가 문장을 길게 누르면 댓글을 달 수 있어요")], action: null };
  const sections = byEpisode(novel, entries).map(({ title, entries: own }) =>
    element("section", { class: "group" },
      element("h3", { class: "group-title" }, title),
      element("div", { class: "group-body" }, own.map((entry) => row(novel, entry, open)))));
  const all = { label: "모두 지우기", run: () => clear(entries.map((entry) => entry.mark)) };
  const clearing = element("button", { type: "button", class: "plain", onclick: all.run }, all.label);
  return { nodes: [head, ...sections, clearing], action: new RoundButton({ label: "내보내기", content: icon("share"), onClick: () => send(novel, entries, all, notify) }).node };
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

// The marks as text to hand to whoever edits the novel. Each episode gives its file and the version read, and each mark its line and column there, its passage and its comment.
export function marksText(novel, entries) {
  const sections = byEpisode(novel, entries).map(({ title, entries: own }) => {
    const episode = novel.episodes[own[0].mark.number - 1];
    const source = episode ? `${episodePath(novel, episode)} (판 ${episode.version})` : null;
    return [`## ${title}`, source, ...own.map(markText)].filter(Boolean).join("\n\n");
  });
  return [`# ${novel.title}`, ...sections].join("\n\n") + "\n";
}

function markText({ mark, place, lost }) {
  const { origin } = mark;
  const was = origin ? `, 판 ${origin.version}의 ${origin.line}:${origin.column}` : "";
  return [
    lost ? `### 본문이 바뀜${was}` : `### ${place ? `${place.line}:${place.column}` : "자리를 못 읽음"}`,
    mark.anchor.quote.split("\n").map((line) => `> ${line}`).join("\n>\n"),
    mark.comment,
  ].filter(Boolean).join("\n\n");
}

// `after` is the action offered once the marks are handed over.
async function send(novel, entries, after, notify) {
  const text = marksText(novel, entries);
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return notify(`댓글 ${entries.length}개를 내보냈어요`, after);
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    notify(`댓글 ${entries.length}개를 복사했어요`, after);
  } catch {
    notify("내보내지 못했어요");
  }
}
