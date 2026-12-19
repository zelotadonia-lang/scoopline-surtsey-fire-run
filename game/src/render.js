// Chase-view renderer: flat-shaded terrain tiles projected from the
// aircraft, Eldfell and the harbour built from the same polygons, and the
// water bomber drawn large in frame with its pontoons, props and lights.

import { PALETTE } from './config.js';
import {
  terrainHeight, terrainColour, tileHash, harbourBuildings,
  RUNWAY, LIGHTHOUSE, BOATS, SURVEY_RINGS,
} from './world.js';
import { headingVector, angleDelta } from './flight.js';

const BUILDINGS = harbourBuildings();

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

// Shade a palette colour by slope and fade it into the evening haze.
function shaded(hex, light, fog) {
  const [r, g, b] = hexRgb(hex);
  const [fr, fg, fb] = hexRgb(PALETTE.skyHorizon);
  const mix = (c, f) => Math.round(Math.min(255, c * light) * (1 - fog) + f * fog);
  return `rgb(${mix(r, fr)},${mix(g, fg)},${mix(b, fb)})`;
}

// Camera sits behind and above the aircraft, banking a little with it.
export function makeCamera(s, width, height) {
  const fwd = headingVector(s.heading);
  const right = { x: fwd.y, y: -fwd.x };
  const cam = {
    x: s.x - fwd.x * 34,
    y: s.y - fwd.y * 34,
    altitude: s.altitude + 17,
    pitch: s.pitch * 0.5 - 0.05,
    f: height * 1.16,
    cx: width / 2,
    cy: height * 0.46,
  };
  cam.project = (x, y, altitude) => {
    const dx = x - cam.x, dy = y - cam.y;
    const depth = dx * fwd.x + dy * fwd.y;
    if (depth < 18) return null;
    const side = dx * right.x + dy * right.y;
    const vert = (altitude - cam.altitude) - depth * Math.tan(cam.pitch);
    return {
      x: cam.cx + (side / depth) * cam.f,
      y: cam.cy - (vert / depth) * cam.f,
      depth,
      scale: cam.f / depth,
    };
  };
  return cam;
}

function drawSky(ctx, s, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.82, PALETTE.skyHorizon);
  grad.addColorStop(1, '#e8a56b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Low sun in the north-west; it swings across the sky as you turn.
  const sunBearing = angleDelta(305, s.heading);
  if (Math.abs(sunBearing) < 95) {
    const sx = w / 2 + (sunBearing / 62) * (w / 2);
    const sy = h * 0.3 - s.pitch * h * 0.35;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.34);
    glow.addColorStop(0, 'rgba(255,243,196,0.95)');
    glow.addColorStop(0.18, 'rgba(255,205,120,0.55)');
    glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - h * 0.36, sy - h * 0.36, h * 0.72, h * 0.72);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sx, sy, h * 0.045, 0, Math.PI * 2); ctx.fill();
  }
}

