import { episodeName } from "../../Data/Library/Model/Novel.js";
import { element } from "../../UI/Element/Element.js";
import { cover } from "../../UI/Cover/Cover.js";
import { ring } from "../../UI/Progress/Progress.js";
import { group } from "../../UI/Control/Control.js";
import { percent } from "../../UI/Format/Format.js";

// A book's page: its cover over the flowing marble, what it is, where to start reading, the way to its marks, and its contents.
export function book(novel, reading, markCount) {
  const point = reading.resumePoint(novel);
  const here = point && point.ratio < 1 ? point.number : 0;
  const read = reading.readRatio(novel);
  const canvas = element("canvas", { class: "hero-canvas", "aria-hidden": "true" });
  const front = cover(novel, "large");
  const nodes = [
    element("section", { class: "hero" }, canvas, front),
    element("section", { class: "book-head" },
      element("h2", {}, novel.title),
      element("p", { class: "stats" },
        element("span", {}, `${novel.episodes.length}화`),
        point ? element("span", {}, point.ratio === 1 ? "다 읽음" : `${percent(read)} 읽음`) : null),
      element("p", { class: "description" }, novel.description),
      element("p", { class: "method meta" }, novel.method),
      resumeButton(novel, point, here)),
    markCount ? element("div", { class: "book-marks" }, group([{ label: "밑줄과 댓글", detail: String(markCount), href: `#/${novel.slug}/marks` }])) : null,
    element("h3", { class: "section-title" }, "목차"),
    element("ol", { class: "contents" }, novel.episodes.map((episode, index) => contentsRow(novel, episode, index + 1, point, here, reading))),
  ];
  return { nodes: nodes.filter(Boolean), canvas };
}

function resumeButton(novel, point, here) {
  let label;
  let fill = 0;
  if (!point) label = "1화부터 읽기";
  else if (point.ratio === 1) label = "처음부터 다시 읽기";
  else if (point.ratio === 0) label = `${here}화 읽기`;
  else { label = `${here}화 이어 읽기`; fill = point.ratio; }
  return element("a", { class: "primary", href: `#/${novel.slug}/${here || 1}`, style: `--fill: ${fill}` },
    element("span", {}, label), fill ? element("span", { class: "meta" }, percent(fill)) : null);
}

function contentsRow(novel, episode, number, point, here, reading) {
  const { ratio, done } = reading.episodeState(novel.slug, number);
  let side = null;
  if (number === here) side = point.ratio > 0 ? `읽는 중 ${percent(point.ratio)}` : "읽을 차례";
  else if (done) side = "다 읽음";
  else if (ratio > 0) side = percent(ratio);
  return element("li", {}, element("a", { href: `#/${novel.slug}/${number}`, class: number === here ? "here" : done ? "done" : null },
    element("span", { class: "number" }, String(number).padStart(2, "0")),
    element("span", { class: "episode-title" }, episodeName(episode)),
    element("span", { class: "meta side" }, ratio > 0 && !done ? ring(ratio) : null, side)));
}
