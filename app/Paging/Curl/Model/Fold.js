// The fold of a page whose corner is pulled to a point: the fold line is the perpendicular bisector of the corner and the point.

// Clips a convex polygon to the half plane where `inside` is not negative (Sutherland-Hodgman).
function clip(points, inside) {
  const out = [];
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const before = points[(index + points.length - 1) % points.length];
    const a = inside(before);
    const b = inside(point);
    const cross = () => {
      const t = a / (a - b);
      return [before[0] + (point[0] - before[0]) * t, before[1] + (point[1] - before[1]) * t];
    };
    if (b >= 0) {
      if (a < 0) out.push(cross());
      out.push(point);
    } else if (a >= 0) out.push(cross());
  }
  return out;
}

// Keeps the pulled point where the page stays attached at the spine, the left edge.
function hold(point, corner, width, height) {
  let held = point;
  const pull = (center, radius) => {
    const dx = held.x - center.x;
    const dy = held.y - center.y;
    const distance = Math.hypot(dx, dy);
    if (distance > radius) held = { x: center.x + (dx / distance) * radius, y: center.y + (dy / distance) * radius };
  };
  pull({ x: 0, y: corner.y }, width);
  pull({ x: 0, y: height - corner.y }, Math.hypot(width, height));
  return held;
}

// The flat part, the folded part with its reflection, and the fold line. Null when the corner is not pulled.
export function fold(pulled, corner, width, height) {
  const point = hold(pulled, corner, width, height);
  const dx = corner.x - point.x;
  const dy = corner.y - point.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return null;
  const n = { x: dx / length, y: dy / length };
  const middle = { x: (corner.x + point.x) / 2, y: (corner.y + point.y) / 2 };
  const side = ([x, y]) => (x - middle.x) * n.x + (y - middle.y) * n.y;
  const rect = [[0, 0], [width, 0], [width, height], [0, height]];
  const offset = 2 * (middle.x * n.x + middle.y * n.y);
  const a = 1 - 2 * n.x * n.x;
  const b = -2 * n.x * n.y;
  const d = 1 - 2 * n.y * n.y;
  return {
    flat: clip(rect, (p) => -side(p)),
    folded: clip(rect, side),
    reflection: [a, b, b, d, offset * n.x, offset * n.y],
    line: { middle, angle: Math.atan2(n.y, n.x) },
    strength: Math.min(1, length / 60) * Math.min(1, Math.max(0, (point.x + width) / (width * 0.4))),
  };
}
