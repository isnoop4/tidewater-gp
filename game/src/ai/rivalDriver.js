// Rival drivers: each one follows the racing line, brakes for corners by its own car's corner speeds,
// pulls out to pass slower traffic and reacts to the start lights with its own reaction time.

import { sampleAt } from '../track/buildTrack.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createRivalMind(random) {
  const homeLane = random.range(-2.2, 2.2);
  return { homeLane, lane: homeLane, laneGoal: homeLane, reaction: random.range(0.12, 0.42), nerve: random.range(0.94, 1.0) };
}

function gapAlongLap(track, from, to) {
  let gap = to.distance - from.distance;
  if (gap > track.length / 2) gap -= track.length;
  if (gap < -track.length / 2) gap += track.length;
  return gap;
}

function chooseLane(car, mind, track, cars, lineOffset, dt) {
  let blocked = null;
  let nearest = Infinity;
  for (const other of cars) {
    if (other === car) continue;
    const gap = gapAlongLap(track, car, other);
    if (gap > 0.5 && gap < 18 && gap < nearest && Math.abs(other.lateral - car.lateral) < 2.7 && other.speed < car.speed + 3) {
      blocked = other;
      nearest = gap;
    }
  }
  if (blocked) {
    const room = track.halfWidth - 1.7;
    const passLeft = blocked.lateral - 3.3;
    const passRight = blocked.lateral + 3.3;
    const goLeft = passLeft > -room && (passRight > room || Math.abs(passLeft - car.lateral) < Math.abs(passRight - car.lateral));
    mind.laneGoal = clamp(goLeft ? passLeft : passRight, -room, room) - lineOffset;
  } else {
    mind.laneGoal += (mind.homeLane - mind.laneGoal) * Math.min(1, 0.6 * dt);
  }
  mind.lane += clamp(mind.laneGoal - mind.lane, -4.5 * dt, 4.5 * dt);
  return { blocked, nearest };
}

/** The controls one rival wants this step. pace comes from the pack balance; goTime is seconds since lights out. */
export function driveRival(car, track, cars, pace, goTime, dt) {
  const mind = car.mind;
  if (goTime < mind.reaction) return { throttle: 0, brake: 1, steer: 0, handbrake: false };

  const speed = Math.max(0, car.speed);
  const reach = (7 + speed * 0.42) / track.spacing;
  const target = sampleAt(track, car.sampleIndex + reach);
  const lineOffset = target.line * 0.85;
  const traffic = chooseLane(car, mind, track, cars, lineOffset, dt);
  const room = track.halfWidth - 1.5;
  const offset = clamp(lineOffset + mind.lane, -room, room);
  const aimX = target.x + target.nx * offset;
  const aimZ = target.z + target.nz * offset;

  let turn = Math.atan2(aimZ - car.z, aimX - car.x) - car.heading;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  const steer = clamp(-turn * 3.4, -1, 1);

  const here = (car.sampleIndex + 2) % track.count;
  let limit = car.profile.limit[here] * car.skill * mind.nerve * Math.min(pace, 1.03);
  if (traffic.blocked && traffic.nearest < 7) limit = Math.min(limit, traffic.blocked.speed + 1);

  let throttle = 0;
  let brake = 0;
  if (speed > limit + 0.8) brake = clamp((speed - limit) / 4, 0.25, 1);
  else throttle = speed > limit - 0.6 ? 0.35 : 1;
  if (car.surface === 'grass' && Math.abs(turn) > 0.5) throttle = Math.min(throttle, 0.5);
  // Sideways after a knock: no more than part throttle until the car points down the road again.
  if (Math.abs(car.slip) > 9) throttle = Math.min(throttle, 0.6);
  return { throttle, brake, steer, handbrake: false };
}
