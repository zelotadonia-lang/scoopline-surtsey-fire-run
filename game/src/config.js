// SCOOPLINE — Surtsey Fire Run, 1978.
// One late-afternoon sortie from Vestmannaeyjar: a twin-pontoon water bomber
// scoops the sea and drops on three fire fronts closing on Heimaey harbour,
// then lands back on runway 09 in a crosswind. All art is drawn in code.

export const TITLE = 'SCOOPLINE';
export const SUBTITLE = 'Surtsey Fire Run · Heimaey, Iceland · 1978';
export const AIRCRAFT = 'TF-EMB “Ember”';

export const PALETTE = {
  skyTop: '#2e6da8',
  skyMid: '#7db6d9',
  skyHorizon: '#f6c98a',
  sun: '#fff3c4',
  seaDeep: '#14586e',
  sea: '#1b7a8c',
  seaLight: '#2fa3ad',
  foam: '#eaf6ef',
  sand: '#c9b083',
  moss: '#6d8f3f',
  mossDark: '#4c6e33',
  grass: '#8fae4a',
  lava: '#2b2624',
  lavaWarm: '#4a3428',
  rock: '#6e6259',
  snow: '#f4f1e8',
  townRoof: '#b8452e',
  townWall: '#e8ddc8',
  runway: '#33373c',
  runwayLine: '#f2ead2',
  planeOrange: '#e86a17',
  planeCream: '#f7ead2',
  planeDark: '#26313a',
  panel: '#1d242b',
  panelEdge: '#39434d',
  amber: '#ffb63d',
  cyan: '#57e6d9',
  red: '#ff5a3c',
  ink: '#17202a',
  paper: '#fff8ea',
};

export const FLIGHT = {
  stallSpeed: 29,        // m/s, below this the nose drops
  cruiseSpeed: 56,
  maxSpeed: 88,
  scoopMaxSpeed: 49,     // pontoons will not skim faster than this
  scoopMaxAltitude: 62,  // metres above the sea
  dropMaxAltitude: 420,
  fuelBurnIdle: 0.12,    // percent per second; a full sortie burns most of it
  fuelBurnFull: 0.34,
  windX: 6.5,            // crosswind out of the north-west, m/s
  windY: -4.5,
};

export const SCORE = {
  ring: 500,
  fireBase: 900,
  fireAccuracy: 700,
  landing: 1200,
  fuelPerPercent: 12,
};
