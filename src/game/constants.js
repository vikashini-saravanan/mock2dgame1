export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
export const MAX_DELTA = 0.05; // Clamp dt to 50ms for stability

export const COLORS = {
  sky: '#0f1220',
  groundBase: '#1b1f33',
  groundTileAlt: '#1f243b',
  alleyLine: '#282f4c',
  shadow: 'rgba(5, 6, 12, 0.55)',
  lanternGlow: 'rgba(245, 185, 76, 0.22)',
  lanternCore: '#ffd27a',
  playerCloak: '#3e5c76',
  playerCloakDark: '#26384a',
  playerHood: '#748cab',
  stallWood: '#4a3228',
  stallWoodDark: '#33221b',
  stallRoofA: '#8b2f3d',
  stallRoofB: '#2f6b5e',
  stallRoofC: '#6c4f8f',
  crate: '#6e4e37',
  crateBorder: '#432e20',
  uiText: '#e6e8f2',
  uiMuted: '#9aa2c4',
  uiAccent: '#e5a93c',
};

export const WORLD_BOUNDS = {
  left: 36,
  right: GAME_WIDTH - 36,
  top: 120,
  bottom: GAME_HEIGHT - 36,
};

export const PLAYER_DEFAULTS = {
  x: GAME_WIDTH / 2,
  y: GAME_HEIGHT / 2 + 70,
  width: 28,
  height: 36,
  speed: 220,
};

export const MARKET_STALLS = [
  { id: 'stall-west', x: 110, y: 118, width: 170, height: 84, roofColor: COLORS.stallRoofA, label: 'CURIOS' },
  { id: 'stall-center', x: 395, y: 108, width: 170, height: 84, roofColor: COLORS.stallRoofB, label: 'RELICS' },
  { id: 'stall-east', x: 680, y: 118, width: 170, height: 84, roofColor: COLORS.stallRoofC, label: 'MASKS' },
];

export const MARKET_CRATES = [
  { x: 74, y: 310, size: 36 },
  { x: 114, y: 332, size: 30 },
  { x: 840, y: 300, size: 38 },
  { x: 804, y: 328, size: 28 },
];

export const LANTERNS = [
  { x: 195, y: 204 },
  { x: 480, y: 194 },
  { x: 765, y: 204 },
  { x: 290, y: 380 },
  { x: 670, y: 380 },
];
