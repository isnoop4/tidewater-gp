// Car-to-car contact: two cars that overlap are pushed apart and trade a little speed, the lighter
// car giving way more. Returns the pairs that touched so the game can throw sparks.

const CONTACT_RADIUS = 1.55;

export function resolveCarContacts(cars) {
  const touches = [];
  for (let a = 0; a < cars.length; a++) {
    for (let b = a + 1; b < cars.length; b++) {
      const one = cars[a];
      const two = cars[b];
      const dx = two.x - one.x;
      const dz = two.z - one.z;
      const gap = Math.hypot(dx, dz);
      const reach = CONTACT_RADIUS * 2;
      if (gap >= reach || gap < 1e-4) continue;
      const nx = dx / gap;
      const nz = dz / gap;
      const overlap = reach - gap;
      const share = two.spec.mass / (one.spec.mass + two.spec.mass); // the lighter car moves more
      one.x -= nx * overlap * share;
      one.z -= nz * overlap * share;
      two.x += nx * overlap * (1 - share);
      two.z += nz * overlap * (1 - share);
      const closing = (one.vx - two.vx) * nx + (one.vz - two.vz) * nz;
      if (closing > 0) {
        const shove = closing * 0.8;
        one.vx -= nx * shove * share;
        one.vz -= nz * shove * share;
        two.vx += nx * shove * (1 - share);
        two.vz += nz * shove * (1 - share);
        if (closing > 1.5) {
          // A harder hit shakes the camera for longer.
          const shaken = Math.min(0.5, 0.18 + closing * 0.03);
          one.bump = shaken;
          two.bump = shaken;
          touches.push({ x: one.x + nx * CONTACT_RADIUS, z: one.z + nz * CONTACT_RADIUS, force: closing, cars: [one, two] });
        }
      }
    }
  }
  return touches;
}
