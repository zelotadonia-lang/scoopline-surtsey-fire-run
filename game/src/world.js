// The island: Heimaey as one flat-shaded landmass — Eldfell cone to the
// north-west, harbour town and runway 09 on the south shore, sea all round.
// Coordinates are metres, x east, y north, altitude above the sea.

export const VOLCANO = { x: -720, y: 920, height: 438, radius: 1150 };
export const TOWN = { x: 980, y: -820 };
export const RUNWAY = {
  x1: 620, x2: 1980, y: -1480, width: 104, heading: 90, elevation: 22,
  name: 'RWY 09 · VESTMANNAEYJAR',
};

export const SURVEY_RINGS = [
  { x: -1250, y: -1650, altitude: 300, radius: 95, name: 'RING 1 · STÓRHÖFÐI' },
  { x: -380, y: -960, altitude: 345, radius: 95, name: 'RING 2 · HARBOUR ROAD' },
];

export const FIRE_FRONTS = [
  { x: -240, y: -430, name: 'FIRE 1 · MOSS FIELD', radius: 250 },
  { x: 560, y: 260, name: 'FIRE 2 · LAVA EDGE', radius: 250 },
  { x: 1010, y: -560, name: 'FIRE 3 · HARBOUR TOWN', radius: 250 },
];

function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function tileHash(x, y) {
  return hash2(Math.round(x / 200), Math.round(y / 200));
}

function smoothstep(a, b, t) {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
}

// Ground height in metres. Sea is 0; the island rises to moss and lava,
// Eldfell is a cone with a crater dip, and the runway strip is flattened.
export function terrainHeight(x, y) {
  const ellipse = (x / 2900) ** 2 + (y / 2150) ** 2;
  let h = 165 * Math.exp(-ellipse * 2.1) - 14;
  const landward = Math.exp(-ellipse * 1.5); // hills fade out at the shore
  h += landward * 26 * Math.sin(x / 640 + 1.7) * Math.cos(y / 520 - 0.6);
  h += landward * 13 * Math.sin(x / 210) * Math.sin(y / 260 + 2.1);

  const dv = Math.hypot(x - VOLCANO.x, y - VOLCANO.y);
  if (dv < VOLCANO.radius) {
    let cone = VOLCANO.height * (1 - dv / VOLCANO.radius) ** 1.25;
    if (dv < 210) cone -= 64 * (1 - dv / 210); // crater bowl
    h = Math.max(h, cone);
  }

  // Flatten the airfield bench and the town shelf so both read as built ground.
  const runwayBlend = smoothstep(560, 180, Math.abs(y - RUNWAY.y)) *
    smoothstep(1500, 900, Math.abs(x - 1300));
  h = h * (1 - runwayBlend) + RUNWAY.elevation * runwayBlend;
  const townBlend = smoothstep(620, 240, Math.hypot(x - TOWN.x, y - TOWN.y));
  h = h * (1 - townBlend * 0.85) + 34 * townBlend * 0.85;

  return h;
}

export function isSea(x, y) {
  return terrainHeight(x, y) < 3;
}

export function overRunway(x, y) {
  return x >= RUNWAY.x1 && x <= RUNWAY.x2 &&
    Math.abs(y - RUNWAY.y) <= RUNWAY.width / 2;
}

// Colour of one terrain tile, by height and a stable per-tile variation.
// The south lava field and the Eldfell cone stay near-black against the moss.
export function terrainColour(x, y, h, palette) {
  const v = tileHash(x, y);
  if (h < 3) return v > 0.82 ? palette.seaLight : (v > 0.4 ? palette.sea : palette.seaDeep);
  if (h < 12) return palette.sand;
  const dv = Math.hypot(x - VOLCANO.x, y - VOLCANO.y);
  const lavaField = (x > -350 && x < 1250 && y > -350 && y < 950) || dv < 980;
  if (h > 330) return v > 0.45 ? palette.snow : palette.rock;
  if (lavaField && h > 42) return v > 0.6 ? palette.lavaWarm : palette.lava;
  if (h > 150) return v > 0.5 ? palette.rock : palette.mossDark;
  if (v > 0.86) return palette.grass;
  return v > 0.22 ? palette.moss : palette.mossDark;
}

// Deterministic scatter: houses by the harbour, a lighthouse on the point,
// moored boats. Positions are fixed so every render agrees.
export function harbourBuildings() {
  const out = [];
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 7) * Math.PI * 2;
    const r = 90 + hash2(i, 13) * 430;
    const x = TOWN.x + Math.cos(a) * r * 1.25;
    const y = TOWN.y + Math.sin(a) * r * 0.72;
    if (overRunway(x, y)) continue;
    out.push({ x, y, w: 24 + hash2(i, 21) * 22, d: 20 + hash2(i, 31) * 16,
      h: 15 + hash2(i, 41) * 19, tone: hash2(i, 51) });
  }
  return out;
}

export const LIGHTHOUSE = { x: -1980, y: -1180 };
export const BOATS = [
  { x: 1420, y: -1080, heading: 40 }, { x: 1580, y: -980, heading: 75 },
  { x: 1260, y: -1160, heading: 15 }, { x: -1650, y: -2050, heading: 110 },
  { x: 2350, y: -1650, heading: 95 },
];
