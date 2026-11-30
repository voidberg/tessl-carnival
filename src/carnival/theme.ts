/**
 * The carnival's colours, fonts and sizes. Games draw with these rather than
 * their own values, so every booth on the midway looks like it belongs.
 */
export const theme = {
  colors: {
    // A clear winter night over a snowy village.
    background: '#0e1a33',
    surface: '#21385c',
    text: '#f4f8ff',
    muted: '#a9bdd8',
    // Lantern gold, warm light against the cold.
    accent: '#ffc845',
    danger: '#ff6b5e',
    // Red and wool white, like the stitching on an ie.
    stripeA: '#c8102e',
    stripeB: '#f8f3e6',
    water: '#2a6a9a',
    wood: '#8b5a36',
    snow: '#fffaf0',
    ice: '#cfe8f7',
    pine: '#1e5a3f',
    soot: '#57504a',
  },
  font: {
    family:
      'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    small: 14,
    body: 18,
    title: 32,
  },
  radius: 12,
  canvas: {
    width: 800,
    height: 500,
  },
} as const;

/** Canvas font string, e.g. canvasFont('title') → 'bold 32px ui-rounded, …'. */
export function canvasFont(size: 'small' | 'body' | 'title', weight: 'normal' | 'bold' = 'normal') {
  return `${weight} ${theme.font[size]}px ${theme.font.family}`;
}

/** Exposes the theme to CSS as custom properties, e.g. --color-accent. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(theme.colors)) {
    root.style.setProperty(`--color-${name}`, value);
  }
  root.style.setProperty('--font-family', theme.font.family);
  root.style.setProperty('--radius', `${theme.radius}px`);
}
