// Instruments and overlays: a lit panel under the aircraft, altitude,
// speed and heading readouts across the top, the current objective, and
// the title and debrief screens. Type is one family, tabular where it counts.

import { PALETTE, TITLE, SUBTITLE, AIRCRAFT } from './config.js';
import { currentObjective, angleDelta } from './flight.js';
import { terrainHeight } from './world.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawGauge(ctx, cx, cy, r, labelText, valueText, fraction, colour, warn) {
  ctx.save();
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  face.addColorStop(0, '#2c363f');
  face.addColorStop(1, '#141a20');
  ctx.fillStyle = face;
  ctx.strokeStyle = warn ? PALETTE.red : '#4a565f';
  ctx.lineWidth = warn ? 3 : 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Tick ring and the lit arc that carries the value.
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(255,248,234,0.55)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, Math.PI * 0.75,
    Math.PI * 0.75 + Math.max(0.01, Math.min(1, fraction)) * Math.PI * 1.5);
  ctx.stroke();
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.72, cy + Math.sin(needle) * r * 0.72);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,248,234,0.72)';
  ctx.font = `700 ${Math.max(9, r * 0.3)}px ${FONT}`;
  ctx.fillText(labelText, cx, cy + r * 0.34);
  ctx.fillStyle = warn ? PALETTE.red : PALETTE.paper;
  ctx.font = `800 ${Math.max(12, r * 0.44)}px ${FONT}`;
  ctx.fillText(valueText, cx, cy + r * 0.76);
  ctx.restore();
}

function drawInstrumentPanel(ctx, s, w, h) {
  const panelW = Math.min(720, w * 0.62);
  const panelH = Math.min(122, h * 0.17);
  const x = (w - panelW) / 2;
  const y = h - panelH - 8;
  ctx.save();
  ctx.shadowColor = 'rgba(8,14,20,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = -4;
  pill(ctx, x, y, panelW, panelH, PALETTE.panel);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, panelW, panelH, 12); ctx.stroke();
  // Screws in the corners, because panels have screws.
  ctx.fillStyle = '#5a6771';
  for (const [sx, sy] of [[x + 12, y + 12], [x + panelW - 12, y + 12],
    [x + 12, y + panelH - 12], [x + panelW - 12, y + panelH - 12]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  }

  const altFt = Math.round(s.altitude * 3.281);
  const speedKt = Math.round(s.speed * 1.944);
  const gauges = [
    ['ALT FT', altFt.toLocaleString('en-GB'), s.altitude / 700, PALETTE.cyan, false],
    ['SPD KT', String(speedKt), s.speed / 95, PALETTE.amber, s.stallWarning],
    ['HDG', `${String(Math.round(s.heading)).padStart(3, '0')}°`, s.heading / 360, PALETTE.paper, false],
    ['FUEL', `${Math.round(s.fuel)}%`, s.fuel / 100, s.fuel < 22 ? PALETTE.red : PALETTE.amber, s.fuel < 22],
    ['WATER', `${Math.round(s.water)}%`, s.water / 100, '#4db8e8', false],
  ];
  const r = panelH * 0.4;
  gauges.forEach((g, i) => {
    const cx = x + panelW * (0.11 + i * 0.195);
    drawGauge(ctx, cx, y + panelH * 0.46, r, g[0], g[1], g[2], g[3], g[4]);
  });
  ctx.restore();
}

