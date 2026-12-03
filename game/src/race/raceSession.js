// One race from the grid to the flag: builds the track and the six-car field, runs the start lights,
// steps every car, and turns what happens (launch, corners, laps, sectors, finish) into banners and sound cues.

import { buildTrack, pointOnTrack } from '../track/buildTrack.js';
import { buildSpeedProfile, findBrakingPoints } from '../track/cornerSpeeds.js';
import { carById, pickRivals } from '../cars/carCatalog.js';
import { buildCarMesh } from '../cars/carBodyMesh.js';
import { createCarState, placeCar, stepCarPhysics, isSliding } from '../physics/carPhysics.js';
import { keepCarOnTrack, wallSideOf } from '../physics/trackLimits.js';
import { resolveCarContacts } from '../physics/carContact.js';
import { createRivalMind, driveRival } from '../ai/rivalDriver.js';
import { packPaceFor, slipstreamFor } from '../ai/packBalance.js';
import { createStartLights, stepStartLights, judgeLaunch } from './startLights.js';
import { startTiming, updateLapTiming, rankField, formatLapTime, placeLabel } from './lapTiming.js';
import { createCornerCoach, watchCorner } from './cornerCoach.js';
import { createEffects, puffSmoke, throwSparks, laySkidMarks, stepEffects } from './smokeAndSparks.js';
import { createSeededRandom } from '../core/random.js';

const GRID_FIRST_ROW = 9; // metres behind the line
const GRID_ROW_GAP = 6.5;
const GRID_LANE = 2.9;
const PLAYER_GRID_SLOT = 3; // the player starts fourth of six: rivals ahead and behind from the first metre

function gridSlot(index) {
  return { behind: GRID_FIRST_ROW + index * GRID_ROW_GAP, lateral: index % 2 === 0 ? -GRID_LANE : GRID_LANE };
}

function putOnGrid(car, track, index) {
  const slot = gridSlot(index);
  const spot = pointOnTrack(track, -slot.behind, slot.lateral);
  placeCar(car, spot.x, spot.z, spot.heading);
  car.sampleIndex = track.samples.indexOf(spot.sample);
  keepCarOnTrack(car, track);
  startTiming(car, track, -slot.behind);
}

export function createRace({ circuit, playerCarId, seed = 1, selfDriving = false }) {
  const random = createSeededRandom(seed * 7919 + circuit.id.length);
  const track = buildTrack(circuit);
  const playerSpec = carById(playerCarId);
  const drivers = pickRivals(playerCarId).map((driver) => ({ ...driver }));
  drivers.splice(PLAYER_GRID_SLOT, 0, { name: 'YOU', car: playerCarId, paint: playerSpec.paint, accent: playerSpec.accent, isPlayer: true, skill: 0.97 });

  const cars = drivers.map((driver, index) => {
    const spec = carById(driver.car);
    const car = createCarState(spec, buildCarMesh(driver.car, driver.paint, driver.accent), driver);
    car.profile = buildSpeedProfile(track, spec);
    car.mind = createRivalMind(random);
    car.gridSlot = index;
    putOnGrid(car, track, index);
    return car;
  });
  const player = cars[PLAYER_GRID_SLOT];

  return {
    circuit, track, cars, player, random, selfDriving,
    totalLaps: circuit.laps,
    phase: 'grid', // grid -> racing -> finished
    lights: createStartLights(random),
    raceTime: 0,
    finishClock: 0,
    order: rankField(cars),
    coach: createCornerCoach(),
    effects: createEffects(),
    brakingPoints: findBrakingPoints(track, player.profile),
    banner: null,
    sectorNote: null,
    wrongWay: 0,
    cues: [],
    stats: { topSpeed: 0, overtakes: 0, driftMetres: 0, launch: '' },
  };
}

export function gridSlots(race) {
  return race.cars.map((_, index) => {
    const slot = gridSlot(index);
    return pointOnTrack(race.track, -slot.behind + 2.6, slot.lateral);
  });
}

function showBanner(race, text, tone = 'plain', seconds = 2.2) {
  race.banner = { text, tone, age: 0, seconds };
}

