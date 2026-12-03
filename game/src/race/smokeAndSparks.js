// Tyre smoke, sparks, dust and skid marks: the things that make a drift or a scrape readable without sound.
// This file only keeps track of them; the renderer draws what is in these lists.

const MAX_PARTICLES = 420;
const MAX_SKIDS = 1500;

export function createEffects() {
  return { particles: [], skids: [], lastWheels: new Map() };
}

function addParticle(effects, particle) {
  if (effects.particles.length >= MAX_PARTICLES) effects.particles.shift();
  effects.particles.push(particle);
}

/** A puff of tyre smoke (white on the road, tan on the grass) at a wheel. */
export function puffSmoke(effects, x, z, random, dusty = false, strength = 1) {
  addParticle(effects, {
    kind: dusty ? 'dust' : 'smoke',
    x: x + random.range(-0.3, 0.3), y: 0.25, z: z + random.range(-0.3, 0.3),
    vx: random.range(-0.8, 0.8), vy: random.range(0.9, 1.9), vz: random.range(-0.8, 0.8),
    age: 0, life: random.range(0.55, 1.0), size: random.range(0.32, 0.55) * strength, grow: 1.5,
  });
}

/** A burst of sparks flying off a wall scrape or a car-to-car touch. */
export function throwSparks(effects, x, z, alongX, alongZ, random, count = 6) {
  for (let i = 0; i < count; i++) {
    const fling = random.range(4, 15);
    addParticle(effects, {
      kind: 'spark',
      x, y: random.range(0.25, 0.8), z,
      vx: alongX * fling + random.range(-3, 3), vy: random.range(1.5, 6), vz: alongZ * fling + random.range(-3, 3),
      age: 0, life: random.range(0.25, 0.6), size: random.range(0.07, 0.14), grow: 0,
    });
  }
}

/** Lays rubber behind both rear wheels of a sliding car, joined to where those wheels were last step. */
export function laySkidMarks(effects, car, sliding) {
  const fx = Math.cos(car.heading);
  const fz = Math.sin(car.heading);
  const rear = -car.mesh.footprint.length * 0.3;
  const half = car.mesh.footprint.width * 0.42;
  const wheels = [-half, half].map((side) => ({ x: car.x + fx * rear + fz * side, z: car.z + fz * rear - fx * side }));
  const before = effects.lastWheels.get(car);
  if (sliding && before) {
    wheels.forEach((wheel, i) => {
      if (Math.hypot(wheel.x - before[i].x, wheel.z - before[i].z) < 4) {
        effects.skids.push({ x1: before[i].x, z1: before[i].z, x2: wheel.x, z2: wheel.z, dark: car.surface === 'grass' ? 0.25 : 0.55 });
      }
    });
    if (effects.skids.length > MAX_SKIDS) effects.skids.splice(0, effects.skids.length - MAX_SKIDS);
  }
  effects.lastWheels.set(car, sliding ? wheels : null);
  return wheels;
}

export function stepEffects(effects, dt) {
  for (const p of effects.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.kind === 'spark') {
      p.vy -= 16 * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy = Math.abs(p.vy) * 0.4;
      }
    } else {
      p.vx *= 1 - 1.5 * dt;
      p.vz *= 1 - 1.5 * dt;
      p.vy *= 1 - 0.9 * dt;
      p.size += p.grow * dt;
    }
  }
  effects.particles = effects.particles.filter((p) => p.age < p.life);
}