function drawTopBar(ctx, s, w) {
  ctx.save();
  pill(ctx, 14, 12, w - 28, 56, 'rgba(23,32,42,0.78)');
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 25px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(TITLE, 32, 41);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 12.5px ${FONT}`;
  ctx.fillText(AIRCRAFT, 188, 42);

  const readouts = [
    ['ALT', `${Math.round(s.altitude * 3.281).toLocaleString('en-GB')} FT`],
    ['SPD', `${Math.round(s.speed * 1.944)} KT`],
    ['HDG', `${String(Math.round(s.heading)).padStart(3, '0')}°`],
    ['V/S', `${s.verticalSpeed >= 0 ? '+' : ''}${Math.round(s.verticalSpeed * 197)} FPM`],
  ];
  readouts.forEach(([labelText, value], i) => {
    const cx = w / 2 - 255 + i * 170;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,248,234,0.62)';
    ctx.font = `700 11.5px ${FONT}`;
    ctx.fillText(labelText, cx, 28);
    ctx.fillStyle = PALETTE.paper;
    ctx.font = `800 23px ${FONT}`;
    ctx.fillText(value, cx, 52);
  });

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,248,234,0.62)';
  ctx.font = `700 11.5px ${FONT}`;
  ctx.fillText('SCORE', w - 34, 28);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `800 23px ${FONT}`;
  ctx.fillText(s.score.toLocaleString('en-GB'), w - 34, 52);
  ctx.restore();
}

function drawObjective(ctx, s, w, cam, h) {
  const objective = currentObjective(s);
  ctx.save();
  ctx.font = `800 17px ${FONT}`;
  const textW = ctx.measureText(objective.label).width + 44;
  pill(ctx, (w - textW) / 2, 80, textW, 36, 'rgba(184,69,46,0.88)');
  ctx.fillStyle = PALETTE.paper;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(objective.label, w / 2, 99);

  // Fires remaining, as three lamps.
  s.fires.forEach((fire, i) => {
    const cx = w / 2 - 34 + i * 34;
    ctx.fillStyle = fire.burning ? PALETTE.red : PALETTE.cyan;
    ctx.beginPath(); ctx.arc(cx, 134, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(23,32,42,0.9)';
    ctx.font = `800 10px ${FONT}`;
    ctx.fillText(fire.burning ? 'F' : '✓', cx, 135);
  });

  // Edge arrow toward the objective when it is off the glass.
  if (!objective.sea && cam) {
    const p = cam.project(objective.x, objective.y, objective.altitude);
    const dist = Math.hypot(objective.x - s.x, objective.y - s.y);
    const bearing = (Math.atan2(objective.x - s.x, objective.y - s.y) * 180) / Math.PI;
    const rel = angleDelta((bearing + 360) % 360, s.heading);
    if (!p || p.x < 60 || p.x > w - 60 || p.y < 130 || p.y > h - 170) {
      const ax = w / 2 + Math.sin((rel * Math.PI) / 180) * (w / 2 - 110);
      const ay = h * 0.42 - Math.cos((rel * Math.PI) / 180) * h * 0.2;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate((rel * Math.PI) / 180);
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = PALETTE.paper;
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${(dist / 1000).toFixed(1)} KM`, ax, ay + 34);
    }
  }
  ctx.restore();
}

function drawMessage(ctx, s, w, h) {
  const warnings = [];
  if (s.stallWarning && s.phase === 'flying') warnings.push('STALL — NOSE DOWN, POWER ON');
  if (s.fuel < 18 && s.phase === 'flying') warnings.push('LOW FUEL');
  if (s.damage > 55 && s.phase === 'flying') warnings.push('AIRFRAME HURTING');
  ctx.save();
  ctx.textAlign = 'center';
  if (warnings.length && Math.floor(s.time * 2.4) % 2 === 0) {
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = PALETTE.red;
    ctx.fillText(warnings[0], w / 2, h * 0.24);
  }
  if (s.message && s.time < s.messageUntil) {
    ctx.font = `800 20px ${FONT}`;
    const textW = ctx.measureText(s.message).width + 40;
    pill(ctx, (w - textW) / 2, h * 0.27, textW, 40, 'rgba(23,32,42,0.82)');
    ctx.fillStyle = PALETTE.amber;
    ctx.textBaseline = 'middle';
    ctx.fillText(s.message, w / 2, h * 0.27 + 21);
  }
  ctx.restore();
}

function drawControlsHint(ctx, w, h) {
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  pill(ctx, 14, h - 86, 252, 72, 'rgba(23,32,42,0.66)');
  ctx.fillStyle = 'rgba(255,248,234,0.92)';
  ctx.fillText('← → bank · ↑ ↓ climb / descend', 28, h - 64);
  ctx.fillText('W/S throttle · SPACE scoop / drop', 28, h - 42);
  ctx.fillText('Mouse steers · P pause · M sound', 28, h - 20);
  ctx.textAlign = 'right';
  pill(ctx, w - 232, h - 52, 218, 38, 'rgba(23,32,42,0.66)');
  ctx.fillStyle = 'rgba(255,248,234,0.92)';
  ctx.fillText('WIND NW 14 KT · GUSTING', w - 28, h - 32);
  ctx.restore();
}

