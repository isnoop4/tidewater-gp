// Draws the cars: each body part is a small solid, lit from above and from the sun side, drawn back to
// front with its hidden faces left out. Also the shadow under the car, brake lights, and the name tag.

import { toCameraSpace, fillWorldPolygon, projectPoint } from './camera.js';

const shadeCache = new Map();

function shade(color, light) {
  const key = color + (light * 20 | 0);
  let found = shadeCache.get(key);
  if (!found) {
    const n = parseInt(color.slice(1), 16);
    const mix = (channel) => Math.max(0, Math.min(255, Math.round(channel * light + (light > 1 ? (light - 1) * 120 : 0))));
    found = `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
    shadeCache.set(key, found);
  }
  return found;
}

const SUN = [0.45, 0.8, 0.4]; // direction the light comes from: x, up, z

function partInWorld(part, pose) {
  // Local l (forward), h (up), s (right) to world, with the body leaning in roll and pitch.
  return part.vertices.map(([l, h, s]) => {
    const lift = part.kind === 'wheel' || part.kind === 'hub' ? h : h + s * pose.roll - l * pose.pitch;
    return [pose.x + pose.fx * l + pose.rx * s, lift, pose.z + pose.fz * l + pose.rz * s];
  });
}

function paintPart(ctx, camera, part, world, pose, glow) {
  const cx = pose.x + pose.fx * part.centre[0] + pose.rx * part.centre[2];
  const cy = part.centre[1];
  const cz = pose.z + pose.fz * part.centre[0] + pose.rz * part.centre[2];
  for (const face of part.faces) {
    let mx = 0;
    let my = 0;
    let mz = 0;
    for (const v of face) {
      mx += world[v][0];
      my += world[v][1];
      mz += world[v][2];
    }
    mx /= 4;
    my /= 4;
    mz /= 4;
    const nx = mx - cx;
    const ny = my - cy;
    const nz = mz - cz;
    // A face is seen only if it points toward the camera.
    if (nx * (camera.x - mx) + ny * (camera.y - my) + nz * (camera.z - mz) <= 0) continue;
    const length = Math.hypot(nx, ny, nz) || 1;
    const lit = (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / length;
    let light = 0.74 + lit * 0.36;
    if (part.kind === 'tail') light = glow ? 1.5 : 0.75;
    if (part.kind === 'head') light = 1.1;
    if (part.kind === 'glass') light = 0.8 + Math.max(0, lit) * 0.9;
    const flat = [];
    for (const v of face) flat.push(world[v][0], world[v][1], world[v][2]);
    fillWorldPolygon(ctx, camera, flat, shade(part.color, light));
  }
}

function paintShadow(ctx, camera, pose, footprint) {
  const l = footprint.length / 2 + 0.15;
  const s = footprint.width / 2 + 0.1;
  const corner = (dl, ds) => [pose.x + pose.fx * dl + pose.rx * ds + 0.25, 0.01, pose.z + pose.fz * dl + pose.rz * ds + 0.2];
  fillWorldPolygon(ctx, camera, [...corner(-l, -s), ...corner(l, -s), ...corner(l, s), ...corner(-l, s)], 'rgba(0,0,0,0.42)');
}

function paintBrakeGlow(ctx, camera, car, pose) {
  const rear = -car.mesh.footprint.length / 2;
  for (const side of [-0.6, 0.6]) {
    const p = projectPoint(camera, pose.x + pose.fx * rear + pose.rx * side, 0.55, pose.z + pose.fz * rear + pose.rz * side);
    if (!p) continue;
    const radius = 0.42 * p.scale;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    glow.addColorStop(0, 'rgba(255,70,40,0.7)');
    glow.addColorStop(1, 'rgba(255,70,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  }
}

function paintNameTag(ctx, camera, car) {
  const p = projectPoint(camera, car.x, 2.5, car.z);
  if (!p || p.depth > 90 || p.depth < 5) return;
  const text = `P${car.place} ${car.name}`;
  ctx.font = 'bold 15px "Liberation Sans", Arial, sans-serif';
  const wide = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(14,16,22,0.82)';
  ctx.fillRect(p.x - wide / 2, p.y - 12, wide, 22);
  ctx.fillStyle = car.paint;
  ctx.fillRect(p.x - wide / 2, p.y - 12, 6, 22);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x + 3, p.y);
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + 10);
  ctx.lineTo(p.x + 5, p.y + 10);
  ctx.lineTo(p.x, p.y + 16);
  ctx.closePath();
  ctx.fillStyle = 'rgba(14,16,22,0.82)';
  ctx.fill();
}

const cameraSpace = [0, 0, 0];

/** Draws one car. options: { tag: show the name tag, still: no lean }. */
export function paintCar(ctx, camera, car, options = {}) {
  const fx = Math.cos(car.heading);
  const fz = Math.sin(car.heading);
  const lean = options.still ? 0 : Math.max(-0.09, Math.min(0.09, car.slip * 0.012 - car.yawRate * car.speed * 0.0022));
  const dive = options.still ? 0 : (car.controls.brake > 0 && car.speed > 5 ? 0.03 : car.controls.throttle > 0 && car.speed < 30 ? -0.018 : 0);
  const pose = { x: car.x, z: car.z, fx, fz, rx: fz, rz: -fx, roll: lean, pitch: dive };
  paintShadow(ctx, camera, pose, car.mesh.footprint);

  const ordered = car.mesh.parts.map((part) => {
    const c = part.centre;
    const depth = toCameraSpace(camera, pose.x + fx * c[0] + pose.rx * c[2], c[1], pose.z + fz * c[0] + pose.rz * c[2], cameraSpace)[2];
    // Higher parts sit over lower ones when the camera looks down on the car.
    return { part, depth: depth - c[1] * 0.9 };
  });
  ordered.sort((a, b) => b.depth - a.depth);
  const braking = car.controls.brake > 0 && car.speed > 1;
  for (const { part } of ordered) paintPart(ctx, camera, part, partInWorld(part, pose), pose, braking);
  if (braking) paintBrakeGlow(ctx, camera, car, pose);
  if (options.tag) paintNameTag(ctx, camera, car);
}
