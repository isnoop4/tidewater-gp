// The camera: where the viewer stands, and the maths that turns a point in the world (x and z on the
// ground, y up) into a point on the screen. Also the chase, trackside and showroom camera moves.

const NEAR = 0.6;

export function createCamera(width, height) {
  return { x: 0, y: 4, z: 0, yaw: 0, pitch: 0.2, focal: width * 0.72, cx: width / 2, cy: height * 0.47, width, height, shake: 0, sin: 0, cos: 1, sinP: 0, cosP: 1 };
}

/** Call after moving the camera and before projecting anything. */
export function aimCamera(camera) {
  camera.sin = Math.sin(camera.yaw);
  camera.cos = Math.cos(camera.yaw);
  camera.sinP = Math.sin(camera.pitch);
  camera.cosP = Math.cos(camera.pitch);
  camera.horizon = camera.cy - camera.focal * Math.tan(camera.pitch);
}

/** World point to camera space: [right, up, depth]. */
export function toCameraSpace(camera, x, y, z, out) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  const ahead = dx * camera.cos + dz * camera.sin;
  out[0] = dx * camera.sin - dz * camera.cos;
  out[1] = ahead * camera.sinP + dy * camera.cosP;
  out[2] = ahead * camera.cosP - dy * camera.sinP;
  return out;
}

const scratch = [0, 0, 0];

/** World point to screen; returns null when the point is behind the camera. */
export function projectPoint(camera, x, y, z) {
  toCameraSpace(camera, x, y, z, scratch);
  if (scratch[2] < NEAR) return null;
  const scale = camera.focal / scratch[2];
  return { x: camera.cx + scratch[0] * scale, y: camera.cy - scratch[1] * scale, depth: scratch[2], scale };
}

export function depthOf(camera, x, y, z) {
  return toCameraSpace(camera, x, y, z, scratch)[2];
}

/** Distance ahead of the camera to a ground point, or -1 when it is behind the camera, too far, or off to the side of the view. */
export function sightOf(camera, x, z, margin, far) {
  toCameraSpace(camera, x, 0, z, scratch);
  const depth = scratch[2];
  if (depth < -margin || depth > far) return -1;
  const halfView = (camera.width / 2 / camera.focal) * Math.max(depth, 0) + margin;
  return Math.abs(scratch[0]) > halfView ? -1 : Math.max(depth, 0.01);
}

/** Traces a world-space polygon (flat list of x,y,z) onto the canvas path, cut off at the camera. Returns false if nothing is in view. */
export function traceWorldPolygon(ctx, camera, points) {
  const count = points.length / 3;
  const cam = [];
  let anyAhead = false;
  for (let i = 0; i < count; i++) {
    const p = toCameraSpace(camera, points[i * 3], points[i * 3 + 1], points[i * 3 + 2], [0, 0, 0]);
    if (p[2] >= NEAR) anyAhead = true;
    cam.push(p);
  }
  if (!anyAhead) return false;
  const clipped = [];
  for (let i = 0; i < count; i++) {
    const a = cam[i];
    const b = cam[(i + 1) % count];
    const aIn = a[2] >= NEAR;
    const bIn = b[2] >= NEAR;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
    }
  }
  ctx.beginPath();
  for (let i = 0; i < clipped.length; i++) {
    const p = clipped[i];
    const scale = camera.focal / p[2];
    const sx = camera.cx + p[0] * scale;
    const sy = camera.cy - p[1] * scale;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  return true;
}

export function fillWorldPolygon(ctx, camera, points, color, sealEdges = false) {
  if (!traceWorldPolygon(ctx, camera, points)) return;
  ctx.fillStyle = color;
  ctx.fill();
  if (sealEdges) {
    // A hairline in the same colour closes the gap that would show between two neighbouring strips of ground.
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function turnToward(from, to, share) {
  let turn = to - from;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return from + turn * share;
}

/** The racing view: behind and above the car, looking where the car is going, wider and lower as speed builds. */
export function chaseCar(camera, car, dt, snap = false) {
  const speed = Math.hypot(car.vx, car.vz);
  const travel = speed > 4 && car.speed > 0 ? Math.atan2(car.vz, car.vx) : car.heading;
  const wanted = turnToward(travel, car.heading, 0.35);
  camera.yaw = snap ? wanted : turnToward(camera.yaw, wanted, Math.min(1, 5.5 * dt));
  const rush = Math.min(1, speed / 70);
  const back = 7.6 - rush * 1.1;
  const height = 3.05 - rush * 0.45;
  const tx = car.x - Math.cos(camera.yaw) * back;
  const tz = car.z - Math.sin(camera.yaw) * back;
  const follow = snap ? 1 : Math.min(1, 14 * dt);
  camera.x += (tx - camera.x) * follow;
  camera.z += (tz - camera.z) * follow;
  camera.y = height;
  camera.pitch = 0.2 - rush * 0.035;
  const boost = car.boost > 0 ? 0.06 : 0;
  camera.focal = camera.width * (0.74 - rush * 0.2 - boost);
  if (car.scrape > 0 || car.bump > 0) camera.shake = 0.22;
  else if (car.surface !== 'road' && speed > 10) camera.shake = Math.max(camera.shake, 0.07);
  camera.shake = Math.max(0, camera.shake - dt * 1.4);
  if (camera.shake > 0) {
    camera.y += Math.sin(performance.now() * 0.09) * camera.shake * 0.5;
    camera.yaw += Math.sin(performance.now() * 0.071) * camera.shake * 0.012;
  }
  aimCamera(camera);
}

/** The television view: a fixed trackside spot that turns to follow one car. */
export function watchFromTrackside(camera, spot, car, zoom = 1) {
  camera.x = spot.x;
  camera.z = spot.z;
  camera.y = spot.y;
  const dx = car.x - spot.x;
  const dz = car.z - spot.z;
  const range = Math.hypot(dx, dz);
  camera.yaw = Math.atan2(dz, dx);
  camera.pitch = Math.atan2(spot.y - 0.7, range);
  camera.focal = camera.width * Math.max(0.7, Math.min(3.2, (range / 26) * zoom));
  aimCamera(camera);
}

/** The showroom view: circles a point at a set distance, for the garage cards. */
export function orbitPoint(camera, x, z, angle, distance, height, focal, cx, cy) {
  camera.x = x - Math.cos(angle) * distance;
  camera.z = z - Math.sin(angle) * distance;
  camera.y = height;
  camera.yaw = angle;
  camera.pitch = Math.atan2(height - 0.55, distance);
  camera.focal = focal;
  camera.cx = cx;
  camera.cy = cy;
  aimCamera(camera);
}