export function drawHud(ctx, s, w, h, cam) {
  drawTopBar(ctx, s, w);
  if (s.phase === 'flying') drawObjective(ctx, s, w, cam, h);
  drawMessage(ctx, s, w, h);
  drawInstrumentPanel(ctx, s, w, h);
  if (s.phase === 'flying') drawControlsHint(ctx, w, h);
}

export function drawTitle(ctx, s, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,26,38,0.42)';
  ctx.fillRect(0, 0, w, h);
  const panelW = Math.min(560, w * 0.46);
  const x = 54, y = h * 0.145;
  pill(ctx, x, y, panelW, h * 0.68, 'rgba(23,32,42,0.88)');
  ctx.strokeStyle = 'rgba(255,182,61,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, panelW, h * 0.68, 14); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(SUBTITLE.toUpperCase(), x + 34, y + 48);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 ${Math.min(76, panelW * 0.145)}px ${FONT}`;
  ctx.fillText(TITLE, x + 32, y + 122);
  ctx.font = `500 18.5px ${FONT}`;
  ctx.fillStyle = 'rgba(255,248,234,0.92)';
  const lines = [
    'Three fire fronts are closing on the harbour.',
    'You are the water bomber. Survey the island,',
    'skim the sea to fill the tank, drop on each',
    'fire, then land on runway 09 in the crosswind.',
    '',
    'A full tank is heavy. Skimming fast tears at',
    'the pontoons. The fuel gauge does not care',
    'how the sortie is going.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 34, y + 166 + i * 27));

  const controlsY = y + h * 0.68 - 102;
  ctx.font = `700 15.5px ${FONT}`;
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('← →  bank      ↑ ↓  climb / descend      W / S  throttle', x + 34, controlsY);
  ctx.fillText('SPACE  hold to scoop, press to drop      mouse steers', x + 34, controlsY + 28);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', x + 34, controlsY + 68);
  ctx.restore();
}

export function drawDebrief(ctx, s, w, h) {
  ctx.save();
  ctx.fillStyle = s.phase === 'won' ? 'rgba(16,42,44,0.45)' : 'rgba(44,20,16,0.5)';
  ctx.fillRect(0, 0, w, h);
  const panelW = Math.min(620, w * 0.56);
  const panelH = 380;
  const x = (w - panelW) / 2, y = (h - panelH) / 2 - 30;
  pill(ctx, x, y, panelW, panelH, 'rgba(23,32,42,0.92)');
  ctx.strokeStyle = s.phase === 'won' ? PALETTE.cyan : PALETTE.red;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, panelW, panelH, 14); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = s.phase === 'won' ? PALETTE.cyan : PALETTE.red;
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText(s.phase === 'won' ? 'HARBOUR SAVED' : 'SORTIE LOST', w / 2, y + 74);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(s.phase === 'won' ? s.landingGrade : s.endReason, w / 2, y + 116);

  const out = s.fires.filter((f) => !f.burning).length;
  const rows = [
    ['Fires put out', `${out} / 3`],
    ['Survey rings', `${Math.min(2, s.ringIndex)} / 2`],
    ['Fuel left', `${Math.round(s.fuel)}%`],
    ['Airframe damage', `${Math.round(s.damage)}%`],
    ['Sortie time', `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`],
  ];
  ctx.font = `600 18px ${FONT}`;
  rows.forEach(([k, v], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,248,234,0.75)';
    ctx.fillText(k, x + 70, y + 168 + i * 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText(v, x + panelW - 70, y + 168 + i * 34);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(`SCORE ${Math.max(0, s.score).toLocaleString('en-GB')}`, w / 2, y + panelH - 58);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText('PRESS R TO FLY AGAIN', w / 2, y + panelH - 26);
  ctx.restore();
}

export function drawPaused(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,26,38,0.5)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 42px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', w / 2, h / 2);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('Press P to keep flying', w / 2, h / 2 + 38);
  ctx.restore();
}
