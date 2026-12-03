// The four cars of Tidewater GP and how each one drives. Speeds are metres per second, grip and
// brakes are metres per second squared; the bars are what the garage screen shows out of 10.
// The numbers are balanced so that all four lap within about a second of each other, each in its own way.

export const CARS = [
  {
    id: 'marlin',
    name: 'MARLIN GT',
    kind: 'Low wedge coupe',
    plays: 'Fastest on the straights, needs the earliest braking',
    paint: '#e8392b',
    accent: '#ffffff',
    topSpeed: 71,
    power: 13.6,
    brakes: 23,
    grip: 16.2,
    steering: 1.5,
    slide: 0.42,
    mass: 1.1,
    bars: { speed: 10, grip: 5, brakes: 5, drift: 6 },
  },
  {
    id: 'puffin',
    name: 'PUFFIN RS',
    kind: 'Tall hot hatch',
    plays: 'Brakes late and grips hard, runs out of breath on straights',
    paint: '#f5b915',
    accent: '#1d1d24',
    topSpeed: 58,
    power: 12.2,
    brakes: 30,
    grip: 19,
    steering: 1.75,
    slide: 0.5,
    mass: 0.95,
    bars: { speed: 5, grip: 10, brakes: 10, drift: 3 },
  },
  {
    id: 'needle',
    name: 'NEEDLE 7',
    kind: 'Open-wheel single seater',
    plays: 'Quick everywhere but light: a bump sends it wide',
    paint: '#19a7e0',
    accent: '#ffe14a',
    topSpeed: 64,
    power: 14.2,
    brakes: 27,
    grip: 17,
    steering: 1.85,
    slide: 0.46,
    mass: 0.7,
    bars: { speed: 7, grip: 8, brakes: 8, drift: 4 },
  },
  {
    id: 'walrus',
    name: 'WALRUS V8',
    kind: 'Heavy muscle car',
    plays: 'Huge shove out of corners, slides for a mile: drift it',
    paint: '#6d3fd6',
    accent: '#f4f4f4',
    topSpeed: 69,
    power: 16,
    brakes: 22,
    grip: 15,
    steering: 1.45,
    slide: 0.3,
    mass: 1.35,
    bars: { speed: 9, grip: 3, brakes: 3, drift: 10 },
  },
];

export const RIVAL_DRIVERS = [
  { name: 'VEX', car: 'marlin', paint: '#2bb673', accent: '#ffffff', skill: 0.985 },
  { name: 'OKOYE', car: 'puffin', paint: '#f26a1b', accent: '#1d1d24', skill: 0.98 },
  { name: 'HALYARD', car: 'needle', paint: '#f2f2f2', accent: '#e23b2e', skill: 0.975 },
  { name: 'BRINE', car: 'walrus', paint: '#1d1d24', accent: '#ffb020', skill: 0.98 },
  { name: 'SOL', car: 'marlin', paint: '#ec4fa0', accent: '#ffffff', skill: 0.97 },
  { name: 'TERN', car: 'needle', paint: '#8a5a2b', accent: '#ffe14a', skill: 0.965 },
];

export function carById(id) {
  return CARS.find((car) => car.id === id) ?? CARS[0];
}

/** The rival grid for a race: every body style is on it, and the player's own style appears at most once more. */
export function pickRivals(playerCarId, count = 5) {
  const others = RIVAL_DRIVERS.filter((driver) => driver.car !== playerCarId);
  const same = RIVAL_DRIVERS.filter((driver) => driver.car === playerCarId);
  return [...others, ...same].slice(0, count);
}
