import { leadings, margins } from "../../Data/Settings/Settings.js";

const themeColors = { white: "#fdfcfa", paper: "#f7f3ec", dark: "#1c1a17" };

// Puts reader settings on the document as CSS variables and the color theme.
export function applyTheme(values, root) {
  root.style.setProperty("--text-size", `${values.size}px`);
  root.style.setProperty("--leading", String(leadings[values.leading]));
  root.style.setProperty("--margin", `${margins[values.margin]}px`);
  root.style.setProperty("--align", values.align);
  root.style.setProperty("--word-break", values.align === "justify" ? "normal" : "keep-all");
  root.style.setProperty("--reading-font", values.font === "serif" ? "var(--serif)" : "var(--sans)");
  root.style.setProperty("--dim", String((100 - values.brightness) / 100));
  if (values.theme === "auto") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", values.theme);
  for (const meta of root.ownerDocument.querySelectorAll('meta[name="theme-color"]')) {
    const dark = meta.media.includes("dark");
    meta.content = values.theme === "auto" ? (dark ? themeColors.dark : themeColors.paper) : themeColors[values.theme];
  }
}