function drawClouds(ctx, s, cam, w, h) {
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.4;
    const r = 5200 + (i % 5) * 700;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const p = cam.project(x, y, 980 + (i % 4) * 150);
    if (!p || p.x < -320 || p.x > w + 320) continue;
    const cw = 120 * p.scale * 2.2;
    ctx.fillStyle = 'rgba(255,248,234,0.72)';
    for (const [ox, oy, s2] of [[0, 0, 1], [-0.55, 0.12, 0.7], [0.55, 0.1, 0.75], [0.1, -0.22, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * cw, p.y + oy * cw * 0.4, cw * 0.52 * s2, cw * 0.17 * s2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(246,201,138,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + cw * 0.13, cw * 0.55, cw * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// One pass of 200 m tiles, far to near. Slope shading gives Eldfell its
// facets; distance fog ties island, sea and sky into one evening.
function drawTerrain(ctx, s, cam, w, h) {
  const step = 200;
  const tiles = [];
  const x0 = Math.floor((s.x - 5400) / step) * step;
  const y0 = Math.floor((s.y - 5400) / step) * step;
  for (let x = x0; x < s.x + 5400; x += step) {
    for (let y = y0; y < s.y + 5400; y += step) {
      const dx = x + step / 2 - s.x, dy = y + step / 2 - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 5400) continue;
      const centre = cam.project(x + step / 2, y + step / 2, terrainHeight(x + step / 2, y + step / 2));
      if (!centre) continue;
      if (centre.x < -420 || centre.x > w + 420 || centre.y < -320 || centre.y > h + 320) continue;
      tiles.push({ x, y, dist, depth: centre.depth });
    }
  }
  tiles.sort((a, b) => b.depth - a.depth);

  for (const t of tiles) {
    const corners = [
      [t.x, t.y], [t.x + step, t.y], [t.x + step, t.y + step], [t.x, t.y + step],
    ].map(([x, y]) => ({ x, y, h: terrainHeight(x, y) }));
    const pts = corners.map((c) => cam.project(c.x, c.y, Math.max(0, c.h)));
    if (pts.some((p) => !p)) continue;
    const avgH = corners.reduce((sum, c) => sum + c.h, 0) / 4;
    const slope = (corners[2].h + corners[3].h - corners[0].h - corners[1].h) / step;
    const light = Math.max(0.8, Math.min(1.13, 1 + slope * 0.34));
    const fog = Math.min(0.72, Math.max(0, (t.dist - 2100) / 4600));
    ctx.fillStyle = shaded(terrainColour(t.x + step / 2, t.y + step / 2, avgH, PALETTE), light, fog);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();

    // Whitecaps and a foam edge where the sea meets the shore.
    const hash = tileHash(t.x, t.y);
    if (avgH < 3 && hash > 0.7 && t.dist < 2800) {
      const p = cam.project(t.x + step * hash, t.y + step * 0.5, 1);
      if (p) {
        ctx.strokeStyle = 'rgba(234,246,239,0.55)';
        ctx.lineWidth = Math.max(1, 3.2 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x - 26 * p.scale, p.y);
        ctx.lineTo(p.x + 26 * p.scale, p.y - 3 * p.scale);
        ctx.stroke();
      }
    }
  }
}

function groundPolygon(ctx, cam, points, altitude, fill) {
  const pts = points.map(([x, y]) => cam.project(x, y, altitude));
  if (pts.some((p) => !p)) return null;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  return pts;
}

function drawRunway(ctx, cam) {
  const y1 = RUNWAY.y - RUNWAY.width / 2, y2 = RUNWAY.y + RUNWAY.width / 2;
  const pts = groundPolygon(ctx, cam,
    [[RUNWAY.x1, y1], [RUNWAY.x2, y1], [RUNWAY.x2, y2], [RUNWAY.x1, y2]],
    RUNWAY.elevation + 2, PALETTE.runway);
  if (!pts) return;
  // Threshold bars, centreline dashes and edge lights.
  ctx.fillStyle = PALETTE.runwayLine;
  for (let i = 0; i < 6; i++) {
    const y = y1 + 10 + i * (RUNWAY.width - 20) / 5;
    groundPolygon(ctx, cam,
      [[RUNWAY.x1 + 26, y - 4], [RUNWAY.x1 + 130, y - 4],
       [RUNWAY.x1 + 130, y + 4], [RUNWAY.x1 + 26, y + 4]],
      RUNWAY.elevation + 3, PALETTE.runwayLine);
  }
  for (let x = RUNWAY.x1 + 210; x < RUNWAY.x2 - 60; x += 150) {
    groundPolygon(ctx, cam,
      [[x, RUNWAY.y - 3.5], [x + 78, RUNWAY.y - 3.5],
       [x + 78, RUNWAY.y + 3.5], [x, RUNWAY.y + 3.5]],
      RUNWAY.elevation + 3, PALETTE.runwayLine);
  }
  for (let x = RUNWAY.x1; x <= RUNWAY.x2; x += 170) {
    for (const y of [y1 - 8, y2 + 8]) {
      const p = cam.project(x, y, RUNWAY.elevation + 6);
      if (!p) continue;
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.4, 4.4 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI lights beside the threshold: two white, two red when on slope.
  for (let i = 0; i < 4; i++) {
    const p = cam.project(RUNWAY.x1 + 150, y2 + 34 + i * 22, RUNWAY.elevation + 8);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4030';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, 6 * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTown(ctx, cam) {
  const sorted = BUILDINGS
    .map((b) => ({ b, p: cam.project(b.x, b.y, terrainHeight(b.x, b.y)) }))
    .filter((e) => e.p)
    .sort((a, b2) => b2.p.depth - a.p.depth);
  for (const { b, p } of sorted) {
    const base = terrainHeight(b.x, b.y);
    const top = cam.project(b.x, b.y, base + b.h);
    if (!top) continue;
    const wHalf = (b.w / 2) * p.scale;
    ctx.fillStyle = b.tone > 0.5 ? PALETTE.townWall : '#d9c9a8';
    ctx.fillRect(p.x - wHalf, top.y, wHalf * 2, p.y - top.y);
    ctx.fillStyle = b.tone > 0.72 ? '#33566b' : PALETTE.townRoof;
    ctx.beginPath();
    ctx.moveTo(p.x - wHalf * 1.12, top.y);
    ctx.lineTo(p.x, top.y - b.h * 0.42 * p.scale);
    ctx.lineTo(p.x + wHalf * 1.12, top.y);
    ctx.closePath();
    ctx.fill();
    if (p.depth < 1900) { // lit windows as the evening comes on
      ctx.fillStyle = 'rgba(255,199,92,0.9)';
      const rows = 2, cols = 3;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if ((r * cols + c + Math.floor(b.tone * 10)) % 3 === 0) continue;
        ctx.fillRect(p.x - wHalf * 0.7 + c * wHalf * 0.55,
          top.y + (p.y - top.y) * (0.28 + r * 0.34),
          Math.max(1.5, 5 * p.scale), Math.max(1.5, 6 * p.scale));
      }
    }
  }

  // Lighthouse on Stórhöfði point, flashing.
  const lhBase = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.y);
  const lp = cam.project(LIGHTHOUSE.x, LIGHTHOUSE.y, lhBase);
  const lt = cam.project(LIGHTHOUSE.x, LIGHTHOUSE.y, lhBase + 74);
  if (lp && lt) {
    const wHalf = Math.max(2, 13 * lp.scale);
    ctx.fillStyle = '#f3ede0';
    ctx.fillRect(lp.x - wHalf, lt.y, wHalf * 2, lp.y - lt.y);
    ctx.fillStyle = PALETTE.townRoof;
    ctx.fillRect(lp.x - wHalf, lt.y + (lp.y - lt.y) * 0.38, wHalf * 2, (lp.y - lt.y) * 0.2);
    ctx.fillRect(lp.x - wHalf * 1.2, lt.y - 8 * lp.scale, wHalf * 2.4, 9 * lp.scale);
  }

  for (const boat of BOATS) {
    const p = cam.project(boat.x, boat.y, 4);
    if (!p) continue;
    const bw = 52 * p.scale;
    ctx.fillStyle = '#274b5c';
    ctx.beginPath();
    ctx.moveTo(p.x - bw, p.y);
    ctx.lineTo(p.x + bw, p.y);
    ctx.lineTo(p.x + bw * 0.62, p.y - 13 * p.scale);
    ctx.lineTo(p.x - bw * 0.62, p.y - 13 * p.scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.townWall;
    ctx.fillRect(p.x - bw * 0.28, p.y - 30 * p.scale, bw * 0.56, 18 * p.scale);
  }
}

function drawSurveyRing(ctx, s, cam) {
  if (s.stage !== 'rings') return;
  const ring = SURVEY_RINGS[s.ringIndex];
  const p = cam.project(ring.x, ring.y, ring.altitude);
  if (!p) return;
  const r = ring.radius * p.scale;
  ctx.save();
  ctx.lineWidth = Math.max(3, 11 * p.scale);
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = i % 2 ? PALETTE.paper : PALETTE.planeOrange;
    ctx.beginPath();
    const a0 = (i / 12) * Math.PI * 2 + s.time * 0.35;
    ctx.arc(p.x, p.y, r, a0, a0 + Math.PI / 6 - 0.05);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,182,61,0.5)';
  ctx.lineWidth = Math.max(1.5, 3 * p.scale);
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.14, 0, Math.PI * 2); ctx.stroke();
  label(ctx, ring.name, p.x, p.y - r - 16, PALETTE.paper);
  ctx.restore();
}

export function label(ctx, text, x, y, colour) {
  ctx.save();
  ctx.font = '700 15px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(23,32,42,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 15, w, 24, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y + 2);
  ctx.restore();
}

function drawFires(ctx, s, cam) {
  for (const fire of s.fires) {
    const ground = terrainHeight(fire.x, fire.y);
    // Target ring on the ground, pulsing while it burns.
    const ringPts = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ringPts.push(cam.project(
        fire.x + Math.cos(a) * fire.radius * 0.72,
        fire.y + Math.sin(a) * fire.radius * 0.72, ground + 6));
    }
    if (ringPts.every(Boolean)) {
      ctx.strokeStyle = fire.burning
        ? `rgba(255,${120 + Math.round(60 * Math.sin(s.time * 5))},40,0.92)`
        : 'rgba(87,230,217,0.75)';
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = -s.time * 42;
      ctx.beginPath();
      ctx.moveTo(ringPts[0].x, ringPts[0].y);
      for (const p of ringPts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const centre = cam.project(fire.x, fire.y, ground);
    if (!centre) continue;

    if (fire.burning) {
      // Smoke column first, then flame tongues over the scorch.
      for (let i = 0; i < 9; i++) {
        const cycle = ((s.time * 0.14 + i / 9) % 1);
        const p = cam.project(
          fire.x + cycle * 190 + Math.sin(i * 7.3) * 40,
          fire.y - cycle * 130,
          ground + 50 + cycle * 430);
        if (!p) continue;
        const r = (26 + cycle * 62) * p.scale;
        ctx.fillStyle = `rgba(74,66,62,${0.13 * (1 - cycle)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
      const flicker = Math.floor(s.time * 9);
      for (let i = 0; i < 30; i++) {
        const h1 = tileHash(fire.x + i * 37, fire.y + flicker * 11);
        const h2 = tileHash(fire.y + i * 53, fire.x + flicker * 7);
        const fx = fire.x + (h1 - 0.5) * fire.radius * 1.15;
        const fy = fire.y + (h2 - 0.5) * fire.radius * 0.9;
        const fg = terrainHeight(fx, fy);
        const base = cam.project(fx, fy, fg + 4);
        const tip = cam.project(fx, fy, fg + 34 + h1 * 58);
        if (!base || !tip) continue;
        const fw = Math.max(2, 22 * base.scale);
        const grad = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
        grad.addColorStop(0, 'rgba(255,90,30,0.95)');
        grad.addColorStop(0.55, 'rgba(255,166,40,0.92)');
        grad.addColorStop(1, 'rgba(255,230,140,0.9)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(base.x - fw, base.y);
        ctx.quadraticCurveTo(base.x - fw * 0.3, (base.y + tip.y) / 2, tip.x + fw * 0.4, tip.y);
        ctx.quadraticCurveTo(base.x + fw * 0.5, (base.y + tip.y) / 2, base.x + fw, base.y);
        ctx.closePath();
        ctx.fill();
      }
      if (centre.depth < 1850) label(ctx, fire.name, Math.max(110, Math.min(1170, centre.x)), centre.y - 120 * centre.scale - 26, '#ffd9a8');
    } else {
      for (let i = 0; i < 8; i++) {
        const cycle = ((s.time * 0.2 + i / 8) % 1);
        const p = cam.project(fire.x + Math.sin(i * 9.1) * 70, fire.y,
          ground + 30 + cycle * 170);
        if (!p) continue;
        ctx.fillStyle = `rgba(240,248,246,${0.3 * (1 - cycle)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (30 + cycle * 60) * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }
      label(ctx, `${fire.name} · OUT`, Math.max(110, Math.min(1170, centre.x)), centre.y - 70 * centre.scale - 20, PALETTE.cyan);
    }
  }
}

function drawParticles(ctx, s, cam) {
  for (const p of s.particles) {
    const pt = cam.project(p.x, p.y, p.altitude);
    if (!pt) continue;
    const fade = 1 - p.life / p.maxLife;
    const colours = {
      water: `rgba(120,205,235,${0.85 * fade})`,
      spray: `rgba(234,246,239,${0.8 * fade})`,
      steam: `rgba(240,248,246,${0.45 * fade})`,
      fire: `rgba(255,${110 + Math.round(90 * fade)},40,${0.9 * fade})`,
    };
    ctx.fillStyle = colours[p.kind] || colours.spray;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(1.6, (p.kind === 'steam' ? 26 : 11) * pt.scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAircraftShadow(ctx, s, cam) {
  const ground = Math.max(0, terrainHeight(s.x, s.y));
  const p = cam.project(s.x, s.y, ground + 2);
  if (!p) return;
  const heightAbove = Math.max(0, s.altitude - ground);
  const r = Math.max(8, (46 - Math.min(34, heightAbove / 14)) * p.scale * 2.4);
  ctx.fillStyle = `rgba(10,24,32,${Math.max(0.08, 0.4 - heightAbove / 1400)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The Ember herself, from behind and slightly above: high wing, twin
// nacelles with blurred props, pontoon floats, lit nav lights.
function drawAircraft(ctx, s, w, h) {
  const u = w / 1280;
  const cx = w / 2 + Math.sin(s.time * 1.7) * 3 * u;
  const cy = h * 0.665 - s.pitch * h * 0.16 + Math.sin(s.time * 2.3) * 2.4 * u;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((s.bank * Math.PI) / 180 * 0.82);
  ctx.scale(u * 0.68, u * 0.68);
  if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 9, (Math.random() - 0.5) * s.shake * 7);

  const outline = 'rgba(23,32,42,0.55)';
  ctx.lineJoin = 'round';

  // Pontoons and struts, low and wide.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = PALETTE.planeDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 88, 34); ctx.lineTo(side * 168, 118);
    ctx.moveTo(side * 205, 6); ctx.lineTo(side * 182, 118);
    ctx.stroke();
    const pontoon = ctx.createLinearGradient(0, 104, 0, 152);
    pontoon.addColorStop(0, PALETTE.planeCream);
    pontoon.addColorStop(0.55, PALETTE.planeOrange);
    pontoon.addColorStop(1, '#b34c0e');
    ctx.fillStyle = pontoon;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * 112, 126);
    ctx.quadraticCurveTo(side * 178, 104, side * 238, 122);
    ctx.quadraticCurveTo(side * 252, 138, side * 228, 148);
    ctx.quadraticCurveTo(side * 160, 158, side * 118, 146);
    ctx.quadraticCurveTo(side * 102, 138, side * 112, 126);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Main wing with orange tips and aileron lines.
  const wing = ctx.createLinearGradient(0, -58, 0, 30);
  wing.addColorStop(0, '#fff6e2');
  wing.addColorStop(0.6, PALETTE.planeCream);
  wing.addColorStop(1, '#d9c39a');
  ctx.fillStyle = wing;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-428, -16);
  ctx.quadraticCurveTo(-300, -44, -96, -52);
  ctx.lineTo(96, -52);
  ctx.quadraticCurveTo(300, -44, 428, -16);
  ctx.quadraticCurveTo(436, 2, 414, 10);
  ctx.quadraticCurveTo(260, 26, 96, 30);
  ctx.lineTo(-96, 30);
  ctx.quadraticCurveTo(-260, 26, -414, 10);
  ctx.quadraticCurveTo(-436, 2, -428, -16);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.planeOrange;
    ctx.beginPath();
    ctx.moveTo(side * 428, -16);
    ctx.quadraticCurveTo(side * 360, -34, side * 322, -38);
    ctx.lineTo(side * 322, 18);
    ctx.quadraticCurveTo(side * 380, 14, side * 414, 10);
    ctx.quadraticCurveTo(side * 436, 2, side * 428, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(23,32,42,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * 150, 24); ctx.quadraticCurveTo(side * 280, 16, side * 400, 2);
    ctx.stroke();
    // Roundel on each wing.
    ctx.fillStyle = '#2456a6';
    ctx.beginPath(); ctx.ellipse(side * 262, -12, 30, 13, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath(); ctx.ellipse(side * 262, -12, 19, 8, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.townRoof;
    ctx.beginPath(); ctx.ellipse(side * 262, -12, 9, 4, side * -0.06, 0, Math.PI * 2); ctx.fill();
  }

  // Engine nacelles and blurred propellers.
  for (const side of [-1, 1]) {
    const ex = side * 196;
    ctx.fillStyle = 'rgba(38,49,58,0.16)';
    ctx.beginPath(); ctx.ellipse(ex, -38, 17, 74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(38,49,58,0.4)';
    ctx.lineWidth = 3;
    const blade = s.time * 34 + (side > 0 ? 1.2 : 0);
    for (let i = 0; i < 3; i++) {
      const a = blade + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(ex, -38);
      ctx.lineTo(ex + Math.sin(a) * 15, -38 + Math.cos(a) * 70);
      ctx.stroke();
    }
    const nacelle = ctx.createLinearGradient(ex - 34, 0, ex + 34, 0);
    nacelle.addColorStop(0, '#c75a12');
    nacelle.addColorStop(0.5, PALETTE.planeOrange);
    nacelle.addColorStop(1, '#9c430c');
    ctx.fillStyle = nacelle;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex - 33, -44);
    ctx.quadraticCurveTo(ex, -62, ex + 33, -44);
    ctx.quadraticCurveTo(ex + 38, 6, ex + 24, 34);
    ctx.quadraticCurveTo(ex, 46, ex - 24, 34);
    ctx.quadraticCurveTo(ex - 38, 6, ex - 33, -44);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.planeDark;
    ctx.beginPath(); ctx.ellipse(ex, -40, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage: cream hull, orange cheatline, glass canopy with two crew.
  const hull = ctx.createLinearGradient(-78, 0, 78, 0);
  hull.addColorStop(0, '#d9c39a');
  hull.addColorStop(0.5, PALETTE.planeCream);
  hull.addColorStop(1, '#c9ae7e');
  ctx.fillStyle = hull;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-52, -118);
  ctx.quadraticCurveTo(0, -142, 52, -118);
  ctx.quadraticCurveTo(82, -40, 76, 52);
  ctx.quadraticCurveTo(70, 118, 34, 148);
  ctx.quadraticCurveTo(0, 162, -34, 148);
  ctx.quadraticCurveTo(-70, 118, -76, 52);
  ctx.quadraticCurveTo(-82, -40, -52, -118);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.planeOrange;
  ctx.beginPath();
  ctx.moveTo(-78, 18);
  ctx.quadraticCurveTo(0, 40, 78, 18);
  ctx.lineTo(76, 52);
  ctx.quadraticCurveTo(0, 76, -76, 52);
  ctx.closePath();
  ctx.fill();
  // Water tank doors on the belly.
  ctx.strokeStyle = 'rgba(23,32,42,0.5)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-30, 92, 60, 44);
  ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(0, 136); ctx.stroke();

  const glass = ctx.createLinearGradient(0, -138, 0, -70);
  glass.addColorStop(0, '#bfe8f2');
  glass.addColorStop(0.5, '#3d7ea6');
  glass.addColorStop(1, '#1d4258');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-44, -84);
  ctx.quadraticCurveTo(-40, -130, 0, -136);
  ctx.quadraticCurveTo(40, -130, 44, -84);
  ctx.quadraticCurveTo(0, -66, -44, -84);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(23,32,42,0.85)';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * 19, -98, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(side * 19 - 11, -90, 22, 16);
  }
  ctx.strokeStyle = 'rgba(255,248,234,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-30, -126); ctx.quadraticCurveTo(-8, -134, 14, -128); ctx.stroke();

  // Tailplane and fin, closest to the camera.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-168, 128);
  ctx.quadraticCurveTo(0, 106, 168, 128);
  ctx.quadraticCurveTo(172, 146, 150, 150);
  ctx.quadraticCurveTo(0, 138, -150, 150);
  ctx.quadraticCurveTo(-172, 146, -168, 128);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  const fin = ctx.createLinearGradient(0, -30, 0, 150);
  fin.addColorStop(0, PALETTE.planeOrange);
  fin.addColorStop(1, '#b34c0e');
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-13, 148);
  ctx.quadraticCurveTo(-16, 40, -7, -34);
  ctx.quadraticCurveTo(0, -48, 7, -34);
  ctx.quadraticCurveTo(16, 40, 13, 148);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(0, 96);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = '800 17px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TF-EMB', 0, 6);
  ctx.restore();

  // Scoop spray fanning off the pontoons, and the drop curtain.
  if (s.scooping) {
    ctx.fillStyle = 'rgba(234,246,239,0.85)';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 26; i++) {
        const t = ((i / 26) + (s.time * 0.9) % 0.04) % 1;
        const px = side * (150 + t * 230);
        const py = 132 - Math.sin(t * Math.PI) * 96 + t * 30;
        ctx.beginPath();
        ctx.arc(px, py, 3 + t * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (s.time < (s.dropFxUntil || 0)) {
    ctx.fillStyle = 'rgba(120,205,235,0.8)';
    for (let i = 0; i < 34; i++) {
      const t = i / 34;
      const px = Math.sin(i * 12.9898) * (16 + t * 46);
      const py = 138 + t * 150;
      ctx.beginPath();
      ctx.arc(px, py, 4 + t * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Navigation lights and the anti-collision beacon.
  const blink = (s.time % 1.1) < 0.12;
  ctx.fillStyle = '#ff4030';
  ctx.beginPath(); ctx.arc(-430, -4, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.arc(430, -4, 6, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,64,48,0.9)';
    ctx.beginPath(); ctx.arc(0, -52, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,64,48,0.25)';
    ctx.beginPath(); ctx.arc(0, -52, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function renderScene(ctx, s, w, h) {
  const cam = makeCamera(s, w, h);
  drawSky(ctx, s, w, h);
  drawClouds(ctx, s, cam, w, h);
  drawTerrain(ctx, s, cam, w, h);
  drawRunway(ctx, cam);
  drawTown(ctx, cam);
  drawFires(ctx, s, cam);
  drawSurveyRing(ctx, s, cam);
  drawAircraftShadow(ctx, s, cam);
  drawParticles(ctx, s, cam);
  drawAircraft(ctx, s, w, h);

  // Gentle vignette to hold the frame together.
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vignette.addColorStop(0, 'rgba(10,18,28,0)');
  vignette.addColorStop(1, 'rgba(10,18,28,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  return cam;
}
