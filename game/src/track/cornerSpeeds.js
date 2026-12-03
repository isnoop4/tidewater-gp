// Corner speeds: for one car on one track, how fast each metre of the lap can be taken and where
// braking has to begin. Rivals drive to this profile; the brake boards and the red brake paint
// the player sees come from it too, so braking early is rewarded by the same numbers for everyone.

export function buildSpeedProfile(track, car, caution = 0.9) {
  const count = track.count;
  const limit = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const bend = Math.abs(track.samples[i].curvature);
    const cornering = Math.sqrt((car.grip * caution) / Math.max(bend, 1e-4));
    limit[i] = Math.min(car.topSpeed, cornering);
  }
  // Walk the lap backwards twice so every corner's speed reaches back into its braking zone.
  const braking = car.brakes * 0.82;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = count - 1; i >= 0; i--) {
      const ahead = limit[(i + 1) % count];
      limit[i] = Math.min(limit[i], Math.sqrt(ahead * ahead + 2 * braking * track.spacing));
    }
  }
  const brakeZone = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const ahead = limit[(i + 1) % count];
    brakeZone[i] = ahead < limit[i] - 0.05 && limit[i] < car.topSpeed - 1 ? 1 : 0;
  }
  return { limit, brakeZone };
}

/** Where each corner's braking starts, as a sample index, for placing the 150/100/50 boards. */
export function findBrakingPoints(track, profile) {
  const count = track.count;
  return track.corners.map((corner) => {
    // The slowest point of the corner, then back up the lap for as long as the speed is still coming down.
    let slowest = corner.start;
    for (let j = corner.start; ; j = (j + 1) % count) {
      if (profile.limit[j] < profile.limit[slowest]) slowest = j;
      if (j === corner.end) break;
    }
    let index = slowest;
    for (let back = 0; back < count; back++) {
      const previous = (index - 1 + count) % count;
      if (profile.limit[previous] <= profile.limit[index] + 0.01) break;
      index = previous;
    }
    const metres = ((slowest - index + count) % count) * track.spacing;
    return { corner, slowest, brakeIndex: index, brakingMetres: Math.round(metres), apexSpeed: profile.limit[slowest] };
  });
}
