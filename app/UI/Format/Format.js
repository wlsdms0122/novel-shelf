export function percent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

export function moment(time) {
  if (!time) return "";
  const date = new Date(time);
  const today = new Date();
  const clock = date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  if (date.toDateString() === today.toDateString()) return `오늘 ${clock}`;
  return `${date.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} ${clock}`;
}
