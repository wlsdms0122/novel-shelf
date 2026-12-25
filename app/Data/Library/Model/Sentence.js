// A sentence ends at . ! or ? with any closing quotes, before a space. An ellipsis alone is a pause inside a sentence.
const ending = /[.!?]["'”’]*(?=\s)/g;
const quoted = /["'”’]$/;
const quotative = /^\s+(라고|라던|라며|라는|이라|하고|하는|하며|하시|하셨|하니|하더|하였|했|였|이었)/;

// The sentences of a paragraph in order, as { start, end } offsets that leave out the spaces between them.
export function sentences(paragraph) {
  const found = [];
  let start = 0;
  const close = (end) => {
    if (end > start) found.push({ start, end });
    start = end + (paragraph.slice(end).match(/^\s+/)?.[0].length || 0);
  };
  for (const match of paragraph.matchAll(ending)) {
    const end = match.index + match[0].length;
    if (quoted.test(match[0]) && quotative.test(paragraph.slice(end, end + 8))) continue;
    close(end);
  }
  close(paragraph.length);
  return found;
}
