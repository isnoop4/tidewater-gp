// Corner coach: watches the player through every corner and rewards the right way to take it.
// Slow in, on the road at the apex and back on the power early earns an exit boost; arriving too
// hot, running wide or touching the wall earns nothing.

export function createCornerCoach() {
  return { corner: 0, entrySpeed: 0, apexSpeed: 0, wentWide: false, hitWall: false, drifted: 0, cleanCorners: 0, bestDrift: 0 };
}

/** Call every step. Returns a verdict {call, tone, boost} on the step the player leaves a corner, else null. */
export function watchCorner(coach, car, track, sliding, dt) {
  const sample = track.samples[car.sampleIndex];
  const cornerNow = sample.corner ?? 0;

  if (cornerNow && cornerNow !== coach.corner) {
    coach.corner = cornerNow;
    coach.entrySpeed = car.speed;
    coach.apexLimit = car.profile.limit[track.corners[cornerNow - 1].apex] / 0.9;
    coach.wentWide = false;
    coach.hitWall = false;
    coach.drifted = 0;
    coach.minSpeed = car.speed;
    return null;
  }
  if (cornerNow) {
    if (car.surface === 'grass') coach.wentWide = true;
    if (car.scrape > 0) coach.hitWall = true;
    if (sliding) coach.drifted += Math.abs(car.speed) * dt;
    coach.minSpeed = Math.min(coach.minSpeed, car.speed);
    return null;
  }
  if (!coach.corner) return null;

  const number = coach.corner;
  coach.corner = 0;
  coach.bestDrift = Math.max(coach.bestDrift, coach.drifted);
  if (coach.hitWall) return { call: `TURN ${number}: SCRAPED THE WALL`, tone: 'bad', boost: 0 };
  if (coach.wentWide) {
    const tooFast = coach.entrySpeed > coach.apexLimit * 1.5;
    return { call: tooFast ? `TURN ${number}: BRAKED TOO LATE` : `TURN ${number}: RAN WIDE`, tone: 'bad', boost: 0 };
  }
  if (coach.drifted > 18) {
    coach.cleanCorners++;
    return { call: `TURN ${number}: ${Math.round(coach.drifted)} m DRIFT  +BOOST`, tone: 'good', boost: 1.3 };
  }
  if (coach.minSpeed > coach.apexLimit * 0.86) {
    coach.cleanCorners++;
    return { call: `TURN ${number}: CLEAN APEX  +BOOST`, tone: 'good', boost: 1.1 };
  }
  return { call: `TURN ${number}: SAFE, BRAKE LATER`, tone: 'plain', boost: 0 };
}
