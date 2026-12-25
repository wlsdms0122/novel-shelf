export function episodeURL(novel, episode) {
  return `novels/${novel.slug}/${episode.file}?v=${episode.version}`;
}

export function totalLength(novel) {
  return novel.episodes.reduce((sum, episode) => sum + episode.length, 0);
}

export function titleParts(title) {
  const split = title.indexOf(": ");
  return split < 0 ? { series: "", name: title } : { series: title.slice(0, split), name: title.slice(split + 2) };
}

export function episodeName(episode) {
  return episode.title.replace(/^\d+화?\.\s*/, "");
}

// The first block of an episode file is its title; blocks are separated by blank lines and "*" marks a scene break.
export function episodeBlocks(text) {
  const blocks = text.trim().split(/\n\s*\n/).map((block) => block.trim());
  blocks.shift();
  return blocks.map((block) => (block === "*" ? { kind: "break" } : { kind: "paragraph", text: block }));
}

// The paragraphs of an episode as one text, a line each. Places in an episode are offsets into it.
export function episodeProse(text) {
  return episodeBlocks(text).filter((block) => block.kind === "paragraph").map((block) => block.text).join("\n");
}
