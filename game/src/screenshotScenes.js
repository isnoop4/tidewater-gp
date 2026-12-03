// Screenshot scenes: opening the game with ?shot=race, ?shot=start, ?shot=garage or ?shot=finish plays the
// real game forward to a set moment with a scripted driver, draws that one frame and stops, so the
// screenshots in this repository can be taken again from the game's own code.

import { stepRace } from './race/raceSession.js';
import { driveRival } from './ai/rivalDriver.js';

const SCENES = {
  race: { car: 0, track: 0, seed: 1, seconds: 18.2, driftFor: 0.9, pace: 1.03 },
  start: { car: 1, track: 2, seed: 2, seconds: 3.35, pace: 1 },
  garage: { car: 2, track: 1 },
  finish: { car: 2, track: 1, seed: 7, afterFlag: 0.1, pace: 1.03 }, // seed 7 ends side by side: a win by a hundredth
};

function scriptedDriver(race, scene, time, dt) {
  const player = race.player;
  if (race.phase === 'grid') return { throttle: player.revs < 0.72 ? 1 : 0, brake: 0, steer: 0, handbrake: false };
  const controls = driveRival(player, race.track, race.cars, scene.pace, race.lights.sinceGo + 1, dt);
  const left = scene.seconds - time;
  if (scene.driftFor && left < scene.driftFor) {
    // Throw the car into the corner on the handbrake, then hold the slide on the throttle.
    const bend = race.track.samples[(player.sampleIndex + 4) % race.track.count].wideCurvature;
    controls.steer = bend > 0 ? -1 : 1;
    controls.handbrake = left > scene.driftFor * 0.35;
    controls.throttle = 1;
    controls.brake = 0;
  }
  return controls;
}

/** If the page was opened as a screenshot scene, stages and draws it and returns true. */
export function stageScreenshot(game, { goTo, paintFrame, STEP }) {
  const query = new URLSearchParams(window.location.search);
  const name = query.get('shot');
  if (!name || !SCENES[name]) return false;
  const scene = { ...SCENES[name] };
  for (const key of Object.keys(scene)) if (query.has(key)) scene[key] = Number(query.get(key));

  game.choice = { car: scene.car, track: scene.track };
  if (name === 'garage') {
    game.screen = 'garage';
    game.clock = 0.6;
    paintFrame();
  } else {
    game.clock = (scene.seed - 1) / 1000;
    goTo('race');
    const race = game.race;
    let time = 0;
    let sinceFlag = 0;
    for (let guard = 0; guard < 60 * 400; guard++) {
      stepRace(race, scriptedDriver(race, scene, time, STEP), STEP);
      race.cues.length = 0;
      time += STEP;
      game.clock += STEP;
      const closing = scene.seconds ? scene.seconds - time < 1.5 : race.player.raceDistance > race.totalLaps * race.track.length - 90;
      if (closing) paintFrame(STEP); // let the chase camera settle over the last moments
      if (scene.seconds && time >= scene.seconds) break;
      if (!scene.seconds && race.phase === 'finished' && (sinceFlag += STEP) >= scene.afterFlag) break;
    }
    paintFrame(STEP);
  }
  document.documentElement.dataset.shot = 'ready';
  document.title = `shot ready: ${name}`;
  return true;
}
