// Deterministic screenshot staging: ?shot=cover|scoop|drop|landing puts
// the sortie in a fixed, real game state so screenshots are honest renders
// of the game's own code, taken the same way every time.

function seedParticles(s, kind, count, behind, altitude, spread) {
  const r = (s.heading * Math.PI) / 180;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const wobble = Math.sin(i * 12.9898) * 0.5;
    s.particles.push({
      kind,
      x: s.x - Math.sin(r) * behind * t + Math.cos(r) * wobble * spread,
      y: s.y - Math.cos(r) * behind * t - Math.sin(r) * wobble * spread,
      altitude: altitude - t * altitude * 0.55,
      vx: 0, vy: 0, vz: 0,
      life: t * 0.7, maxLife: 1.4,
    });
  }
}

const STAGED = {
  // Cover: survey ring dead ahead, first fire beyond it, Eldfell smoking
  // on the left, harbour and runway away to the right.
  cover(s) {
    Object.assign(s, {
      stage: 'rings', ringIndex: 1, score: 500,
      x: -585, y: -1470, altitude: 346, heading: 22,
      speed: 58, throttle: 0.66, pitch: 0.03, bank: -7,
      fuel: 88, water: 0, time: 42.7,
    });
  },
  // Skimming the sea south of the island, tank half full, spray flying.
  scoop(s) {
    Object.assign(s, {
      stage: 'scoop', ringIndex: 2, score: 1000,
      x: -1520, y: -2620, altitude: 39, heading: 36,
      speed: 43, throttle: 0.48, pitch: 0.01, bank: 5,
      fuel: 76, water: 47, time: 96.3, scooping: true, spray: 1,
    });
    seedParticles(s, 'spray', 60, 230, 18, 95);
  },
  // Mid-drop over the harbour fire, town below, tank emptying.
  drop(s) {
    Object.assign(s, {
      stage: 'drop', ringIndex: 2, score: 2650,
      x: 430, y: -1450, altitude: 272, heading: 25,
      speed: 52, throttle: 0.58, pitch: -0.02, bank: 9,
      fuel: 58, water: 36, time: 151.8,
    });
    s.fires[0].burning = false;
    s.dropFxUntil = 9999;
    seedParticles(s, 'water', 80, 190, 250, 85);
  },
  // Final approach to runway 09, fires out, crosswind pushing her sideways.
  landing(s) {
    Object.assign(s, {
      stage: 'land', ringIndex: 2, score: 5450,
      x: -140, y: -1505, altitude: 98, heading: 91,
      speed: 39, throttle: 0.34, pitch: -0.07, bank: -6,
      fuel: 34, water: 0, time: 228.4,
      message: 'ALL FIRES OUT · BRING HER HOME', messageUntil: 9999,
    });
    for (const fire of s.fires) fire.burning = false;
  },
};

export const SHOT_NAMES = Object.keys(STAGED);

export function applyShot(s, name) {
  const stage = STAGED[name];
  if (!stage) return false;
  s.phase = 'flying';
  s.particles = [];
  stage(s);
  return true;
}
