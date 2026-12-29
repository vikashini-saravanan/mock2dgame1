export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
export const MAX_DELTA = 0.05; // Clamp dt to 50ms for stability

export const ROOM = {
  wallThickness: 40,
  topWallHeight: 72,
  tileSize: 48,
};

export const COLORS = {
  sky: '#0c0e18',
  wallOuter: '#171a2b',
  wallInner: '#242942',
  wallTrim: '#394063',
  wallPillar: '#2f3554',
  groundBase: '#1d2236',
  groundTileAlt: '#222840',
  groundGrid: 'rgba(255, 255, 255, 0.035)',
  laneHighlight: 'rgba(229, 169, 60, 0.05)',
  shadow: 'rgba(5, 6, 12, 0.55)',
  lanternGlow: 'rgba(245, 185, 76, 0.24)',
  lanternCore: '#ffd27a',
  shadowZone: 'rgba(7, 9, 18, 0.34)',
  playerCloak: '#3e5c76',
  playerCloakDark: '#26384a',
  playerHood: '#748cab',
  stallWood: '#4a3228',
  stallWoodDark: '#33221b',
  stallRoofA: '#8b2f3d',
  stallRoofB: '#2f6b5e',
  stallRoofC: '#6c4f8f',
  crate: '#7a573d',
  crateBorder: '#432e20',
  crateHighlight: '#a37754',
  deliveryFill: 'rgba(67, 198, 164, 0.14)',
  deliveryBorder: '#43c6a4',
  uiText: '#e6e8f2',
  uiMuted: '#9aa2c4',
  uiAccent: '#e5a93c',
};

export const WORLD_BOUNDS = {
  left: ROOM.wallThickness + 8,
  right: GAME_WIDTH - ROOM.wallThickness - 8,
  top: ROOM.topWallHeight + 16,
  bottom: GAME_HEIGHT - ROOM.wallThickness - 8,
};

export const PLAYER_DEFAULTS = {
  x: GAME_WIDTH / 2,
  y: 356,
  width: 28,
  height: 36,
  speed: 220,
};

// Market pickup / vendor locations along the upper wall
export const MARKET_STALLS = [
  { id: 'stall-west', x: 96, y: 76, width: 168, height: 78, roofColor: COLORS.stallRoofA, label: 'CURIOS' },
  { id: 'stall-center', x: 396, y: 76, width: 168, height: 78, roofColor: COLORS.stallRoofB, label: 'RELICS' },
  { id: 'stall-east', x: 696, y: 76, width: 168, height: 78, roofColor: COLORS.stallRoofC, label: 'MASKS' },
];

// Customers positioned around the room; requirements change between BRIGHT and DARK lighting
export const CUSTOMERS = [
  {
    id: 'cust-1',
    x: 180,
    y: 192,
    cloakColor: '#7a4b63',
    hatColor: '#d9a4c1',
    label: 'A',
    brightReq: { type: 'crate', label: 'BOX' },
    darkReq: { type: 'relic', label: 'ITM' },
    zoneId: 'drop-west',
    zoneLabel: 'DROP A',
  },
  {
    id: 'cust-2',
    x: 480,
    y: 186,
    cloakColor: '#4b6e7a',
    hatColor: '#9fd4e6',
    label: 'B',
    brightReq: { type: 'package', label: 'PKG' },
    darkReq: { type: 'crate', label: 'BOX' },
    zoneId: 'drop-center',
    zoneLabel: 'DROP C',
  },
  {
    id: 'cust-3',
    x: 780,
    y: 192,
    cloakColor: '#6d623b',
    hatColor: '#e5cf86',
    label: 'C',
    brightReq: { type: 'relic', label: 'ITM' },
    darkReq: { type: 'package', label: 'PKG' },
    zoneId: 'drop-east',
    zoneLabel: 'DROP B',
  },
];

export const LIGHTING_MODES = [
  { id: 'full', label: 'FULL LIGHT', ambientAlpha: 0.08, disabledLanterns: [] },
  { id: 'west-dark', label: 'WEST SHADOW', ambientAlpha: 0.32, disabledLanterns: [0, 3] },
  { id: 'east-dark', label: 'EAST SHADOW', ambientAlpha: 0.32, disabledLanterns: [2, 4] },
  { id: 'night', label: 'DEEP NIGHT', ambientAlpha: 0.56, disabledLanterns: [0, 1, 2, 3, 4, 5] },
];

// Clearly marked drop-off / delivery zones on the room floor
export const DELIVERY_ZONES = [
  { id: 'drop-west', x: 76, y: 372, width: 112, height: 84, label: 'DROP A', color: '#43c6a4', accepts: 'BOX' },
  { id: 'drop-center', x: 424, y: 384, width: 112, height: 84, label: 'DROP C', color: '#9fd4e6', accepts: 'PKG' },
  { id: 'drop-east', x: 772, y: 372, width: 112, height: 84, label: 'DROP B', color: '#e5a93c', accepts: 'ITM' },
];

// Movable goods: crates (heavy), packages (medium), delivery relics (light)
export const MOVABLE_OBJECTS = [
  {
    id: 'crate-1',
    type: 'crate',
    label: 'BOX',
    x: 286,
    y: 276,
    size: 40,
    mass: 1.5,
    friction: 700,
    tint: '#7a573d',
    accent: '#d9b589',
  },
  {
    id: 'package-1',
    type: 'package',
    label: 'PKG',
    x: 462,
    y: 278,
    size: 36,
    mass: 1.0,
    friction: 560,
    tint: '#6b4e63',
    accent: '#e0a9d1',
  },
  {
    id: 'relic-1',
    type: 'relic',
    label: 'ITM',
    x: 632,
    y: 282,
    size: 30,
    mass: 0.7,
    friction: 420,
    tint: '#2f6b5e',
    accent: '#7fe3cb',
  },
];

// Decorative corner/side crates that frame the room without blocking movement lanes
export const MARKET_CRATES = [
  { x: 54, y: 246, size: 30 },
  { x: 876, y: 246, size: 30 },
];

// Warm light sources
export const LANTERNS = [
  { x: 180, y: 158, radius: 92 },
  { x: 480, y: 158, radius: 96 },
  { x: 780, y: 158, radius: 92 },
  { x: 132, y: 414, radius: 88 },
  { x: 828, y: 414, radius: 88 },
  { x: 480, y: 320, radius: 110 },
];

// Darker shadow zones (atmospheric depth & future mimic hiding areas)
export const SHADOW_ZONES = [
  { x: 48, y: 210, width: 88, height: 130 },
  { x: 824, y: 210, width: 88, height: 130 },
  { x: 344, y: 432, width: 272, height: 56 },
];

// Moving solid blockers (patrolling market carts / gates)
export const MOVING_BLOCKERS = [
  {
    id: 'blocker-1',
    x: 410,
    y: 232,
    w: 76,
    h: 22,
    minX: 250,
    maxX: 634,
    vx: 64,
    label: 'CART',
  },
];
