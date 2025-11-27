export const COLUMNS = 4;
export const BLOCK_ASPECT_RATIO = 0.6; // Height relative to width
export const INITIAL_SPEED = 2; // Pixels per frame
export const SPEED_INCREMENT = 0.1; // Speed increase per 10 score
export const PROJECTILE_SPEED = 15;
export const SPAWN_BUFFER = 0; // Space between rows

// Colors
export const COLORS = {
  background: '#0f172a', // Slate 900
  gridLines: '#1e293b', // Slate 800
  block: {
    base: '#3b82f6', // Blue 500
    highlight: '#60a5fa',
    shadow: '#2563eb',
  },
  gold: {
    base: '#f59e0b', // Amber 500
    highlight: '#fbbf24',
    shadow: '#d97706',
    crack: '#78350f', // Dark brown/red for crack
  },
  projectile: '#3b82f6', // Matching block color for normal projectiles
  gap: 'transparent',
  particle: ['#60a5fa', '#f59e0b', '#34d399', '#f472b6'],
};