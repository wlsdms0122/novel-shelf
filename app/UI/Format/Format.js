const charactersPerMinute = 600;

export function percent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

// Reading time of a character count.
export function duration(characters) {
  const minutes = Math.max(1, Math.round(characters / charactersPerMinute));
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}시간 ${minutes % 60}분` : `${hours}시간`;
}

export function timeLeft(characters) {
  return characters < charactersPerMinute / 2 ? "곧 끝" : `${duration(characters)} 남음`;
}

export function count(characters) {
  return characters >= 10000 ? `${(characters / 10000).toFixed(1).replace(/\.0$/, "")}만 자` : `${characters.toLocaleString()}자`;
}

export function bytes(size) {
  return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(size / 1024))}KB`;
}

export function moment(time) {
  if (!time) return "";
  const date = new Date(time);
  const today = new Date();
  const clock = date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  if (date.toDateString() === today.toDateString()) return `오늘 ${clock}`;
  return `${date.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} ${clock}`;
}
