// Pack balance: keeps the field close for the whole race. A rival far ahead of the player eases
// off a little, a rival far behind finds a little more, and nobody gets more than a few percent.

const FULL_EFFECT_METRES = 130;
const FAR_AHEAD_METRES = 420;

/** The pace factor (about 0.82 to 1.07) for one rival, from its gap to the player along the race. */
export function packPaceFor(rival, player) {
  const gap = rival.raceDistance - player.raceDistance; // positive: the rival is ahead
  const share = Math.max(-1, Math.min(1, gap / FULL_EFFECT_METRES));
  if (share <= 0) return 1 - share * 0.07;
  // A rival that has got right away from a struggling player backs off further, so the race is never over early.
  const far = Math.max(0, Math.min(1, (gap - FULL_EFFECT_METRES) / (FAR_AHEAD_METRES - FULL_EFFECT_METRES)));
  return 1 - share * 0.09 - far * 0.09;
}

/** Slipstream: 0 to 1, how much tow a car gets from the car straight ahead of it. */
export function slipstreamFor(car, cars, trackLength) {
  let tow = 0;
  for (const other of cars) {
    if (other === car) continue;
    let gap = other.distance - car.distance;
    if (gap > trackLength / 2) gap -= trackLength;
    if (gap < -trackLength / 2) gap += trackLength;
    if (gap > 2 && gap < 30 && Math.abs(other.lateral - car.lateral) < 2.2 && car.speed > 25) {
      tow = Math.max(tow, 1 - (gap - 2) / 28);
    }
  }
  return tow;
}
