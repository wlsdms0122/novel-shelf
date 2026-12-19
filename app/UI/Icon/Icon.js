const paths = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  forward: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M7 7l10 10M17 7L7 17"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  saved: '<path d="M12 4v10m-4.5-4.5L12 14l4.5-4.5"/><path d="M5 15v3a2 2 0 002 2h10a2 2 0 002-2v-3"/>',
  sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 019.5 5a7.5 7.5 0 109.5 9.5z"/>',
  "leading-tight": '<path d="M5 8h14M5 11h14M5 14h14M5 17h14"/>',
  "leading-normal": '<path d="M5 7h14M5 11h14M5 15h14M5 19h14"/>',
  "leading-loose": '<path d="M5 5h14M5 10h14M5 15h14M5 20h14"/>',
  "margin-narrow": '<path d="M4 7h16M4 11h16M4 15h16M4 19h16"/>',
  "margin-normal": '<path d="M7 7h10M7 11h10M7 15h10M7 19h10"/>',
  "margin-wide": '<path d="M9 7h6M9 11h6M9 15h6M9 19h6"/>',
  "align-justify": '<path d="M5 7h14M5 11h14M5 15h14M5 19h9"/>',
  "align-start": '<path d="M5 7h14M5 11h10M5 15h13M5 19h8"/>',
};

export function icon(name) {
  const template = document.createElement("template");
  template.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  return template.content.firstChild;
}
