// Paints the world the cars drive on: sky, sun, hills and sea, then the ground, run-off, asphalt, kerbs,
// painted lines, grid boxes, the chequered start/finish line, brake markers and tyre marks.

import { fillWorldPolygon, traceWorldPolygon, projectPoint, sightOf } from './camera.js';

const VIEW_DISTANCE = 560;
const KERB_WIDTH = 1.5;

/** Works out, once per track, the ground points of every strip the painter needs. */
export function prepareTrackPaint(track) {
  const edge = (s, offset) => [s.x + s.nx * offset, s.z + s.nz * offset];
  const hw = track.halfWidth;
  return track.samples.map((s) => ({
    centre: [s.x, s.z],
    roadL: edge(s, -hw), roadR: edge(s, hw),
    lineL: edge(s, -hw + 0.45), lineR: edge(s, hw - 0.45),
    kerbL: edge(s, -hw - KERB_WIDTH), kerbR: edge(s, hw + KERB_WIDTH),
    wallL: edge(s, -s.wallLeft), wallR: edge(s, s.wallRight),
    dashL: edge(s, -0.18), dashR: edge(s, 0.18),
    outsideIsLeft: s.wideCurvature < 0,
    corner: s.corner ?? 0,
    kerbed: Math.abs(s.wideCurvature) > 0.0045, // every real bend gets kerbs, not only the numbered corners
  }));
}

function strip(a, b, keyLeft, keyRight) {
  const p = a[keyLeft];
  const q = a[keyRight];
  const r = b[keyRight];
  const s = b[keyLeft];
  return [p[0], 0, p[1], q[0], 0, q[1], r[0], 0, r[1], s[0], 0, s[1]];
}

export function paintSky(ctx, camera, colors, clock) {
  const { width, height, horizon } = camera;
  const sky = ctx.createLinearGradient(0, horizon - height * 0.75, 0, horizon);
  sky.addColorStop(0, colors.skyTop);
  sky.addColorStop(1, colors.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, Math.max(0, horizon) + 2);

  const acrossAt = (bearing) => {
    let rel = bearing - camera.yaw;
    while (rel > Math.PI) rel -= 2 * Math.PI;
    while (rel < -Math.PI) rel += 2 * Math.PI;
    return Math.abs(rel) < 1.35 ? camera.cx - Math.tan(rel) * camera.focal : null;
  };

  const sunX = acrossAt(0.9);
  if (sunX !== null) {
    const sunY = horizon - camera.focal * 0.2;
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, camera.focal * 0.34);
    glow.addColorStop(0, colors.sun);
    glow.addColorStop(0.16, colors.sun);
    glow.addColorStop(0.2, 'rgba(255,255,255,0.35)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - camera.focal * 0.4, sunY - camera.focal * 0.4, camera.focal * 0.8, camera.focal * 0.8);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 9; i++) {
    const x = acrossAt(i * 0.71 + 0.2 + clock * 0.004);
    if (x === null) continue;
    const y = horizon - camera.focal * (0.1 + ((i * 37) % 11) * 0.022);
    const size = camera.focal * (0.05 + ((i * 13) % 5) * 0.012);
    ctx.beginPath();
    ctx.ellipse(x, y, size * 1.9, size * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(x + size * 0.9, y - size * 0.25, size * 1.1, size * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(x - size * 0.8, y - size * 0.18, size * 0.9, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far hills: a ragged line of headlands that slides as the camera turns.
  ctx.fillStyle = colors.hill;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let px = 0; px <= width; px += 16) {
    const bearing = camera.yaw - Math.atan((px - camera.cx) / camera.focal);
    const rise = 0.016 + 0.014 * Math.sin(bearing * 3.1 + 1) + 0.011 * Math.sin(bearing * 7.3) + 0.006 * Math.sin(bearing * 17.7 + 2);
    ctx.lineTo(px, horizon - Math.max(0, rise) * camera.focal);
  }
  ctx.lineTo(width, horizon + 2);
  ctx.closePath();
  ctx.fill();
}

export function paintGround(ctx, camera, track) {
  const { colors } = track.circuit;
  const { width, height, horizon } = camera;
  const top = Math.max(0, horizon);
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, top, width, height - top);
  if (track.water.length) {
    const flat = [];
    for (const [x, z] of track.water) flat.push(x, 0, z);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, height - top);
    ctx.clip();
    if (traceWorldPolygon(ctx, camera, flat)) {
      const sea = ctx.createLinearGradient(0, top, 0, top + height * 0.3);
      sea.addColorStop(0, colors.waterFar);
      sea.addColorStop(1, colors.water);
      ctx.fillStyle = sea;
      ctx.fill();
    }
    ctx.restore();
  }
  const haze = ctx.createLinearGradient(0, top, 0, top + height * 0.11);
  haze.addColorStop(0, colors.haze);
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = haze;
  ctx.fillRect(0, top, width, height * 0.11);
  ctx.globalAlpha = 1;
}

function visibleRuns(camera, track, paint) {
  // Every sample that is in front of the camera, inside the view and close enough to matter.
  const seen = new Uint8Array(track.count);
  for (let i = 0; i < track.count; i++) {
    const c = paint[i].centre;
    seen[i] = sightOf(camera, c[0], c[1], 30, VIEW_DISTANCE) >= 0 ? 1 : 0;
  }
  return seen;
}

function paintChequeredLine(ctx, camera, track) {
  const s = track.samples[0];
  const columns = 12;
  const cell = (track.halfWidth * 2) / columns;
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < columns; column++) {
      const side = -track.halfWidth + column * cell;
      const along = (row - 1.5) * cell * 0.9;
      const corner = (da, ds) => [s.x + s.tx * (along + da) + s.nx * (side + ds), 0, s.z + s.tz * (along + da) + s.nz * (side + ds)];
      fillWorldPolygon(ctx, camera, [...corner(0, 0), ...corner(0, cell), ...corner(cell * 0.9, cell), ...corner(cell * 0.9, 0)], (row + column) % 2 ? '#f6f6f6' : '#15151a');
    }
  }
}

