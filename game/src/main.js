// Tidewater GP: the game loop. Moves between the title, the garage, the race and the results,
// reads the driver's controls, steps the race at a fixed rate and draws each frame.

import { CIRCUITS } from './track/circuits.js';
import { CARS } from './cars/carCatalog.js';
import { createRace, stepRace, recoverPlayer } from './race/raceSession.js';
import { createRaceView, aimRaceCamera, paintRaceView } from './render/raceView.js';
import { createCamera } from './render/camera.js';
import { paintHud } from './ui/hud.js';
import { paintGarage, garageCardAt } from './ui/garageScreen.js';
import { paintTitle } from './ui/titleScreen.js';
import { paintResults } from './ui/resultsScreen.js';
import { createEngineSound } from './audio/engineSound.js';
import { gearAndRevs } from './physics/carPhysics.js';
import { listenForInput, readDriverControls, wasPressed, readMouse, endInputFrame } from './core/input.js';
import { stageScreenshot } from './screenshotScenes.js';

const WIDTH = 1280; // the race view is drawn at 1280 x 800 and scaled to the window by style.css
const HEIGHT = 800;
const STEP = 1 / 60; // the race always advances in sixtieths of a second, whatever the screen's refresh rate
const RESULTS_AFTER = 2.4; // seconds after the flag before the results board comes up

const canvas = document.getElementById('race-view');
const ctx = canvas.getContext('2d');
const sound = createEngineSound();

const game = {
  screen: 'title', // title -> garage -> race -> results
  choice: { car: 0, track: 0 },
  race: null,
  view: null,
  camera: createCamera(WIDTH, HEIGHT),
  clock: 0,
  paused: false,
  showSeed: 3,
};

function beginRace(selfDriving = false) {
  const circuit = selfDriving ? CIRCUITS[game.showSeed % CIRCUITS.length] : CIRCUITS[game.choice.track];
  const car = selfDriving ? CARS[game.showSeed % CARS.length] : CARS[game.choice.car];
  game.race = createRace({ circuit, playerCarId: car.id, seed: selfDriving ? game.showSeed++ : Math.floor(game.clock * 1000) + 1, selfDriving });
  game.view = createRaceView(game.race);
  game.camera = createCamera(WIDTH, HEIGHT);
}

function goTo(screen) {
  game.screen = screen;
  game.paused = false;
  if (screen === 'title') beginRace(true);
  if (screen === 'race') beginRace(false);
  if (screen !== 'race') sound.hush();
}

function stepTitle() {
  stepRace(game.race, null, STEP);
  if (game.race.phase === 'finished' && game.race.finishClock > 5) beginRace(true);
  if (wasPressed('Enter', 'Space') || readMouse().clicked) goTo('garage');
}

function stepGarage() {
  const { choice } = game;
  if (wasPressed('ArrowLeft', 'KeyA')) choice.car = (choice.car + CARS.length - 1) % CARS.length;
  if (wasPressed('ArrowRight', 'KeyD')) choice.car = (choice.car + 1) % CARS.length;
  if (wasPressed('ArrowUp', 'KeyW')) choice.track = (choice.track + CIRCUITS.length - 1) % CIRCUITS.length;
  if (wasPressed('ArrowDown', 'KeyS')) choice.track = (choice.track + 1) % CIRCUITS.length;
  const mouse = readMouse();
  if (mouse.clicked) {
    const hit = garageCardAt(mouse.x, mouse.y);
    if (hit) Object.assign(choice, hit);
    else if (mouse.y > HEIGHT - 70) goTo('race');
  }
  if (wasPressed('Enter')) goTo('race');
  if (wasPressed('Escape')) goTo('title');
}

function stepRaceScreen() {
  const { race } = game;
  if (wasPressed('KeyP')) game.paused = !game.paused;
  if (wasPressed('Escape')) return goTo('garage');
  if (game.paused) return sound.hush();
  if (wasPressed('KeyR') && race.phase === 'racing') recoverPlayer(race);
  stepRace(race, readDriverControls(), STEP);
  for (const cue of race.cues.splice(0)) sound.cue(cue);
  const player = race.player;
  const dash = race.phase === 'grid' ? { revs: player.revs } : gearAndRevs(player);
  sound.update(dash.revs, player.controls.throttle, Math.abs(player.slip), true, player.surface === 'grass' && Math.abs(player.speed) > 4);
  if (race.phase === 'finished' && race.finishClock > RESULTS_AFTER) {
    if (wasPressed('Enter')) goTo('garage');
    if (wasPressed('KeyR')) goTo('race');
  }
}

function step() {
  game.clock += STEP;
  if (wasPressed('Enter', 'Space', 'ArrowUp', 'KeyW') || readMouse().clicked) sound.wake();
  if (game.screen === 'title') stepTitle();
  else if (game.screen === 'garage') stepGarage();
  else stepRaceScreen();
  endInputFrame();
}

function cameraMode() {
  const { race } = game;
  if (game.screen === 'title') return Math.floor(game.clock / 7) % 2 ? 'chase' : 'television';
  if (race.phase !== 'finished' || race.finishClock < RESULTS_AFTER) return 'chase';
  return race.finishClock < 8 ? 'finish' : 'television';
}

/** Draws the current screen. Also used by the screenshot scenes, which stage a moment and draw it once. */
export function paintFrame(frameTime = STEP) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (game.screen === 'garage') return paintGarage(ctx, game.choice, game.clock, WIDTH, HEIGHT);
  const { race, view, camera } = game;
  const mode = cameraMode();
  aimRaceCamera(camera, race, view, frameTime, mode);
  paintRaceView(ctx, camera, race, view, game.clock, { streaks: mode === 'chase' });
  if (game.screen === 'title') return paintTitle(ctx, game.clock, WIDTH, HEIGHT);
  const resultsShowing = race.phase === 'finished' && race.finishClock > RESULTS_AFTER;
  paintHud(ctx, race, WIDTH, HEIGHT, resultsShowing);
  if (resultsShowing) paintResults(ctx, race, game.clock, WIDTH, HEIGHT);
  if (game.paused) {
    ctx.fillStyle = 'rgba(8,10,18,0.6)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 64px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', WIDTH / 2, HEIGHT / 2);
  }
}

let before = 0;
let owed = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - before) / 1000);
  before = now;
  owed += elapsed;
  let steps = 0;
  while (owed >= STEP && steps++ < 5) {
    step();
    owed -= STEP;
  }
  paintFrame(elapsed);
  requestAnimationFrame(frame);
}

listenForInput(canvas);
const staged = stageScreenshot(game, { goTo, paintFrame, STEP });
if (!staged) {
  goTo('title');
  requestAnimationFrame((now) => {
    before = now;
    requestAnimationFrame(frame);
  });
}
