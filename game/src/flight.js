// Flight model and the sortie itself: rings, scoop, drop, land.
// Throttle and turn discipline matter — a full tank of water is heavy,
// skimming too fast tears at the pontoons, and fuel is always burning.

import { FLIGHT, SCORE } from './config.js';
import { SURVEY_RINGS, FIRE_FRONTS, RUNWAY, terrainHeight, isSea, overRunway } from './world.js';

export function createSortie() {
  return {
    phase: 'title',           // title | flying | won | crashed
    time: 0,
    x: -2650, y: -2700, altitude: 315,
    heading: 46,              // degrees, 0 north, 90 east
    pitch: 0, bank: 0,
    speed: 57, throttle: 0.62,
    verticalSpeed: 0,
    fuel: 100, water: 0, damage: 0,
    score: 0, ringIndex: 0,
    fires: FIRE_FRONTS.map((f) => ({ ...f, burning: true, accuracy: 0 })),
    stage: 'rings',           // rings | scoop | drop | land
    message: '', messageUntil: 0,
    scooping: false, spray: 0,
    shake: 0, stallWarning: false,
    landingGrade: '', endReason: '',
    particles: [],
    events: [],               // sound cues drained by main.js
  };
}

export function headingVector(headingDeg) {
  const r = (headingDeg * Math.PI) / 180;
  return { x: Math.sin(r), y: Math.cos(r) };
}

