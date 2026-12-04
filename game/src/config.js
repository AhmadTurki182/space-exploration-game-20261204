// Starlight Survey: every tuning number, colour and place name in one place.
// The sector is a fixed 3200x2000 star map; the renderer follows the ship with a
// camera, so no rule below depends on the window size. The playfield the camera
// shows is 1280x720 logical pixels.

export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 3200, height: 2000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 340,
  maxSpeed: 300,
  drag: 0.55,
  fuelDrain: 0.55,
  fuelMax: 100,
  hullMax: 100,
  /** How close to a site's surface the scanner reaches (edge to edge). */
  scanRange: 150,
  scanSeconds: 1.4,
};

export const SITES = [
  { id: 'vireo', name: 'Vireo Prime', kind: 'verdant world', x: 560, y: 420, radius: 74, ore: 120, credits: 250, colour: '#4caf6d', ring: '#7fd6a0', blurb: 'Chlorophyll seas under a green sun. First garden world in the sector.' },
  { id: 'keth', name: 'Keth Mire', kind: 'swamp moon', x: 2620, y: 380, radius: 58, ore: 90, credits: 200, colour: '#8a7b4f', ring: '#c9b878', blurb: 'Methane marshes hide old survey beacons. Something still pings below.' },
  { id: 'ember', name: 'Hollow Ember', kind: 'volcanic world', x: 2900, y: 1560, radius: 66, ore: 160, credits: 320, colour: '#d95f33', ring: '#ff9a5c', blurb: 'A cracked crust glowing from inside. Rich in ember-ore, hot to the touch.' },
  { id: 'sable', name: 'Sable Drift', kind: 'ice field', x: 420, y: 1640, radius: 62, ore: 110, credits: 230, colour: '#7fb8d9', ring: '#bfe3f5', blurb: 'Frozen dunes of pale blue ice. Water enough to fill a fleet.' },
  { id: 'aurora', name: 'Aurora Shelf', kind: 'crystal ring', x: 2150, y: 620, radius: 52, ore: 140, credits: 280, colour: '#b678e0', ring: '#d9aef5', blurb: 'A ring of singing crystals. The survey scope hums in harmony here.' },
  { id: 'tarn', name: "Tarn's Rest", kind: 'derelict beacon', x: 1750, y: 1780, radius: 46, ore: 80, credits: 400, colour: '#d9c27a', ring: '#f2e2a8', blurb: 'A silent beacon from the first wave. Its archive is intact — and valuable.' },
];

export const HOME = { x: 1600, y: 1000, name: 'Waystation Lumen' };

export const FUEL_CACHES = [
  { x: 1050, y: 640, amount: 35 },
  { x: 2350, y: 1250, amount: 35 },
  { x: 900, y: 1400, amount: 35 },
];

export const ASTEROIDS = 26;

export const PALETTE = {
  space: '#070a18',
  nebulaA: 'rgba(64, 48, 128, 0.30)',
  nebulaB: 'rgba(24, 96, 120, 0.24)',
  nebulaC: 'rgba(150, 60, 90, 0.18)',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eefc',
  muted: '#93a1c0',
  accent: '#ffd166',
  fuel: '#57d977',
  hull: '#ff8a5c',
  ore: '#e0a458',
  credits: '#ffd166',
  scan: '#6ee7ff',
  danger: '#ff5c6e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
