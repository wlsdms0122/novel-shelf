import { totalLength } from "../../Data/Library/Model/Novel.js";
import { element } from "../../UI/Element/Element.js";
import { cover } from "../../UI/Cover/Cover.js";
import { meter } from "../../UI/Progress/Progress.js";
import { percent, duration } from "../../UI/Format/Format.js";

// The shelf: the book read last, then every book.
export function shelf(novels, reading) {
  const episodes = novels.reduce((sum, novel) => sum + novel.episodes.length, 0);
  const recent = reading.recent(novels);
  return [
    element("header", { class: "library-head" },
      element("h1", { class: "large-title" }, "서가"),
      element("p", { class: "meta" }, `책 ${novels.length}권 · ${episodes}화`)),
    recent ? continueCard(recent, reading) : null,
    element("h2", { class: "section-title" }, "책장"),
    element("ul", { class: "books" }, novels.map((novel) => bookCard(novel, reading))),
  ];
}

function continueCard(novel, reading) {
  const point = reading.resumePoint(novel);
  const episode = novel.episodes[point.number - 1];
  const read = reading.readRatio(novel);
  const finished = point.ratio === 1;
  return element("a", { class: "continue", href: finished ? `#/${novel.slug}` : `#/${novel.slug}/${point.number}` },
    cover(novel, "small"),
    element("div", { class: "continue-body" },
      element("p", { class: "eyebrow" }, finished ? "다 읽은 책" : "이어 읽기"),
      element("h3", {}, novel.title),
      element("p", { class: "meta" }, episode.title),
      meter(read),
      element("p", { class: "meta" }, finished ? "끝까지 읽었어요" : `${percent(read)} · 남은 시간 ${duration(totalLength(novel) * (1 - read))}`)),
    element("span", { class: "play", "aria-hidden": "true" }));
}

function bookCard(novel, reading) {
  const point = reading.resumePoint(novel);
  const read = reading.readRatio(novel);
  let state = `${novel.episodes.length}화 · ${duration(totalLength(novel))}`;
  if (point) state = point.ratio === 1 ? "다 읽음" : `${point.number}화 읽는 중 · ${percent(read)}`;
  return element("li", {}, element("a", { class: "book-card", href: `#/${novel.slug}` },
    cover(novel, "shelf"),
    element("p", { class: "card-title" }, novel.title),
    point ? meter(read) : null,
    element("p", { class: point && point.ratio < 1 ? "meta reading-now" : "meta" }, state)));
}
