// The garage: pick one of four cars (each turning on a stand beside its strengths) and one of three
// circuits (each shown by its outline), then go racing.

import { CARS } from '../cars/carCatalog.js';
import { buildCarMesh } from '../cars/carBodyMesh.js';
import { CIRCUITS } from '../track/circuits.js';
import { buildTrack } from '../track/buildTrack.js';
import { createCamera, orbitPoint } from '../render/camera.js';
import { paintCar } from '../render/drawCars.js';

const FONT = '"Liberation Sans", Arial, sans-serif';
const CAR_CARD = { x: 32, y: 84, wide: 292, tall: 356, gap: 16 };
const TRACK_CARD = { x: 32, y: 492, wide: 394, tall: 236, gap: 17 };
const BAR_NAMES = [['speed', 'TOP SPEED'], ['grip', 'GRIP'], ['brakes', 'BRAKES'], ['drift', 'DRIFT']];

let showroom = null;

function prepareShowroom() {
  showroom = {
    cars: CARS.map((spec) => ({
      spec, mesh: buildCarMesh(spec.id, spec.paint, spec.accent), x: 0, z: 0, heading: 0, slip: 0, yawRate: 0, speed: 0,
      controls: { brake: 0, throttle: 0 }, paint: spec.paint, place: 0, name: spec.name,
    })),
    tracks: CIRCUITS.map((circuit) => buildTrack(circuit)),
    camera: createCamera(1280, 800),
  };
}

