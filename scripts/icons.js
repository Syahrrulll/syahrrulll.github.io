/* ============================================================
   UNIFIED CRISP SVG ICON SYSTEM (24x24, 1.8px Geometric Stroke)
   Replaces all OS emojis across Portfolio & Admin Studio CMS
   ============================================================ */

const PATHS = {
  bolt: `<path d="M13 2 4.5 13.5H11L10 22l9.5-11.5H13L13 2Z"/>`,
  wrench: `<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L3.5 17.5a1.9 1.9 0 0 0 2.7 2.7l5.3-5.3a4.5 4.5 0 0 0 5.9-5.9l-2.6 2.6-2.7-2.7 2.6-2.6Z"/>`,
  gamepad: `<rect x="2.5" y="6.5" width="19" height="11" rx="4"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="15.5" cy="10.8" r="0.9" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13.1" r="0.9" fill="currentColor" stroke="none"/>`,
  terminal: `<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15.5-4.8-4.8a1.5 1.5 0 0 0-2.1 0L7 17.8"/>`,
  palette: `<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5h-1a1.5 1.5 0 0 1 0-3h3.2A5.3 5.3 0 0 0 21 7.7 4.7 4.7 0 0 0 16.3 3H12Z"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="7.8" r="1" fill="currentColor" stroke="none"/>`,
  key: `<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 8.15-8.15"/><path d="m16 7 2.5 2.5"/><path d="m19 4 2 2"/>`,
  fileText: `<path d="M14.5 3H6.5A2 2 0 0 0 4.5 5v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14.5 3Z"/><polyline points="14 3 14 8 19.5 8"/><line x1="8.5" y1="13" x2="15.5" y2="13"/><line x1="8.5" y1="17" x2="13" y2="17"/>`,
  qrCode: `<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><path d="M14 14h3v3h-3z"/><path d="M20 14v3h-1"/><path d="M14 20h3"/><path d="M20 20h1"/>`,
  braces: `<path d="M8 4H6.5A2 2 0 0 0 4.5 6v3.5a2 2 0 0 1-1.5 2 2 2 0 0 1 1.5 2V17a2 2 0 0 0 2 2H8"/><path d="M16 4h1.5a2 2 0 0 1 2 2v3.5a2 2 0 0 0 1.5 2 2 2 0 0 0-1.5 2V17a2 2 0 0 1-2 2H16"/>`,
  timer: `<line x1="10" y1="2.5" x2="14" y2="2.5"/><line x1="12" y1="13" x2="15.5" y2="9.5"/><circle cx="12" cy="13.5" r="7.5"/>`,
  shuffle: `<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>`,
  lock: `<rect x="4.5" y="11" width="15" height="10" rx="2.2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>`,
  unlock: `<rect x="4.5" y="11" width="15" height="10" rx="2.2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/>`,
  play: `<polygon points="6.5 4.5 19.5 12 6.5 19.5 6.5 4.5" fill="currentColor" stroke="none"/>`,
  pause: `<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>`,
  rotateCcw: `<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6.1L3.5 8.5"/><polyline points="3.5 3.5 3.5 8.5 8.5 8.5"/>`,
  snake: `<path d="M4 17.5h6a2.5 2.5 0 0 0 0-5H8a2.5 2.5 0 0 1 0-5h10.5"/><circle cx="18.5" cy="7.5" r="1.5" fill="currentColor" stroke="none"/>`,
  blocks: `<rect x="3.5" y="13.5" width="5.5" height="5.5" rx="1"/><rect x="9.25" y="13.5" width="5.5" height="5.5" rx="1"/><rect x="15" y="13.5" width="5.5" height="5.5" rx="1"/><rect x="9.25" y="7.75" width="5.5" height="5.5" rx="1"/>`,
  rocket: `<path d="M5 19c1.5-1.5 2-4 2-4l7.5-7.5a5.5 5.5 0 0 1 5-1.5 5.5 5.5 0 0 1-1.5 5L10.5 18.5s-2.5.5-4 2L5 19Z"/><path d="M9 12 6 11l-2.5 2.5 3 1.5"/><path d="M12 15l1 3-2.5 2.5-1.5-3"/><circle cx="14.5" cy="9.5" r="1" fill="currentColor" stroke="none"/>`,
  sparkles: `<path d="M12 3l1.7 4.7L18.5 9.5l-4.8 1.8L12 16l-1.7-4.7-4.8-1.8 4.8-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>`,
  bot: `<rect x="4" y="7" width="16" height="12" rx="3.5"/><line x1="12" y1="3" x2="12" y2="7"/><circle cx="9.2" cy="12.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.8" r="1.1" fill="currentColor" stroke="none"/><path d="M9.5 16h5"/>`,
  award: `<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.8 7 21l5-2.6L17 21l-1.5-7.2"/>`,
  bookOpen: `<path d="M2.5 5.5h6.5a3 3 0 0 1 3 3v11.5a2.5 2.5 0 0 0-2.5-2.5h-7V5.5Z"/><path d="M21.5 5.5H15a3 3 0 0 0-3 3v11.5a2.5 2.5 0 0 1 2.5-2.5h7V5.5Z"/>`,
  penLine: `<path d="M12 20h9"/><path d="M16.5 3.8a2.1 2.1 0 1 1 3 3L7.5 18.8 3.5 20l1.2-4L16.5 3.8Z"/>`,
  paperclip: `<path d="m21 11.2-8.8 8.8a5 5 0 0 1-7.1-7.1l9.2-9.2a3.3 3.3 0 0 1 4.7 4.7l-9.2 9.2a1.7 1.7 0 0 1-2.4-2.4l8.5-8.5"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2.2"/><path d="m3.8 6.5 8.2 6 8.2-6"/>`,
  eye: `<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>`,
  upload: `<path d="M12 15.5V4.5"/><polyline points="7.5 9 12 4.5 16.5 9"/><path d="M4.5 16.5v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2"/>`,
  download: `<path d="M12 4.5v11"/><polyline points="7.5 11.5 12 16 16.5 11.5"/><path d="M4.5 16.5v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2"/>`,
  lightbulb: `<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.3 2.4h5c0-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3Z"/>`,
  alertTriangle: `<path d="M10.3 3.8 2.4 17.5A1.8 1.8 0 0 0 4 20.2h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.8a1.9 1.9 0 0 0-3.4 0Z"/><line x1="12" y1="9.5" x2="12" y2="13.8"/><circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none"/>`,
  menu: `<line x1="4" y1="6.5" x2="20" y2="6.5"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17.5" x2="20" y2="17.5"/>`,
  maximize: `<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  check: `<polyline points="4.5 12.5 9.5 17.5 19.5 6.5"/>`,
  x: `<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>`,
  externalLink: `<path d="M15 3.5h5.5V9"/><line x1="10" y1="14" x2="20.5" y2="3.5"/><path d="M18.5 13.5v5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h5"/>`,
  github: `<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>`,
  linkedin: `<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>`,
  instagram: `<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>`,
  youtube: `<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><polygon points="10 9.2 15.5 12 10 14.8 10 9.2" fill="currentColor" stroke="none"/>`,
  tiktok: `<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>`,
  discord: `<path d="M8.5 15.5c2.2 1.2 4.8 1.2 7 0"/><path d="M5.5 7.5A12 12 0 0 1 9 6l.8 1.5a11 11 0 0 1 4.4 0L15 6a12 12 0 0 1 3.5 1.5c1.5 2.5 2 5.3 1.7 8.3a11 11 0 0 1-3.6 1.8l-.9-1.5"/><path d="M5.5 7.5C4 10 3.5 12.8 3.8 15.8a11 11 0 0 0 3.6 1.8l.9-1.5"/><circle cx="9.2" cy="12.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.2" r="1.1" fill="currentColor" stroke="none"/>`,
  steam: `<circle cx="12" cy="12" r="9"/><circle cx="14.5" cy="9.5" r="2.2"/><path d="M4.5 14.5 9.8 16a2 2 0 1 0 1.4-2.8l2-2.6"/>`,
  spotify: `<circle cx="12" cy="12" r="9"/><path d="M7.5 9.8c3-.8 6.4-.5 9.2 1"/><path d="M8.3 13c2.4-.6 5-.4 7.3.8"/><path d="M9.2 16c1.8-.4 3.8-.2 5.5.6"/>`,
  saweria: `<path d="M13 2 4.5 13.5H11L10 22l9.5-11.5H13L13 2Z"/>`,
};

export function icon(name, size = 15, extraClass = "") {
  const inner = PATHS[name] || PATHS.sparkles;
  const cls = extraClass ? `ui-icon ${extraClass}` : "ui-icon";
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
