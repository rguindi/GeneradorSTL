/**
 * Iconos SVG inline. Todos heredan currentColor y comparten el mismo
 * trazo, para mantener una estética coherente sin dependencias externas.
 */

const ICONS = {
  stamp: `
    <path d="M5 20h14"/>
    <path d="M7 16h10v4H7z"/>
    <path d="M10 16v-3h4v3"/>
    <path d="M9 13V9a3 3 0 0 1 6 0v4"/>
  `,
  handle: `
    <rect x="5" y="3.5" width="14" height="6" rx="3"/>
    <path d="M9.5 9.5v4.5M14.5 9.5v4.5"/>
    <path d="M7 14h10v6.5H7z"/>
  `,
  keychain: `
    <circle cx="7" cy="12" r="3"/>
    <path d="M10 12h2"/>
    <rect x="12" y="8.5" width="9" height="7" rx="2"/>
    <path d="M15 12h3"/>
  `,
  bookmark: `
    <path d="M7 4h10v17l-5-3.5L7 21V4Z"/>
  `,
  download: `
    <path d="M12 3v12"/>
    <path d="m7 10 5 5 5-5"/>
    <path d="M4 21h16"/>
  `,
  reset: `
    <circle cx="12" cy="12" r="7"/>
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>
  `,
  eye: `
    <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/>
    <circle cx="12" cy="12" r="2.6"/>
  `,
  rotate: `
    <path d="M20 11a8 8 0 1 0-2.4 6.8"/>
    <path d="M20 4v7h-7"/>
  `,
  wireframe: `
    <path d="M12 3 21 8v8l-9 5-9-5V8l9-5Z"/>
    <path d="M3 8l9 5 9-5M12 13v8"/>
  `,
  grid: `
    <rect x="4" y="4" width="16" height="16" rx="2"/>
    <path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>
  `,
  lock: `
    <rect x="5" y="10" width="14" height="10" rx="2"/>
    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
  `,
  info: `
    <circle cx="12" cy="12" r="9"/>
    <path d="M12 11v5"/>
    <circle cx="12" cy="7.8" r="0.7" fill="currentColor" stroke="none"/>
  `,
  spark: `
    <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>
  `,
  check: `
    <path d="m5 12 4 4L19 6"/>
  `,
  warning: `
    <path d="M12 4 2.5 20h19L12 4Z"/>
    <path d="M12 10v4"/>
    <circle cx="12" cy="17" r="0.7" fill="currentColor" stroke="none"/>
  `,
  close: `
    <path d="m6 6 12 12M18 6 6 18"/>
  `,
  arrowRight: `
    <path d="M5 12h14"/>
    <path d="m13 6 6 6-6 6"/>
  `,
  cube: `
    <path d="M12 3 21 8v8l-9 5-9-5V8l9-5Z"/>
    <path d="M3 8l9 5 9-5M12 13v8"/>
  `,
  layers: `
    <path d="m12 3 9 5-9 5-9-5 9-5Z"/>
    <path d="m3 12 9 5 9-5"/>
    <path d="m3 16 9 5 9-5"/>
  `,
  ruler: `
    <path d="M4 17 17 4l3 3L7 20l-3-3Z"/>
    <path d="m7 14 2 2M10 11l2 2M13 8l2 2"/>
  `,
  weight: `
    <path d="M6 8h12l2 12H4L6 8Z"/>
    <path d="M9 8V6a3 3 0 0 1 6 0v2"/>
  `,
  triangle: `
    <path d="M12 4 21 20H3L12 4Z"/>
  `,
  refresh: `
    <path d="M20 11a8 8 0 1 0-2.4 6.8"/>
    <path d="M20 4v7h-7"/>
  `,
};

export function icon(name, size = 20, extraClass = '') {
  const content = ICONS[name] ?? ICONS.cube;
  const className = extraClass ? ` class="${extraClass}"` : '';

  return `<svg${className} viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${content}</svg>`;
}
