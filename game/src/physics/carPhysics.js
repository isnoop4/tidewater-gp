// Car physics: tyres that hold up to a grip limit and slide past it, brakes, engine power that fades
// toward top speed, and a handbrake that breaks the rear loose. One step moves one car.

export function createCarState(spec, mesh, driver) {
  return {
    spec,
    mesh,
    name: driver.name,
    paint: driver.paint,
    isPlayer: Boolean(driver.isPlayer),
    skill: driver.skill ?? 1,
    x: 0, z: 0, heading: 0,
    vx: 0, vz: 0, yawRate: 0,
    speed: 0, // forward speed, m/s
    slip: 0, // sideways speed, m/s: the size of a slide
    controls: { throttle: 0, brake: 0, steer: 0, handbrake: false },
    sampleIndex: 0, lateral: 0, surface: 'road',
    boost: 0, draft: 0, pace: 1, engineCut: 0, launch: 1, revs: 0,
    scrape: 0, bump: 0,
    lap: 0, distance: 0, raceDistance: 0, passedHalfway: false, finished: false, finishTime: 0,
    lapTimes: [], lapStart: 0, bestLap: 0, place: 1,
  };
}

export function placeCar(car, x, z, heading) {
  car.x = x;
  car.z = z;
  car.heading = heading;
  car.vx = 0;
  car.vz = 0;
  car.yawRate = 0;
  car.speed = 0;
  car.slip = 0;
}

function steerCar(car, controls, speed, forward, dt) {
  const spec = car.spec;
  const lockRate = spec.steering * (controls.handbrake ? 1.3 : 1);
  // Above walking pace the front tyres can only ask for a little more than the grip limit:
  // arrive too fast and the car cannot make the corner, so braking early is the only way round.
  const gripRate = (spec.grip * 1.17) / Math.max(speed, 4);
  const rollIn = Math.min(1, speed / 5);
  const direction = forward < -0.5 ? -1 : 1;
  const wanted = -controls.steer * Math.min(lockRate, gripRate) * rollIn * direction;
  car.yawRate += (wanted - car.yawRate) * Math.min(1, 9 * dt);
  car.heading += car.yawRate * dt;
}

function tyreGrip(car, controls) {
  let grip = car.spec.grip;
  if (car.surface === 'grass') grip *= 0.58;
  if (controls.handbrake) grip *= car.spec.slide;
  return grip;
}

function driveAndBrake(car, controls, forward, dt) {
  const spec = car.spec;
  const offRoad = car.surface === 'grass';
  // pace is the pack balance's few percent; draft is the tow from the car ahead.
  let top = spec.topSpeed * car.pace * (offRoad ? 0.5 : 1) * (1 + 0.06 * car.draft);
  let power = spec.power * car.launch;
  if (car.boost > 0) {
    top += 4;
    power *= 1.3;
  }
  if (car.engineCut > 0) power = 0;
  if (controls.throttle > 0 && forward < top) {
    forward += controls.throttle * power * Math.max(0.08, 1 - (forward / top) * (forward / top)) * dt;
  }
  if (forward > top) forward -= (forward - top) * 1.6 * dt;
  if (controls.brake > 0) {
    if (forward > 0.6) forward = Math.max(0, forward - controls.brake * spec.brakes * (offRoad ? 0.6 : 1) * dt);
    else forward = Math.max(-9, forward - 7 * dt); // reverse gear
  }
  if (controls.handbrake) forward -= Math.sign(forward) * Math.min(Math.abs(forward), 7 * dt);
  const coasting = controls.throttle > 0 ? 0.02 : 0.045;
  forward -= forward * coasting * dt + Math.sign(forward) * Math.min(Math.abs(forward), (controls.throttle > 0 ? 0 : 1.2) * dt);
  return forward;
}

/** Moves one car one step of dt seconds under its controls. */
export function stepCarPhysics(car, controls, dt) {
  car.controls = controls;
  const speed = Math.hypot(car.vx, car.vz);
  const forwardBefore = car.vx * Math.cos(car.heading) + car.vz * Math.sin(car.heading);
  steerCar(car, controls, speed, forwardBefore, dt);

  const fx = Math.cos(car.heading);
  const fz = Math.sin(car.heading);
  const rx = fz;
  const rz = -fx;
  let forward = car.vx * fx + car.vz * fz;
  let sideways = car.vx * rx + car.vz * rz;

  // The tyres take away sideways speed up to their grip limit; what is left is the slide.
  const bite = Math.min(Math.abs(sideways), tyreGrip(car, controls) * dt);
  sideways -= Math.sign(sideways) * bite;
  forward -= Math.sign(forward) * Math.min(Math.abs(forward), Math.abs(sideways) * 0.55 * dt);
  forward = driveAndBrake(car, controls, forward, dt);

  car.vx = fx * forward + rx * sideways;
  car.vz = fz * forward + rz * sideways;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.speed = forward;
  car.slip = sideways;

  car.boost = Math.max(0, car.boost - dt);
  car.engineCut = Math.max(0, car.engineCut - dt);
  car.scrape = Math.max(0, car.scrape - dt);
  car.bump = Math.max(0, car.bump - dt);
  car.launch += (1 - car.launch) * Math.min(1, 1.2 * dt);
}

export function isSliding(car) {
  return Math.abs(car.slip) > 2.4 && Math.abs(car.speed) > 6;
}

export function speedInKmh(car) {
  return Math.abs(car.speed) * 3.6;
}

const GEAR_COUNT = 6;

/** Which gear the car is in and how far up the rev range it is (0 to 1), for the dash and the engine note. */
export function gearAndRevs(car) {
  const share = Math.min(0.999, Math.abs(car.speed) / (car.spec.topSpeed + 4));
  const curve = Math.pow(share, 0.8) * GEAR_COUNT;
  const gear = Math.min(GEAR_COUNT, Math.floor(curve) + 1);
  const within = curve - Math.floor(curve);
  return { gear: car.speed < -0.5 ? 'R' : String(gear), revs: gear === 1 ? 0.2 + within * 0.8 : 0.45 + within * 0.55 };
}