export function angleDelta(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

// What the pilot is being asked to do right now, and where it is.
export function currentObjective(s) {
  if (s.stage === 'rings') {
    const ring = SURVEY_RINGS[s.ringIndex];
    return { label: `FLY THROUGH ${ring.name}`, x: ring.x, y: ring.y, altitude: ring.altitude };
  }
  if (s.stage === 'scoop') {
    return { label: 'SKIM THE SEA · HOLD SPACE TO SCOOP', x: s.x, y: s.y, altitude: 38, sea: true };
  }
  if (s.stage === 'drop') {
    const fire = nearestBurningFire(s);
    return { label: `DROP ON ${fire.name} · SPACE`, x: fire.x, y: fire.y, altitude: 240 };
  }
  return { label: 'LAND ON RWY 09 · MIND THE CROSSWIND', x: 1050, y: RUNWAY.y, altitude: RUNWAY.elevation };
}

export function nearestBurningFire(s) {
  let best = null, bestD = Infinity;
  for (const f of s.fires) {
    if (!f.burning) continue;
    const d = Math.hypot(f.x - s.x, f.y - s.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

function say(s, text, seconds = 3.2) {
  s.message = text;
  s.messageUntil = s.time + seconds;
}

function burst(s, kind, x, y, altitude, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    s.particles.push({
      kind, x, y, altitude,
      vx: Math.cos(a) * spread * Math.random(),
      vy: Math.sin(a) * spread * Math.random(),
      vz: (Math.random() - 0.25) * spread,
      life: 0, maxLife: 0.9 + Math.random() * 1.1,
    });
  }
}

// Release the tank. A drop inside the fire's ring puts it out; the closer
// to the centre, the more it scores. A miss still empties the tank.
export function dropWater(s) {
  if (s.water < 25) { say(s, 'TANK NEARLY EMPTY — SCOOP FIRST'); return; }
  burst(s, 'water', s.x, s.y, s.altitude - 6, 90, 16);
  s.dropFxUntil = s.time + 1.3;
  s.events.push('drop');
  const fire = nearestBurningFire(s);
  const d = fire ? Math.hypot(fire.x - s.x, fire.y - s.y) : Infinity;
  s.water = 0;
  if (fire && d <= fire.radius && s.altitude < FLIGHT.dropMaxAltitude) {
    fire.burning = false;
    fire.accuracy = Math.max(0, 1 - d / fire.radius);
    const gained = Math.round(SCORE.fireBase + SCORE.fireAccuracy * fire.accuracy);
    s.score += gained;
    burst(s, 'steam', fire.x, fire.y, terrainHeight(fire.x, fire.y) + 30, 70, 42);
    s.events.push('extinguish');
    const left = s.fires.filter((f) => f.burning).length;
    if (left === 0) {
      s.stage = 'land';
      say(s, `ALL FIRES OUT · +${gained} · BRING HER HOME TO RWY 09`, 4.5);
    } else {
      s.stage = 'scoop';
      say(s, `${fire.name} IS OUT · +${gained} · SCOOP AGAIN`, 4);
    }
  } else {
    s.stage = 'scoop';
    say(s, s.altitude >= FLIGHT.dropMaxAltitude
      ? 'TOO HIGH — THE DROP BLEW APART · SCOOP AGAIN'
      : 'WIDE OF THE FIRE · SCOOP AGAIN', 3.6);
  }
}

function crash(s, reason) {
  s.phase = 'crashed';
  s.endReason = reason;
  s.shake = 1;
  burst(s, 'fire', s.x, s.y, s.altitude, 80, 30);
  s.events.push('crash');
}

function touchDown(s) {
  const gentle = s.verticalSpeed > -8.5;
  const slowEnough = s.speed < 44;
  const aligned = Math.abs(angleDelta(s.heading, RUNWAY.heading)) < 26;
  if (gentle && slowEnough && aligned) {
    s.phase = 'won';
    s.landingGrade = s.verticalSpeed > -3.5 && s.speed < 37
      ? 'GREASED IT ON' : 'FIRM, BUT SHE IS DOWN';
    s.score += SCORE.landing + Math.round(s.fuel * SCORE.fuelPerPercent)
      - Math.round(s.damage * 6);
    s.events.push('landed');
  } else if (!aligned) {
    crash(s, 'CAME IN ACROSS THE STRIP AND RAN OUT OF GRASS');
  } else if (!slowEnough) {
    crash(s, 'TOO FAST AT THE THRESHOLD — SHE FLOATED INTO THE LAVA');
  } else {
    crash(s, 'SANK LIKE A STONE SHORT OF THE NUMBERS');
  }
}

// One physics step. `controls` is {bank, pitch, throttle, scoop} in -1..1
// (throttle 0..1), from keyboard, mouse or the autopilot.
export function stepFlight(s, controls, dt) {
  if (s.phase !== 'flying') return;
  s.time += dt;

  // Throttle, drag and the weight of a full tank.
  s.throttle = Math.min(1, Math.max(0, controls.throttle));
  const tankDrag = s.water / 100 * 7;
  const targetSpeed = 24 + s.throttle * 66 - tankDrag
    - Math.max(0, s.pitch) * 26 + Math.max(0, -s.pitch) * 18;
  s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 0.55);
  if (s.fuel <= 0) s.speed = Math.max(26, s.speed - dt * 2.2);

  // Bank turns the aircraft; pitch trades speed for height.
  const bankTarget = controls.bank * 52;
  s.bank += (bankTarget - s.bank) * Math.min(1, dt * 3.2);
  const turnRate = (s.bank / 52) * 26 * (46 / Math.max(30, s.speed));
  s.heading = (s.heading + turnRate * dt + 360) % 360;
  const pitchTarget = controls.pitch * 0.42;
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 2.6);

  s.stallWarning = s.speed < FLIGHT.stallSpeed + 4;
  let climb = Math.sin(s.pitch) * s.speed * 0.82;
  if (s.speed < FLIGHT.stallSpeed) climb -= (FLIGHT.stallSpeed - s.speed) * 1.5;
  if (s.fuel <= 0) climb -= 3.2;
  s.verticalSpeed = climb;
  s.altitude += climb * dt;

  const fwd = headingVector(s.heading);
  s.x += (fwd.x * s.speed + FLIGHT.windX) * dt;
  s.y += (fwd.y * s.speed + FLIGHT.windY) * dt;
  s.x = Math.max(-6200, Math.min(6200, s.x));
  s.y = Math.max(-6200, Math.min(6200, s.y));

  // Fuel and airframe.
  const burn = FLIGHT.fuelBurnIdle + s.throttle * (FLIGHT.fuelBurnFull - FLIGHT.fuelBurnIdle);
  s.fuel = Math.max(0, s.fuel - burn * dt);
  if (s.fuel === 0 && !s.fuelWarned) { s.fuelWarned = true; say(s, 'TANKS DRY — GLIDE HER HOME', 4); }
  if (s.speed > 84) {
    s.damage += dt * 2.4;
    s.shake = Math.max(s.shake, 0.35);
  }
  s.shake = Math.max(0, s.shake - dt * 1.6);
  if (s.damage >= 100) { crash(s, 'THE AIRFRAME GAVE UP BEFORE THE FIRES DID'); return; }

  // Scooping: low, slow, over the sea, scoops down.
  const ground = terrainHeight(s.x, s.y);
  s.scooping = false;
  s.spray = Math.max(0, s.spray - dt * 2);
  if (controls.scoop && s.stage !== 'land' && isSea(s.x, s.y)) {
    if (s.altitude < FLIGHT.scoopMaxAltitude && s.speed <= FLIGHT.scoopMaxSpeed) {
      s.scooping = true;
      s.spray = 1;
      s.water = Math.min(100, s.water + dt * 30);
      s.speed -= dt * 3.4; // the sea grabs the pontoons
      if (Math.random() < dt * 22) {
        burst(s, 'spray', s.x - fwd.x * 26, s.y - fwd.y * 26, 8, 5, 20);
      }
      if (s.water >= 100 && s.stage === 'scoop') {
        s.stage = 'drop';
        say(s, 'TANK FULL · CLIMB AND LINE UP THE DROP', 3.4);
        s.events.push('full');
      }
    } else if (s.altitude < FLIGHT.scoopMaxAltitude) {
      s.damage += dt * 5;
      s.shake = Math.max(s.shake, 0.5);
      say(s, 'TOO FAST TO SKIM — EASE THE THROTTLE', 1.2);
    }
  }

  // Survey rings.
  if (s.stage === 'rings') {
    const ring = SURVEY_RINGS[s.ringIndex];
    const d = Math.hypot(ring.x - s.x, ring.y - s.y);
    if (d < 150 && Math.abs(s.altitude - ring.altitude) < 120) {
      s.score += SCORE.ring;
      s.events.push('ring');
      s.ringIndex += 1;
      if (s.ringIndex >= SURVEY_RINGS.length) {
        s.stage = 'scoop';
        say(s, `SURVEY DONE · +${SCORE.ring} · SKIM THE SEA AND SCOOP`, 4);
      } else {
        say(s, `${ring.name} CLEAN · +${SCORE.ring}`, 3);
      }
    }
  }

  // Ground contact: runway, sea skim, or the island itself.
  if (s.altitude <= ground + 5) {
    if (overRunway(s.x, s.y) && s.stage === 'land') { touchDown(s); return; }
    if (isSea(s.x, s.y) && s.altitude > 8 && s.speed <= FLIGHT.scoopMaxSpeed + 6) {
      s.altitude = 14; // pontoons kissing the swell, still flying
    } else if (isSea(s.x, s.y)) {
      crash(s, 'DITCHED IN THE NORTH ATLANTIC');
      return;
    } else if (overRunway(s.x, s.y)) {
      crash(s, 'PUT HER DOWN WITH FIRES STILL BURNING');
      return;
    } else {
      crash(s, 'FLEW INTO THE ISLAND');
      return;
    }
  }
  if (s.altitude > 950) s.altitude = 950;

  // Particles age in world space.
  for (const p of s.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.altitude += p.vz * dt;
    if (p.kind === 'water') p.vz -= 34 * dt;
    if (p.kind === 'steam' || p.kind === 'fire') p.vz += 9 * dt;
  }
  s.particles = s.particles.filter((p) => p.life < p.maxLife);
}