function label(ctx, value, x, y, size, color = '#ffffff', align = 'left', style = 'bold') {
  ctx.font = `${style} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function card(ctx, x, y, wide, tall, chosen, accent) {
  ctx.fillStyle = chosen ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.roundRect(x, y, wide, tall, 14);
  ctx.fill();
  ctx.lineWidth = chosen ? 4 : 1.5;
  ctx.strokeStyle = chosen ? accent : 'rgba(255,255,255,0.18)';
  ctx.stroke();
}

function wrapLines(ctx, value, maxWide) {
  const lines = [];
  let line = '';
  for (const word of value.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWide && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  lines.push(line);
  return lines;
}

function paintCarCard(ctx, index, chosen, clock) {
  const car = showroom.cars[index];
  const spec = car.spec;
  const x = CAR_CARD.x + index * (CAR_CARD.wide + CAR_CARD.gap);
  const { y, wide, tall } = CAR_CARD;
  card(ctx, x, y, wide, tall, chosen, spec.paint);

  // The stand: a lit disc with the car turning on it.
  const stand = ctx.createRadialGradient(x + wide / 2, y + 128, 10, x + wide / 2, y + 128, 150);
  stand.addColorStop(0, 'rgba(255,255,255,0.22)');
  stand.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = stand;
  ctx.fillRect(x + 4, y + 30, wide - 8, 160);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 2, y + 2, wide - 4, 180);
  ctx.clip();
  const turn = (chosen ? clock * 0.5 : 0) + 2.45 + index * 0.0;
  orbitPoint(showroom.camera, 0, 0, turn, 9.2, 2.1, 400, x + wide / 2, y + 104);
  paintCar(ctx, showroom.camera, car, { still: true });
  ctx.restore();

  label(ctx, spec.name, x + 18, y + 204, 27, '#ffffff', 'left', 'italic bold');
  label(ctx, spec.kind.toUpperCase(), x + 18, y + 223, 13, spec.paint === '#6d3fd6' ? '#b79cff' : spec.paint);
  BAR_NAMES.forEach(([key, name], row) => {
    const by = y + 238 + row * 18;
    label(ctx, name, x + 18, by + 10, 11.5, '#9aa3b5');
    for (let pip = 0; pip < 10; pip++) {
      ctx.fillStyle = pip < spec.bars[key] ? '#ffcf1a' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(x + 104 + pip * 17, by, 14, 11);
    }
  });
  ctx.font = `normal 13px ${FONT}`;
  wrapLines(ctx, spec.plays, wide - 36).forEach((line, row) => label(ctx, line, x + 18, y + 332 + row * 16, 13, '#dfe4ee', 'left', 'normal'));
}

function paintTrackCard(ctx, index, chosen) {
  const track = showroom.tracks[index];
  const circuit = track.circuit;
  const x = TRACK_CARD.x + index * (TRACK_CARD.wide + TRACK_CARD.gap);
  const { y, wide, tall } = TRACK_CARD;
  card(ctx, x, y, wide, tall, chosen, circuit.colors.kerbA);

  // A sky-and-ground swatch in the circuit's own colours, with its outline on top.
  const sky = ctx.createLinearGradient(0, y + 10, 0, y + 150);
  sky.addColorStop(0, circuit.colors.skyTop);
  sky.addColorStop(0.55, circuit.colors.skyLow);
  sky.addColorStop(0.56, circuit.colors.water);
  sky.addColorStop(1, circuit.colors.ground);
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, 160, tall - 20, 10);
  ctx.fill();
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const scale = 128 / Math.max(maxX - minX, maxZ - minZ);
  const mapX = (wx) => x + 90 + (wx - (minX + maxX) / 2) * scale;
  const mapY = (wz) => y + tall / 2 - (wz - (minZ + maxZ) / 2) * scale;
  ctx.beginPath();
  track.samples.forEach((s, i) => (i ? ctx.lineTo(mapX(s.x), mapY(s.z)) : ctx.moveTo(mapX(s.x), mapY(s.z))));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#23252e';
  ctx.lineWidth = 5;
  ctx.stroke();
  const line = track.samples[0];
  ctx.fillStyle = '#ffcf1a';
  ctx.beginPath();
  ctx.arc(mapX(line.x), mapY(line.z), 6, 0, Math.PI * 2);
  ctx.fill();

  label(ctx, circuit.name, x + 184, y + 46, 21, '#ffffff', 'left', 'italic bold');
  ctx.font = `normal 14px ${FONT}`;
  let row = 0;
  for (const line2 of wrapLines(ctx, circuit.tagline, wide - 200)) label(ctx, line2, x + 184, y + 72 + row++ * 18, 14, '#dfe4ee', 'left', 'normal');
  label(ctx, `${(track.length / 1000).toFixed(2)} KM`, x + 184, y + 132, 22, '#ffcf1a');
  label(ctx, `${track.corners.length} CORNERS  /  ${circuit.laps} LAPS`, x + 184, y + 156, 14, '#9aa3b5');
  ctx.font = `normal 13px ${FONT}`;
  wrapLines(ctx, circuit.character, wide - 200).forEach((text, i) => label(ctx, text, x + 184, y + 186 + i * 16, 13, '#39d98a', 'left', 'normal'));
}

/** Draws the garage. choice: { car: index, track: index }. */
export function paintGarage(ctx, choice, clock, width, height) {
  if (!showroom) prepareShowroom();
  const back = ctx.createLinearGradient(0, 0, width, height);
  back.addColorStop(0, '#141a2c');
  back.addColorStop(1, '#0b0d14');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, width, height);
  label(ctx, 'TIDEWATER GP', 32, 52, 34, '#ffffff', 'left', 'italic bold');
  label(ctx, 'GARAGE', 300, 52, 34, '#ffcf1a', 'left', 'italic bold');
  label(ctx, '1  CHOOSE YOUR CAR  (LEFT / RIGHT)', width - 32, 50, 16, '#9aa3b5', 'right');
  CARS.forEach((_, index) => paintCarCard(ctx, index, index === choice.car, clock));
  label(ctx, '2  CHOOSE YOUR CIRCUIT  (UP / DOWN)', width - 32, 478, 16, '#9aa3b5', 'right');
  CIRCUITS.forEach((_, index) => paintTrackCard(ctx, index, index === choice.track));
  const blink = 0.65 + 0.35 * Math.sin(clock * 5);
  ctx.globalAlpha = blink;
  label(ctx, 'PRESS ENTER TO RACE', width / 2, height - 28, 26, '#ffffff', 'center', 'italic bold');
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Which card, if any, is under a point: { car } or { track }. */
export function garageCardAt(px, py) {
  for (let i = 0; i < CARS.length; i++) {
    const x = CAR_CARD.x + i * (CAR_CARD.wide + CAR_CARD.gap);
    if (px >= x && px <= x + CAR_CARD.wide && py >= CAR_CARD.y && py <= CAR_CARD.y + CAR_CARD.tall) return { car: i };
  }
  for (let i = 0; i < CIRCUITS.length; i++) {
    const x = TRACK_CARD.x + i * (TRACK_CARD.wide + TRACK_CARD.gap);
    if (px >= x && px <= x + TRACK_CARD.wide && py >= TRACK_CARD.y && py <= TRACK_CARD.y + TRACK_CARD.tall) return { track: i };
  }
  return null;
}
