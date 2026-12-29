// House Call: A Curling Duel — every tuning number and colour lives here.
// The game draws on a fixed 1280x720 logical canvas that is letterboxed to the window.

export const VIEW = { width: 1280, height: 720 };

export const SIM = {
  step: 1 / 120,
  maxSlideSeconds: 14,
  settleSpeed: 5.5,
  settleHold: 0.28,
  trailFadeSeconds: 16,
};

// The sheet runs vertically: the house is at the top, the hack at the bottom.
// Length is stylised so the rings read clearly from above on a 16:9 canvas.
export const RINK = {
  left: 424,
  right: 856,
  top: 84,
  bottom: 710,
  centerX: 640,
  houseY: 196,
  hogY: 552,
  releaseY: 664,
  backY: 104,
  stoneRadius: 14,
  rings: { twelve: 92, eight: 62, four: 32, button: 9 },
  hackHalfWidth: 13,
  hackY: 692,
};

export const MATCH = {
  totalEnds: 6,
  stonesPerTeam: 4,
  // Deterministic opening coin toss: Fjord takes hammer in end 1, so Crimson (you) throw first.
  firstHammer: 'fjord',
};

export const TEAMS = {
  crimson: {
    key: 'crimson',
    name: 'CRIMSON',
    short: 'C',
    color: '#d63a3f',
    dark: '#7d1d25',
    light: '#ff9a96',
    pale: '#f6c9c6',
    glow: 'rgba(232, 78, 82, 0.55)',
    ink: '#fff3f1',
  },
  fjord: {
    key: 'fjord',
    name: 'FJORD',
    short: 'F',
    color: '#1c8bcd',
    dark: '#0b4a76',
    light: '#8fd8ff',
    pale: '#c4e9fb',
    glow: 'rgba(64, 168, 232, 0.55)',
    ink: '#eefaff',
  },
};

export const PHYSICS = {
  baseFriction: 45, // px/s^2, slides to rest
  drag: 0.0012, // px^-1, extra drag with speed
  sweepFrictionScale: 0.82,
  sweepCurlScale: 0.5,
  curlAccel: 15, // lateral px/s^2 at reference speed
  curlRefSpeed: 300,
  restitution: 0.9,
  stoneFriction: 0.03,
  minSpeed: 110, // px/s at 0% weight
  speedPerWeight: 3.15, // px/s per weight percent
  previewSeconds: 8,
};

export const SHOT = {
  weightMin: 8,
  weightMax: 100,
  startWeight: 55,
  drawWeight: 55,
  aimRange: 150,
  aimSpeed: 120, // px/s keyboard aim nudge
  weightKeySpeed: 34, // percent/s for arrow keys
  dragPixelsForFull: 260,
  curlSpin: { inTurn: 1, outTurn: -1 },
  zones: [
    { name: 'GUARD', from: 8, to: 44, color: '#63c7d8' },
    { name: 'DRAW', from: 46, to: 67, color: '#7ddc8a' },
    { name: 'TAKE-OUT', from: 68, to: 100, color: '#f0a23c' },
  ],
};

export const AI = {
  difficulty: 'normal',
  presets: {
    easy: { error: 0.075, weightError: 6.5, takeoutChance: 0.45, thinkSeconds: 1.05, sweepChance: 0.35 },
    normal: { error: 0.042, weightError: 3.4, takeoutChance: 0.58, thinkSeconds: 0.85, sweepChance: 0.55 },
    hard: { error: 0.02, weightError: 1.5, takeoutChance: 0.68, thinkSeconds: 0.65, sweepChance: 0.75 },
  },
};

export const COLORS = {
  arenaTop: '#0a1420',
  arenaBottom: '#050b13',
  iceTop: '#cfe6f4',
  iceMid: '#dceefa',
  iceBottom: '#e9f5fd',
  woodLight: '#8a5b36',
  woodMid: '#6d4426',
  woodDark: '#3f2716',
  gold: '#e8bd62',
  panel: 'rgba(9, 21, 34, 0.88)',
  panelLine: 'rgba(158, 203, 232, 0.22)',
  ink: '#eef6fc',
  inkDim: '#9ab4c8',
  ringBlue: '#2a7fbd',
  ringWhite: '#f7fbfe',
  ringRed: '#cf3a3d',
  lineRed: '#c43a3c',
  lineBlue: '#2b6ea6',
};

export const FONTS = {
  sans: "'Liberation Sans', 'DejaVu Sans', Arial, sans-serif",
  serif: "'Liberation Serif', 'DejaVu Serif', Georgia, serif",
  mono: "'Liberation Mono', 'DejaVu Sans Mono', monospace",
};