function lightsOut(race) {
  const call = judgeLaunch(race.player.revs);
  for (const car of race.cars) car.launch = car.isPlayer ? call.power : race.random.range(0.95, 1.3);
  race.player.wheelspin = call.smoke ? 1.2 : 0.35;
  race.stats.launch = call.call;
  showBanner(race, call.call, call.tone, 1.8);
  race.cues.push('go');
}

function playerControls(race, controls, sinceGo, dt) {
  const player = race.player;
  if (race.phase === 'finished' || race.selfDriving || !controls) {
    // After the flag the car eases off for a cool-down lap instead of standing on the brakes on the line.
    return driveRival(player, race.track, race.cars, race.phase === 'finished' ? 0.92 : 1, sinceGo + 1, dt);
  }
  return controls;
}

function trackSideEffects(race, car, sliding, dt) {
  const { effects, random } = race;
  const wheels = laySkidMarks(effects, car, sliding && car.surface !== 'grass');
  const smoking = sliding || (car.wheelspin > 0 && car.controls.throttle > 0);
  if (smoking && random.chance(car.isPlayer ? 0.9 : 0.5)) {
    const wheel = random.pick(wheels);
    puffSmoke(effects, wheel.x, wheel.z, random, car.surface === 'grass', 1);
  } else if (car.surface === 'grass' && Math.abs(car.speed) > 8 && random.chance(0.5)) {
    const wheel = random.pick(wheels);
    puffSmoke(effects, wheel.x, wheel.z, random, true, 0.8);
  }
  car.wheelspin = Math.max(0, (car.wheelspin ?? 0) - dt);
}

function stepCars(race, controls, dt) {
  const { track, cars, player, lights } = race;
  for (const car of cars) {
    const input = car.isPlayer
      ? playerControls(race, controls, lights.sinceGo, dt)
      : driveRival(car, track, cars, packPaceFor(car, player), lights.sinceGo, dt);
    car.pace = car.isPlayer ? 1 : Math.max(0.82, Math.min(1.05, packPaceFor(car, player)));
    car.draft += (slipstreamFor(car, cars, track.length) - car.draft) * Math.min(1, 2 * dt);
    stepCarPhysics(car, input, dt);
    if (keepCarOnTrack(car, track) === 'scrape' && Math.abs(car.speed) > 6) {
      const side = wallSideOf(car);
      const sample = track.samples[car.sampleIndex];
      const reach = car.mesh.footprint.width / 2;
      throwSparks(race.effects, car.x + sample.nx * side * reach, car.z + sample.nz * side * reach, -Math.cos(car.heading), -Math.sin(car.heading), race.random, 3);
      if (car.isPlayer) race.cues.push('scrape');
    }
  }
  for (const touch of resolveCarContacts(cars)) {
    throwSparks(race.effects, touch.x, touch.z, 0, 0, race.random, 5);
    if (touch.cars.includes(player)) race.cues.push('bump');
  }
  for (const car of cars) {
    keepCarOnTrack(car, track);
    trackSideEffects(race, car, isSliding(car), dt);
  }
}

function flagCall(race) {
  // What the flag means for the player: the winning margin, or how far off the car ahead they were.
  const order = rankField(race.cars);
  const player = race.player;
  if (player.place === 1) {
    const second = order[1];
    const margin = (player.raceDistance - second.raceDistance) / Math.max(20, Math.abs(second.speed));
    return `YOU WIN BY ${margin.toFixed(2)} s`;
  }
  const ahead = order[player.place - 2];
  return `${placeLabel(player.place)}  +${(race.raceTime - ahead.finishTime).toFixed(2)} s TO ${ahead.name}`;
}

