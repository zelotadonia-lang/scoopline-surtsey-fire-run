// SCOOPLINE main loop: title, sortie, debrief. Keyboard and mouse fly the
// aircraft; ?shot=<name> stages a screenshot and ?auto=1 lets the autopilot
// fly the whole sortie, which is how the game is play-tested end to end.

import { createSortie, stepFlight, dropWater, currentObjective, angleDelta } from './flight.js';
import { renderScene } from './render.js';
import { drawHud, drawTitle, drawDebrief, drawPaused } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';
import { RUNWAY, isSea, terrainHeight } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autopilotOn = params.get('auto') === '1';

let state = createSortie();
let paused = false;
const audio = createAudio();

function stageTitle() {
  state = createSortie();
  applyShot(state, 'cover');
  state.phase = 'title';
  state.message = '';
  state.messageUntil = 0;
}

function startSortie() {
  state = createSortie();
  state.phase = 'flying';
  input.throttle = state.throttle;
  paused = false;
  audio.start();
  status.textContent = 'Sortie started. Fly through the survey rings.';
}

const input = createInput(canvas, {
  onEnter() {
    audio.start();
    if (state.phase === 'title') startSortie();
  },
  onSpace() {
    audio.start();
    if (state.phase !== 'flying' || paused) return;
    if (state.stage === 'drop' || state.water >= 60) dropWater(state);
  },
  onRestart() {
    if (state.phase === 'won' || state.phase === 'crashed' || state.phase === 'flying') {
      startSortie();
    }
  },
  onPause() {
    if (state.phase === 'flying') paused = !paused;
  },
  onMute() {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Sound off.' : 'Sound on.';
  },
});

// The autopilot flies the same controls a player does: bank toward the
// objective, pitch for its altitude, throttle for a target speed, scoops
// held on the sea lane and the drop released over the fire.
function autopilotControls(s) {
  const objective = currentObjective(s);
  let tx = objective.x, ty = objective.y;
  let targetAltitude = objective.altitude;
  let targetSpeed = 56;
  let scoop = false;

  if (s.stage === 'scoop') {
    if (s.y > -2050 || s.x < -1500) {
      tx = -1050; ty = -2320; targetAltitude = 120; targetSpeed = 54;
    } else {
      tx = 700; ty = -2320; targetAltitude = 36; targetSpeed = 42;
      scoop = isSea(s.x, s.y) && s.altitude < 62;
    }
  } else if (s.stage === 'drop') {
    targetSpeed = 50;
    const d = Math.hypot(objective.x - s.x, objective.y - s.y);
    if (d < 175 && s.altitude < 400) dropWater(s);
  } else if (s.stage === 'land') {
    if (s.x < -320 || Math.abs(s.y - RUNWAY.y) > 420) {
      tx = -620; ty = RUNWAY.y; targetAltitude = 150; targetSpeed = 46;
    } else if (s.x < 560) {
      tx = 640; ty = RUNWAY.y + 26; targetAltitude = 72; targetSpeed = 40;
    } else {
      tx = 1950; ty = RUNWAY.y + 34; // crab into the crosswind drift
      targetAltitude = Math.max(RUNWAY.elevation + 1, 72 - (s.x - 560) * 0.115);
      targetSpeed = 36;
    }
  }

  // Stay clear of the island en route; only the scoop lane and the final
  // approach are flown low on purpose.
  const lowOnPurpose = (s.stage === 'scoop' && targetAltitude < 60) ||
    (s.stage === 'land' && s.x >= -320 && Math.abs(s.y - RUNWAY.y) <= 420);
  if (!lowOnPurpose) {
    const ahead = terrainHeight(
      s.x + Math.sin((s.heading * Math.PI) / 180) * 520,
      s.y + Math.cos((s.heading * Math.PI) / 180) * 520);
    targetAltitude = Math.max(targetAltitude, terrainHeight(s.x, s.y) + 105, ahead + 85);
  }

  const bearing = (Math.atan2(tx - s.x, ty - s.y) * 180) / Math.PI;
  const headingError = angleDelta((bearing + 360) % 360, s.heading);
  return {
    bank: Math.max(-1, Math.min(1, headingError / (s.stage === 'land' ? 13 : 34))),
    pitch: Math.max(-0.85, Math.min(0.85, (targetAltitude - s.altitude) / (s.stage === 'land' ? 70 : 150))),
    throttle: Math.max(0, Math.min(1, 0.52 + (targetSpeed - s.speed) * 0.032)),
    scoop,
  };
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

if (shotName) {
  applyShot(state, shotName);
} else if (autopilotOn) {
  startSortie();
} else {
  stageTitle();
}

let last = performance.now();
let statusClock = 0;

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (!shotName && !paused) {
    if (state.phase === 'flying') {
      const controls = autopilotOn ? autopilotControls(state) : input.readControls(dt);
      stepFlight(state, controls, dt);
      for (const event of state.events.splice(0)) audio.cue(event);
      audio.update(state.speed, state.throttle, state.scooping);
    } else if (state.phase === 'title') {
      // Drift toward the ring behind the title; loop before reaching it.
      state.time += dt;
      const r = (state.heading * Math.PI) / 180;
      state.x += Math.sin(r) * 26 * dt;
      state.y += Math.cos(r) * 26 * dt;
      if (state.y > -1350) stageTitle();
    } else {
      state.time += dt;
      for (const event of state.events.splice(0)) audio.cue(event);
    }
  }

  const cam = renderScene(ctx, state, w, h);
  drawHud(ctx, state, w, h, cam);
  if (state.phase === 'title') drawTitle(ctx, state, w, h);
  if (state.phase === 'won' || state.phase === 'crashed') drawDebrief(ctx, state, w, h);
  if (paused) drawPaused(ctx, w, h);

  statusClock += dt;
  if (statusClock > 2 && state.phase === 'flying') {
    statusClock = 0;
    status.textContent = `${currentObjective(state).label}. ` +
      `Altitude ${Math.round(state.altitude * 3.281)} feet, ` +
      `speed ${Math.round(state.speed * 1.944)} knots, ` +
      `heading ${Math.round(state.heading)} degrees, fuel ${Math.round(state.fuel)} percent.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks: step the simulation faster than real time with the autopilot
// at the controls, and read the sortie back. Used by the play-test script.
window.__scoopline = {
  get state() { return state; },
  start: startSortie,
  step(seconds, dt = 1 / 30) {
    for (let t = 0; t < seconds && state.phase === 'flying'; t += dt) {
      stepFlight(state, autopilotControls(state), dt);
    }
    return {
      phase: state.phase, stage: state.stage, score: state.score,
      fuel: Math.round(state.fuel), water: Math.round(state.water),
      damage: Math.round(state.damage),
      firesOut: state.fires.filter((f) => !f.burning).length,
      rings: state.ringIndex, time: Math.round(state.time),
      endReason: state.endReason, landingGrade: state.landingGrade,
    };
  },
};
