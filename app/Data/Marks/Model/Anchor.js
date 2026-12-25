const contextLength = 32;

// The fewest letters in a row that tell one place in an episode from another.
const distinctive = 12;

// Remembers a passage by its words and the words around it, so it can be found again after the text is edited.
// `rival` is the score of the most similar other place when the passage was marked.
export function anchorAt(text, start, end) {
  const quote = text.slice(start, end);
  for (let length = contextLength; ; length *= 2) {
    const before = text.slice(Math.max(0, start - length), start);
    const after = text.slice(end, end + length);
    const found = matches({ quote, before, after }, text);
    const own = found.find((match) => match.start === start).score;
    const rival = Math.max(0, ...found.filter((match) => match.start !== start).map((match) => match.score));
    if (rival < own || length > text.length) return { quote, before, after, rival };
  }
}

// Where the passage is in `text` now as { start, end }, or null when no place is surely it.
export function locate(anchor, text) {
  const [best, next] = matches(anchor, text).sort((a, b) => b.score - a.score);
  if (!best || best.score < distinctive || best.score <= anchor.rival || best.score === next?.score) return null;
  return { start: best.start, end: best.start + anchor.quote.length };
}

// Whether the passage stands in `text` with everything around it unchanged.
export function isWhole(anchor, text) {
  return text.includes(anchor.before + anchor.quote + anchor.after);
}

// Every place the quote occurs. The score counts the letters in the unbroken stretch that matches the quote and what surrounds it.
function matches({ quote, before, after }, text) {
  const found = [];
  for (let start = text.indexOf(quote); start >= 0; start = text.indexOf(quote, start + 1)) {
    const end = start + quote.length;
    let ahead = 0;
    while (ahead < before.length && text[start - 1 - ahead] === before[before.length - 1 - ahead]) ahead += 1;
    let behind = 0;
    while (behind < after.length && text[end + behind] === after[behind]) behind += 1;
    found.push({ start, score: letters(text.slice(start - ahead, end + behind)) });
  }
  return found;
}

function letters(text) {
  return text.match(/[\p{L}\p{N}]/gu)?.length || 0;
}
