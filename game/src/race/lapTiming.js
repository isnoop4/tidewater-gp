// Lap timing: counts laps across the start/finish line, times laps and sectors, ranks the field
// and works out the gaps the timing tower and the results show.

export const SECTORS_PER_LAP = 3;

function wrapDelta(delta, length) {
  if (delta > length / 2) return delta - length;
  if (delta < -length / 2) return delta + length;
  return delta;
}

export function startTiming(car, track, gridDistance) {
  car.raceDistance = gridDistance; // negative: the grid sits behind the line
  car.lastDistance = car.distance;
  car.lap = 0;
  car.sector = 0;
  car.lapStart = 0;
  car.sectorStart = 0;
  car.lapTimes = [];
  car.bestSectors = [0, 0, 0];
  car.bestLap = 0;
  car.finished = false;
}

/** Call every step after the car has moved. Returns what happened: {lap}, {sector} or {finish}. */
export function updateLapTiming(car, track, raceTime, totalLaps) {
  car.raceDistance += wrapDelta(car.distance - car.lastDistance, track.length);
  car.lastDistance = car.distance;
  if (car.finished) return null;

  const lapsDone = Math.floor(car.raceDistance / track.length);
  if (lapsDone > car.lap) {
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    const personalBest = car.bestLap === 0 || lapTime < car.bestLap;
    if (personalBest) car.bestLap = lapTime;
    car.lap = lapsDone;
    car.lapStart = raceTime;
    car.sector = 0;
    car.sectorStart = raceTime;
    if (lapsDone >= totalLaps) {
      car.finished = true;
      car.finishTime = raceTime;
      return { finish: true, lapTime, personalBest };
    }
    return { lap: lapsDone + 1, lapTime, personalBest, finalLap: lapsDone + 1 === totalLaps };
  }

  const intoLap = car.raceDistance - car.lap * track.length;
  const sectorNow = Math.min(SECTORS_PER_LAP - 1, Math.max(0, Math.floor((intoLap / track.length) * SECTORS_PER_LAP)));
  if (sectorNow > car.sector && car.raceDistance > 0) {
    const sectorTime = raceTime - car.sectorStart;
    const best = car.bestSectors[car.sector];
    const delta = best > 0 ? sectorTime - best : 0;
    if (best === 0 || sectorTime < best) car.bestSectors[car.sector] = sectorTime;
    const done = car.sector + 1;
    car.sector = sectorNow;
    car.sectorStart = raceTime;
    return { sector: done, sectorTime, delta, first: best === 0 };
  }
  return null;
}

/** Orders the field: finishers by finish time, then everyone else by distance raced. Sets each car's place. */
export function rankField(cars) {
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.raceDistance - a.raceDistance;
  });
  order.forEach((car, index) => {
    car.place = index + 1;
  });
  return order;
}

/** Seconds between a car and the leader: real finish times once both are home, else metres over speed. */
export function gapToLeader(car, leader) {
  if (car === leader) return 0;
  if (car.finished && leader.finished) return car.finishTime - leader.finishTime;
  const metres = leader.raceDistance - car.raceDistance;
  return metres / Math.max(18, Math.abs(car.speed));
}

export function formatLapTime(seconds) {
  if (!(seconds > 0)) return '-:--.--';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
}

export function formatGap(seconds) {
  return `+${seconds.toFixed(seconds < 10 ? 2 : 1)}`;
}

export function placeLabel(place) {
  return ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'][place - 1] ?? `${place}TH`;
}

/** The car that set the fastest lap of the race so far, or null before anyone has finished a lap. */
export function fastestLapHolder(cars) {
  let holder = null;
  for (const car of cars) {
    if (car.bestLap > 0 && (!holder || car.bestLap < holder.bestLap)) holder = car;
  }
  return holder;
}
