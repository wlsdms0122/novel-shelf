export function episodeURL(novel, episode) {
  return `${episodePath(novel, episode)}?v=${episode.version}`;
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

// The path of an episode's file in the repository.
export function episodePath(novel, episode) {
  return `novels/${novel.slug}/${episode.file}`;
}

// The first block of an episode file is its title; blocks are separated by blank lines and "*" marks a scene break.
// `at` is where a block starts in the file.
export function episodeBlocks(text) {
  const blocks = text.trim().split(/\n\s*\n/).map((block) => block.trim());
  let end = text.indexOf(blocks[0]) + blocks[0].length;
  return blocks.slice(1).map((block) => {
    const at = text.indexOf(block, end);
    end = at + block.length;
    return block === "*" ? { kind: "break", at } : { kind: "paragraph", text: block, at };
  });
}

// The paragraphs of an episode as one text, a line each. Places in an episode are offsets into it.
export function episodeProse(text) {
  return episodeBlocks(text).filter((block) => block.kind === "paragraph").map((block) => block.text).join("\n");
}

// Where an offset into the prose of an episode is in its file, as { line, column } counted from 1.
export function filePlace(text, offset) {
  let start = 0;
  for (const block of episodeBlocks(text)) {
    if (block.kind !== "paragraph") continue;
    if (offset <= start + block.text.length) {
      const before = text.slice(0, block.at + offset - start);
      return { line: before.split("\n").length, column: before.length - before.lastIndexOf("\n") };
    }
    start += block.text.length + 1;
  }
  return null;
}
