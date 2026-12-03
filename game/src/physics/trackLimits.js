// Track limits: finds where a car is on the track, what it is driving on (road, kerb or grass) and
// scrapes it along the wall when it runs out of run-off.

import { locateOnTrack } from '../track/buildTrack.js';

const KERB_WIDTH = 1.5;
const KERBED_BEND = 0.0045; // the same bends the painter gives kerbs to

/** Updates the car's place on the track; returns 'scrape' when it hit the wall this step, else null. */
export function keepCarOnTrack(car, track) {
  const spot = locateOnTrack(track, car.x, car.z, car.sampleIndex);
  const sample = spot.sample;
  car.sampleIndex = spot.index;
  car.lateral = spot.lateral;
  car.distance = sample.distance + spot.along;

  const offset = Math.abs(spot.lateral);
  if (offset <= track.halfWidth) car.surface = 'road';
  else if (offset <= track.halfWidth + KERB_WIDTH && Math.abs(sample.wideCurvature) > KERBED_BEND) car.surface = 'kerb';
  else car.surface = 'grass';

  const halfCar = car.mesh.footprint.width / 2;
  const limit = (spot.lateral > 0 ? sample.wallRight : sample.wallLeft) - halfCar;
  if (offset <= limit) return null;

  // Push the car back inside the wall and take the sideways part of its speed away.
  const side = Math.sign(spot.lateral);
  const over = offset - limit;
  car.x -= sample.nx * side * over;
  car.z -= sample.nz * side * over;
  const into = (car.vx * sample.nx + car.vz * sample.nz) * side;
  if (into > 0) {
    car.vx -= sample.nx * side * into * 1.25;
    car.vz -= sample.nz * side * into * 1.25;
    const scrub = Math.max(0.55, 1 - into * 0.035);
    car.vx *= scrub;
    car.vz *= scrub;
  }
  // The wall straightens the car out along the track.
  let twist = sample.heading - car.heading;
  while (twist > Math.PI) twist -= 2 * Math.PI;
  while (twist < -Math.PI) twist += 2 * Math.PI;
  if (Math.abs(twist) < Math.PI / 2) car.heading += twist * 0.12;
  car.vx *= 0.992;
  car.vz *= 0.992;
  car.scrape = 0.25;
  return 'scrape';
}

export function wallSideOf(car) {
  return Math.sign(car.lateral) || 1;
}