function paintGridBoxes(ctx, camera, slots) {
  ctx.lineWidth = 1;
  for (const slot of slots) {
    const s = slot.sample;
    const at = (along, side) => [slot.x + s.tx * along + s.nx * side, 0, slot.z + s.tz * along + s.nz * side];
    const bar = (a1, s1, a2, s2) => fillWorldPolygon(ctx, camera, [...at(a1, s1), ...at(a1, s2), ...at(a2, s2), ...at(a2, s1)], '#f1f1f1');
    bar(0, -1.35, 0.3, 1.35);
    bar(-2.2, -1.35, 0, -1.1);
    bar(-2.2, 1.1, 0, 1.35);
  }
}

function paintBrakeMarkers(ctx, camera, track, paint, brakingPoints) {
  for (const point of brakingPoints) {
    if (point.brakingMetres < 24) continue;
    // Three red bars across the road where braking for this corner has to start, thinning toward the corner.
    for (let bar = 0; bar < 3; bar++) {
      const index = (point.brakeIndex + bar * 2) % track.count;
      const s = track.samples[index];
      const p = paint[index];
      const thick = 1.5 - bar * 0.4;
      fillWorldPolygon(ctx, camera, [
        p.lineL[0], 0, p.lineL[1], p.lineR[0], 0, p.lineR[1],
        p.lineR[0] + s.tx * thick, 0, p.lineR[1] + s.tz * thick, p.lineL[0] + s.tx * thick, 0, p.lineL[1] + s.tz * thick,
      ], 'rgba(226,59,46,0.85)');
    }
  }
}

function paintSkidMarks(ctx, camera, skids) {
  ctx.lineCap = 'butt';
  for (const mark of skids) {
    const a = projectPoint(camera, mark.x1, 0, mark.z1);
    const b = projectPoint(camera, mark.x2, 0, mark.z2);
    if (!a || !b || a.depth > 220) continue;
    ctx.strokeStyle = `rgba(12,12,16,${mark.dark})`;
    ctx.lineWidth = Math.max(0.6, 0.3 * (a.scale + b.scale) * 0.5);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Paints everything that lies flat on the ground. scene: { track, paint, gridSlots, brakingPoints, skids }. */
export function paintTrack(ctx, camera, scene) {
  const { track, paint } = scene;
  const colors = track.circuit.colors;
  const count = track.count;
  const seen = visibleRuns(camera, track, paint);
  const next = (i) => (i + 1) % count;

  // Run-off between the road and the walls: striped grass, sand on the outside of corners.
  for (let i = 0; i < count; i += 2) {
    if (!seen[i] && !seen[next(i)]) continue;
    const a = paint[i];
    const b = paint[(i + 2) % count];
    const band = (i >> 2) % 2 ? colors.vergeA : colors.vergeB;
    fillWorldPolygon(ctx, camera, strip(a, b, 'wallL', 'roadL'), a.kerbed && a.outsideIsLeft ? colors.sand : band, true);
    fillWorldPolygon(ctx, camera, strip(a, b, 'roadR', 'wallR'), a.kerbed && !a.outsideIsLeft ? colors.sand : band, true);
  }
  // Asphalt in two tones so speed shows in the road itself.
  for (let i = 0; i < count; i += 2) {
    if (!seen[i] && !seen[next(i)]) continue;
    fillWorldPolygon(ctx, camera, strip(paint[i], paint[(i + 2) % count], 'roadL', 'roadR'), (i >> 2) % 2 ? colors.asphaltA : colors.asphaltB, true);
  }
  // Kerbs through the corners, white edge lines on the straights, centre dashes.
  for (let i = 0; i < count; i++) {
    if (!seen[i]) continue;
    const a = paint[i];
    const b = paint[next(i)];
    if (a.kerbed) {
      const kerb = i % 2 ? colors.kerbA : colors.kerbB;
      fillWorldPolygon(ctx, camera, strip(a, b, 'kerbL', 'lineL'), kerb);
      fillWorldPolygon(ctx, camera, strip(a, b, 'lineR', 'kerbR'), kerb);
    } else {
      fillWorldPolygon(ctx, camera, strip(a, b, 'roadL', 'lineL'), '#eeeeee');
      fillWorldPolygon(ctx, camera, strip(a, b, 'lineR', 'roadR'), '#eeeeee');
      if (i % 4 === 0) fillWorldPolygon(ctx, camera, strip(a, b, 'dashL', 'dashR'), 'rgba(255,255,255,0.75)');
    }
  }
  paintBrakeMarkers(ctx, camera, track, paint, scene.brakingPoints);
  paintGridBoxes(ctx, camera, scene.gridSlots);
  paintChequeredLine(ctx, camera, track);
  paintSkidMarks(ctx, camera, scene.skids);
}
