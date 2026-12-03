// Puts one frame of the race on screen: sky and ground first, then the road, then every wall, sign,
// tree, car and puff of smoke from the farthest to the nearest, then the speed streaks on top.

import { paintSky, paintGround, paintTrack, prepareTrackPaint } from './drawTrack.js';
import { plantScenery, collectScenery, paintScenery } from './drawScenery.js';
import { paintCar } from './drawCars.js';
import { collectParticles, paintParticle, paintSpeedStreaks } from './drawSpeedEffects.js';
import { depthOf, chaseCar, watchFromTrackside } from './camera.js';
import { gridSlots } from '../race/raceSession.js';
import { createSeededRandom } from '../core/random.js';
import { sampleAt } from '../track/buildTrack.js';

/** Everything about a race that only has to be worked out once before drawing it. */
export function createRaceView(race) {
  const track = race.track;
  const finish = track.samples[0];
  const side = finish.wallLeft + 1.5;
  const tvSpots = [];
  for (let i = 0; i < track.count; i += 40) {
    const s = sampleAt(track, i);
    const out = (i / 40) % 2 ? s.wallRight + 2 : -(s.wallLeft + 2);
    tvSpots.push({ x: s.x + s.nx * out, z: s.z + s.nz * out, y: 4.5, index: i });
  }
  return {
    paint: prepareTrackPaint(track),
    scenery: plantScenery(track, createSeededRandom(track.count * 31 + 7), race.brakingPoints),
    gridSlots: gridSlots(race),
    finishSpot: { x: finish.x + finish.tx * 30 - finish.nx * side * 0.55, z: finish.z + finish.tz * 30 - finish.nz * side * 0.55, y: 2.4 },
    tvSpots,
    snap: true,
  };
}

/** Moves the camera for this frame: chase view while racing, a trackside view after the flag or in the title show. */
export function aimRaceCamera(camera, race, view, dt, mode = 'chase') {
  if (mode === 'finish') {
    watchFromTrackside(camera, view.finishSpot, race.player, 0.9);
  } else if (mode === 'television') {
    // The nearest camera post ahead of the car being followed.
    let best = view.tvSpots[0];
    let bestGap = Infinity;
    for (const spot of view.tvSpots) {
      const gap = (spot.index - race.player.sampleIndex + race.track.count) % race.track.count;
      const reach = gap > race.track.count - 12 ? gap - race.track.count : gap;
      if (reach > -12 && reach < bestGap) {
        best = spot;
        bestGap = reach;
      }
    }
    watchFromTrackside(camera, best, race.player, 1.25);
  } else {
    chaseCar(camera, race.player, dt, view.snap);
    view.snap = false;
  }
}

export function paintRaceView(ctx, camera, race, view, clock, options = {}) {
  const { track } = race;
  paintSky(ctx, camera, track.circuit.colors, clock);
  paintGround(ctx, camera, track);
  paintTrack(ctx, camera, { track, paint: view.paint, gridSlots: view.gridSlots, brakingPoints: race.brakingPoints, skids: race.effects.skids });

  const list = [];
  collectScenery(camera, view.scenery, list);
  collectParticles(camera, race.effects.particles, list);
  for (const car of race.cars) {
    const depth = depthOf(camera, car.x, 0.5, car.z);
    if (depth < -3 || depth > 420) continue;
    list.push({ depth, car });
  }
  list.sort((a, b) => b.depth - a.depth);
  const tags = options.tags !== false;
  for (const entry of list) {
    if (entry.item) paintScenery(ctx, camera, entry.item, track, race.lights.lit);
    else if (entry.car) paintCar(ctx, camera, entry.car, { tag: tags && !entry.car.isPlayer });
    else paintParticle(ctx, camera, entry.particle);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (options.streaks !== false) {
    const player = race.player;
    const rush = Math.max(0, (Math.abs(player.speed) - 24) / 40) + (player.boost > 0 ? 0.35 : 0);
    paintSpeedStreaks(ctx, camera, Math.min(1, rush), clock, player.boost > 0);
  }
}
