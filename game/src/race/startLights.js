// The start: five red lights come on one by one, hold for a moment nobody can predict, then go out.
// While they are on the player holds revs; the revs at lights-out decide the launch.

const FIRST_LIGHT_AT = 1.0;
const LIGHT_EVERY = 0.62;
export const LIGHT_COUNT = 5;
export const PERFECT_REVS = { low: 0.6, high: 0.86 };
const HOLD_SECONDS = { shortest: 0.7, longest: 1.5 }; // how long all five stay on before they go out

export function createStartLights(random) {
  const lastLightAt = FIRST_LIGHT_AT + (LIGHT_COUNT - 1) * LIGHT_EVERY;
  return { clock: 0, lit: 0, goAt: lastLightAt + random.range(HOLD_SECONDS.shortest, HOLD_SECONDS.longest), gone: false, sinceGo: 0, launchCall: '' };
}

/** How the launch went, from the revs held at lights-out. */
export function judgeLaunch(revs) {
  if (revs > PERFECT_REVS.high) return { call: 'WHEELSPIN!', power: 0.55, smoke: true, tone: 'bad' };
  if (revs >= PERFECT_REVS.low) return { call: 'PERFECT LAUNCH', power: 1.5, smoke: false, tone: 'good' };
  if (revs < 0.25) return { call: 'BOGGED DOWN', power: 0.7, smoke: false, tone: 'bad' };
  return { call: 'GOOD START', power: 1.1, smoke: false, tone: 'plain' };
}

/** Advances the lights; revs rise while the throttle is held and fall when it is lifted. Returns true on the step the lights go out. */
export function stepStartLights(lights, player, throttle, dt) {
  lights.clock += dt;
  if (lights.gone) {
    lights.sinceGo += dt;
    return false;
  }
  lights.lit = Math.max(0, Math.min(LIGHT_COUNT, Math.floor((lights.clock - FIRST_LIGHT_AT) / LIGHT_EVERY) + 1));
  player.revs = Math.max(0, Math.min(1, player.revs + (throttle > 0 ? 0.8 : -1.1) * dt));
  if (lights.clock < lights.goAt) return false;
  lights.gone = true;
  lights.lit = 0;
  return true;
}
