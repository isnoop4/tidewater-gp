// The results board after the flag: the finishing order with gaps and best laps, and the player's own race in numbers.

import { formatLapTime, formatGap, placeLabel, fastestLapHolder } from '../race/lapTiming.js';
import { classify } from '../race/raceSession.js';

const FONT = '"Liberation Sans", Arial, sans-serif';

function label(ctx, value, x, y, size, color = '#ffffff', align = 'left', style = 'bold') {
  ctx.font = `${style} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

export function paintResults(ctx, race, clock, width, height) {
  const rows = classify(race);
  const wide = 560;
  const x = width - wide - 36;
  const tall = 150 + rows.length * 44 + 120;
  const y = Math.round((height - tall) / 2);
  ctx.fillStyle = 'rgba(10,12,18,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, wide, tall, 16);
  ctx.fill();
  for (let column = 0; column * 16 < wide - 32; column++) {
    ctx.fillStyle = column % 2 ? '#ffffff' : '#12141a';
    ctx.fillRect(x + 16 + column * 16, y + 14, 16, 10);
    ctx.fillStyle = column % 2 ? '#12141a' : '#ffffff';
    ctx.fillRect(x + 16 + column * 16, y + 24, 16, 10);
  }
  const player = race.player;
  label(ctx, `YOU FINISHED ${placeLabel(player.place)}`, x + 28, y + 84, 40, player.place === 1 ? '#ffcf1a' : '#ffffff', 'left', 'italic bold');
  label(ctx, `${race.circuit.name}  /  ${race.totalLaps} LAPS`, x + 28, y + 112, 16, '#9aa3b5');
  label(ctx, 'TIME', x + wide - 150, y + 138, 13, '#9aa3b5', 'right');
  label(ctx, 'BEST LAP', x + wide - 28, y + 138, 13, '#9aa3b5', 'right');

  const winner = rows[0].time;
  const fastest = fastestLapHolder(race.cars);
  rows.forEach((row, index) => {
    const ry = y + 150 + index * 44;
    if (row.car.isPlayer) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 14, ry, wide - 28, 40);
    }
    label(ctx, String(index + 1), x + 30, ry + 28, 24, '#ffffff', 'left', 'italic bold');
    ctx.fillStyle = row.car.paint;
    ctx.fillRect(x + 62, ry + 7, 9, 26);
    label(ctx, row.car.name, x + 84, ry + 21, 19, row.car.isPlayer ? '#ffcf1a' : '#ffffff');
    label(ctx, row.car.spec.name, x + 84, ry + 36, 11.5, '#9aa3b5', 'left', 'normal');
    label(ctx, index === 0 ? formatLapTime(row.time) : formatGap(row.time - winner), x + wide - 150, ry + 28, 20, '#ffffff', 'right', 'normal');
    // The fastest lap of the race is shown in purple, as on a timing screen.
    label(ctx, formatLapTime(row.bestLap), x + wide - 28, ry + 28, 20, row.car === fastest ? '#c58bff' : '#39d98a', 'right', row.car === fastest ? 'bold' : 'normal');
  });

  const sy = y + 150 + rows.length * 44 + 30;
  const stats = [
    ['TOP SPEED', `${Math.round(race.stats.topSpeed)} KM/H`], ['PASSES', String(race.stats.overtakes)],
    ['DRIFTED', `${Math.round(race.stats.driftMetres)} M`], ['CLEAN CORNERS', String(race.coach.cleanCorners)],
  ];
  stats.forEach(([name, value], i) => {
    label(ctx, name, x + 28 + i * 134, sy, 12, '#9aa3b5');
    label(ctx, value, x + 28 + i * 134, sy + 26, 21, '#ffffff', 'left', 'italic bold');
  });
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 5);
  label(ctx, 'ENTER: GARAGE     R: RACE AGAIN', x + wide / 2, sy + 68, 19, '#ffffff', 'center');
  ctx.globalAlpha = 1;
}