function timeTheField(race) {
  const { track, cars, player } = race;
  for (const car of cars) {
    const news = updateLapTiming(car, track, race.raceTime, race.totalLaps);
    if (!news || !car.isPlayer) continue;
    if (news.finish) {
      race.phase = 'finished';
      showBanner(race, `CHEQUERED FLAG  ${flagCall(race)}`, player.place <= 3 ? 'good' : 'plain', 4);
      race.cues.push('finish');
    } else if (news.lap) {
      showBanner(race, news.finalLap ? `FINAL LAP  ${formatLapTime(news.lapTime)}` : `LAP ${news.lap}  ${formatLapTime(news.lapTime)}`, news.personalBest ? 'good' : 'plain');
      race.cues.push('lap');
    } else if (news.sector) {
      race.sectorNote = { sector: news.sector, time: news.sectorTime, delta: news.delta, first: news.first, age: 0 };
    }
  }
}

function coachThePlayer(race, dt) {
  const { player, coach } = race;
  const sliding = isSliding(player);
  if (sliding) race.stats.driftMetres += Math.abs(player.speed) * dt;
  const verdict = watchCorner(coach, player, race.track, sliding, dt);
  if (verdict && race.phase === 'racing' && !race.selfDriving) {
    if (verdict.boost > 0) {
      player.boost = verdict.boost;
      race.cues.push('boost');
    }
    showBanner(race, verdict.call, verdict.tone, 1.7);
  }
  // Facing the wrong way round for a moment brings up a warning.
  const sample = race.track.samples[player.sampleIndex];
  const facing = Math.cos(player.heading) * sample.tx + Math.sin(player.heading) * sample.tz;
  race.wrongWay = facing < -0.3 && Math.abs(player.speed) > 3 ? race.wrongWay + dt : 0;
}

/** Puts the player back in the middle of the road, stopped, pointing the right way. */
export function recoverPlayer(race) {
  const player = race.player;
  const sample = race.track.samples[player.sampleIndex];
  placeCar(player, sample.x, sample.z, sample.heading);
  showBanner(race, 'BACK ON TRACK', 'plain', 1.2);
}

/** Advances the race by dt seconds. controls are the player's; pass null to let the car drive itself. */
export function stepRace(race, controls, dt) {
  const { player, lights } = race;
  if (race.banner && (race.banner.age += dt) > race.banner.seconds) race.banner = null;
  if (race.sectorNote && (race.sectorNote.age += dt) > 3) race.sectorNote = null;

  if (race.phase === 'grid') {
    const throttle = race.selfDriving || !controls ? (lights.clock > 2.3 && player.revs < 0.72 ? 1 : 0) : controls.throttle;
    const litBefore = lights.lit;
    if (stepStartLights(lights, player, throttle, dt)) {
      race.phase = 'racing';
      lightsOut(race);
    } else if (lights.lit > litBefore) race.cues.push('light');
    if (player.revs > 0.9 && race.random.chance(0.5)) {
      const wheels = laySkidMarks(race.effects, player, false);
      const wheel = race.random.pick(wheels);
      puffSmoke(race.effects, wheel.x, wheel.z, race.random, false, 0.8);
    }
    stepEffects(race.effects, dt);
    return;
  }

  lights.sinceGo += dt;
  if (race.phase === 'racing') race.raceTime += dt;
  else {
    race.raceTime += dt;
    race.finishClock += dt;
  }
  const placeBefore = player.place;
  stepCars(race, controls, dt);
  timeTheField(race);
  coachThePlayer(race, dt);
  stepEffects(race.effects, dt);
  race.order = rankField(race.cars);
  if (race.phase === 'racing' && player.place < placeBefore) {
    race.stats.overtakes++;
    if (!race.banner || race.banner.tone !== 'good') showBanner(race, `UP TO ${placeLabel(player.place)}`, 'good', 1.4);
    race.cues.push('pass');
  }
  race.stats.topSpeed = Math.max(race.stats.topSpeed, Math.abs(player.speed) * 3.6);
}

/** Final classification: finishers keep their time, cars still running get the time they are on course for. */
export function classify(race) {
  const target = race.totalLaps * race.track.length;
  return race.order.map((car) => {
    const time = car.finished ? car.finishTime : race.raceTime + (target - car.raceDistance) / Math.max(30, Math.abs(car.speed));
    return { car, time, bestLap: car.bestLap };
  });
}
