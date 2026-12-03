// The driver's display, kept to the corners so the road stays clear: place and lap counter top left,
// timing tower top right, track map bottom left, speed, gear and revs bottom right, and short calls
// (launch, corner verdicts, sector times, the start lights) along the top centre.

import { formatLapTime, formatGap, gapToLeader, placeLabel } from '../race/lapTiming.js';
import { speedInKmh, gearAndRevs } from '../physics/carPhysics.js';
import { LIGHT_COUNT, PERFECT_REVS } from '../race/startLights.js';

const FONT = '"Liberation Sans", Arial, sans-serif';
const PANEL = 'rgba(12,14,20,0.78)';
const TONES = { good: '#39d98a', bad: '#ff5a47', plain: '#ffffff' };

function panel(ctx, x, y, wide, tall, radius = 10) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, wide, tall, radius);
  ctx.fill();
}

function text(ctx, value, x, y, size, color = '#ffffff', align = 'left', style = 'bold') {
  ctx.font = `${style} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function paintPlaceAndLap(ctx, race) {
  const { player } = race;
  panel(ctx, 20, 20, 292, 132);
  text(ctx, String(player.place), 38, 104, 92, '#ffffff', 'left', 'italic bold');
  text(ctx, placeLabel(player.place).slice(-2), 96, 62, 26, '#ffcf1a');
  text(ctx, `/ ${race.cars.length}`, 96, 100, 26, '#9aa3b5');
  const lap = Math.min(race.totalLaps, Math.max(1, player.lap + 1));
  text(ctx, 'LAP', 176, 52, 18, '#9aa3b5');
  text(ctx, `${lap}/${race.totalLaps}`, 174, 100, 50, '#ffffff', 'left', 'italic bold');
  const running = race.phase === 'grid' ? 0 : race.raceTime - player.lapStart;
  text(ctx, `TIME ${formatLapTime(player.finished ? player.lapTimes.at(-1) : running)}`, 38, 138, 18, '#ffffff');
  text(ctx, `BEST ${formatLapTime(player.bestLap)}`, 176, 138, 18, '#39d98a');
}

function paintTimingTower(ctx, race, width) {
  const rows = race.order;
  const x = width - 248;
  panel(ctx, x, 20, 228, 34 + rows.length * 28);
  text(ctx, race.circuit.name, x + 14, 43, 15, '#ffcf1a');
  const leader = rows[0];
  rows.forEach((car, index) => {
    const y = 54 + index * 28;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + 4, y, 220, 26);
    }
    text(ctx, String(index + 1), x + 14, y + 19, 17, '#ffffff');
    ctx.fillStyle = car.paint;
    ctx.fillRect(x + 34, y + 4, 7, 18);
    text(ctx, car.name, x + 50, y + 19, 17, car.isPlayer ? '#ffcf1a' : '#ffffff');
    const gap = index === 0 ? 'LEADER' : formatGap(gapToLeader(car, leader));
    text(ctx, gap, x + 216, y + 19, 15, '#c8cedb', 'right', 'normal');
  });
}

function paintTrackMap(ctx, race, height) {
  const { track } = race;
  const size = 196;
  const x = 20;
  const y = height - size - 20;
  panel(ctx, x, y, size, size);
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const scale = (size - 44) / Math.max(maxX - minX, maxZ - minZ);
  const mapX = (wx) => x + size / 2 + (wx - (minX + maxX) / 2) * scale;
  const mapY = (wz) => y + size / 2 + 8 - (wz - (minZ + maxZ) / 2) * scale;
  ctx.beginPath();
  track.samples.forEach((s, i) => (i ? ctx.lineTo(mapX(s.x), mapY(s.z)) : ctx.moveTo(mapX(s.x), mapY(s.z))));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#2a2d36';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const line = track.samples[0];
  ctx.strokeStyle = '#ffcf1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(line.x - line.nx * 16), mapY(line.z - line.nz * 16));
  ctx.lineTo(mapX(line.x + line.nx * 16), mapY(line.z + line.nz * 16));
  ctx.stroke();
  for (const car of [...race.cars].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer))) {
    ctx.beginPath();
    ctx.arc(mapX(car.x), mapY(car.z), car.isPlayer ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = car.paint;
    ctx.fill();
    ctx.strokeStyle = car.isPlayer ? '#ffffff' : '#0c0e14';
    ctx.lineWidth = car.isPlayer ? 2.5 : 1.2;
    ctx.stroke();
  }
  text(ctx, 'TRACK MAP', x + 12, y + 22, 13, '#9aa3b5');
}

function paintSpeedAndRevs(ctx, race, width, height) {
  const { player } = race;
  const x = width - 290;
  const y = height - 150;
  panel(ctx, x, y, 270, 130);
  const dash = race.phase === 'grid' ? { gear: 'N', revs: player.revs } : gearAndRevs(player);
  text(ctx, String(Math.round(speedInKmh(player))), x + 150, y + 82, 78, '#ffffff', 'right', 'italic bold');
  text(ctx, 'KM/H', x + 156, y + 82, 16, '#9aa3b5');
  text(ctx, dash.gear, x + 252, y + 60, 50, '#ffcf1a', 'right', 'italic bold');
  text(ctx, 'GEAR', x + 252, y + 82, 13, '#9aa3b5', 'right');
  const bars = 18;
  for (let i = 0; i < bars; i++) {
    const on = i / bars < dash.revs;
    ctx.fillStyle = !on ? 'rgba(255,255,255,0.14)' : i >= bars - 3 ? '#ff5a47' : i >= bars - 7 ? '#ffcf1a' : '#39d98a';
    ctx.fillRect(x + 16 + i * 13.4, y + 96, 10.4, 18 + (i / bars) * 0);
  }
  if (player.boost > 0) text(ctx, 'EXIT BOOST', x + 16, y - 10, 20, '#ffcf1a', 'left', 'italic bold');
  else if (player.draft > 0.25) text(ctx, 'SLIPSTREAM', x + 16, y - 10, 20, '#7fd4ff', 'left', 'italic bold');
  if (player.controls.brake > 0 && player.speed > 2) text(ctx, 'BRAKE', x + 254, y - 10, 20, '#ff5a47', 'right', 'italic bold');
}

function paintStartLightsRow(ctx, race, width) {
  const lights = race.lights;
  const lamp = 46;
  const wide = LIGHT_COUNT * (lamp + 14) + 14;
  const x = width / 2 - wide / 2;
  panel(ctx, x, 20, wide, lamp + 28, 14);
  for (let i = 0; i < LIGHT_COUNT; i++) {
    const cx = x + 14 + lamp / 2 + i * (lamp + 14);
    const on = i < lights.lit;
    ctx.beginPath();
    ctx.arc(cx, 20 + 14 + lamp / 2, lamp / 2, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#ff3a24' : '#3a1513';
    if (on) {
      ctx.shadowColor = '#ff3a24';
      ctx.shadowBlur = 22;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function paintLaunchBar(ctx, race, width, height) {
  const wide = 420;
  const x = width / 2 - wide / 2;
  const y = height - 92;
  panel(ctx, x - 16, y - 34, wide + 32, 84);
  text(ctx, 'HOLD THE REVS IN THE GREEN FOR A PERFECT LAUNCH', width / 2, y - 12, 14, '#ffffff', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y, wide, 22);
  ctx.fillStyle = 'rgba(57,217,138,0.75)';
  ctx.fillRect(x + wide * PERFECT_REVS.low, y, wide * (PERFECT_REVS.high - PERFECT_REVS.low), 22);
  ctx.fillStyle = 'rgba(255,90,71,0.7)';
  ctx.fillRect(x + wide * PERFECT_REVS.high, y, wide * (1 - PERFECT_REVS.high), 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + wide * race.player.revs - 3, y - 5, 6, 32);
  text(ctx, 'W / UP = THROTTLE', width / 2, y + 42, 13, '#9aa3b5', 'center');
}

function paintCalls(ctx, race, width) {
  let y = 64;
  if (race.banner) {
    const fade = Math.min(1, (race.banner.seconds - race.banner.age) * 3, race.banner.age * 8 + 0.2);
    ctx.globalAlpha = fade;
    // Long calls shrink to stay between the corner panels.
    let size = 34;
    ctx.font = `italic bold ${size}px ${FONT}`;
    const natural = ctx.measureText(race.banner.text).width;
    if (natural > 600) size = Math.floor((34 * 600) / natural);
    ctx.font = `italic bold ${size}px ${FONT}`;
    const wide = ctx.measureText(race.banner.text).width + 48;
    // A solid backing: the call must stay readable over a gantry or a grandstand behind it.
    ctx.fillStyle = '#12151d';
    ctx.beginPath();
    ctx.roundRect(width / 2 - wide / 2, 24, wide, 54, 8);
    ctx.fill();
    ctx.fillStyle = TONES[race.banner.tone];
    ctx.fillRect(width / 2 - wide / 2, 24, 8, 54);
    text(ctx, race.banner.text, width / 2 + 4, 51 + size * 0.35, size, TONES[race.banner.tone], 'center', 'italic bold');
    ctx.globalAlpha = 1;
    y = 118;
  }
  if (race.sectorNote) {
    const note = race.sectorNote;
    const faster = note.delta <= 0;
    const label = note.first ? `SECTOR ${note.sector}  ${note.time.toFixed(2)}` : `SECTOR ${note.sector}  ${faster ? '-' : '+'}${Math.abs(note.delta).toFixed(2)}`;
    ctx.font = `bold 20px ${FONT}`;
    const wide = ctx.measureText(label).width + 28;
    panel(ctx, width / 2 - wide / 2, y - 26, wide, 36, 6);
    text(ctx, label, width / 2, y, 20, note.first ? '#ffffff' : faster ? '#39d98a' : '#ffcf1a', 'center');
  }
  if (race.wrongWay > 1) {
    panel(ctx, width / 2 - 150, 150, 300, 50, 8);
    text(ctx, 'WRONG WAY', width / 2, 186, 32, '#ff5a47', 'center', 'italic bold');
  }
  // A running count while the car is sliding through a corner: a long enough drift pays an exit boost.
  const coach = race.coach;
  if (!race.banner && coach.corner && coach.drifted > 3 && race.phase === 'racing') {
    const call = `DRIFT ${Math.round(coach.drifted)} m`;
    ctx.font = `italic bold 34px ${FONT}`;
    const wide = ctx.measureText(call).width + 150;
    panel(ctx, width / 2 - wide / 2, 24, wide, 54, 8);
    ctx.fillStyle = '#ffcf1a';
    ctx.fillRect(width / 2 - wide / 2, 24, 8, 54);
    text(ctx, call, width / 2 - wide / 2 + 26, 63, 34, '#ffcf1a', 'left', 'italic bold');
    const goal = Math.min(1, coach.drifted / 18);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(width / 2 + wide / 2 - 112, 44, 92, 14);
    ctx.fillStyle = goal >= 1 ? '#39d98a' : '#ffcf1a';
    ctx.fillRect(width / 2 + wide / 2 - 112, 44, 92 * goal, 14);
  }
}

/** Draws the whole display for one frame. With the results board up, only the place, lap and map stay. */
export function paintHud(ctx, race, width, height, resultsShowing = false) {
  paintPlaceAndLap(ctx, race);
  paintTrackMap(ctx, race, height);
  if (resultsShowing) return;
  paintTimingTower(ctx, race, width);
  paintSpeedAndRevs(ctx, race, width, height);
  if (race.phase === 'grid') {
    paintStartLightsRow(ctx, race, width);
    if (!race.selfDriving) paintLaunchBar(ctx, race, width, height);
  } else {
    paintCalls(ctx, race, width);
    if (race.phase === 'racing' && race.raceTime < 7 && !race.selfDriving) {
      text(ctx, 'STEER A/D   BRAKE S   HANDBRAKE SPACE   RESET R', width / 2, height - 22, 14, 'rgba(255,255,255,0.8)', 'center');
    }
  }
}
