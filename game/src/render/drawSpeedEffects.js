// Draws what speed and contact look like: tyre smoke and dust, sparks, the streaks that rush past the
// edges of the screen at speed, and the darkened corners of the frame.

import { projectPoint, depthOf } from './camera.js';

function paintParticle(ctx, camera, p) {
  const at = projectPoint(camera, p.x, p.y, p.z);
  if (!at) return;
  const fade = 1 - p.age / p.life;
  if (p.kind === 'spark') {
    const tail = projectPoint(camera, p.x - p.vx * 0.035, p.y - p.vy * 0.035, p.z - p.vz * 0.035);
    if (!tail) return;
    ctx.strokeStyle = `rgba(255,${180 + Math.round(fade * 60)},80,${fade})`;
    ctx.lineWidth = Math.max(1.5, p.size * at.scale);
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(at.x, at.y);
    ctx.stroke();
    return;
  }
  const radius = p.size * at.scale;
  if (radius < 0.5 || radius > 130) return;
  // Smoke right in front of the lens is thinned out so it never hides the car.
  const near = Math.min(1, at.depth / 13);
  ctx.fillStyle = p.kind === 'dust' ? `rgba(196,170,120,${0.4 * fade * near})` : `rgba(240,242,246,${0.42 * fade * near})`;
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Adds smoke, dust and sparks to the painter's list so they sort in among the cars and walls. */
export function collectParticles(camera, particles, list) {
  for (const particle of particles) {
    const depth = depthOf(camera, particle.x, particle.y, particle.z);
    if (depth < 0.8 || depth > 260) continue;
    list.push({ depth: depth - 0.6, particle });
  }
}

export { paintParticle };

/** Streaks flying out from the centre of the view: none at low speed, long and bright near top speed or on boost. */
export function paintSpeedStreaks(ctx, camera, rush, clock, boosting) {
  if (rush <= 0.12) return;
  const { width, height } = camera;
  const cx = camera.cx;
  const cy = camera.horizon + 40;
  ctx.lineCap = 'round';
  const count = Math.round(16 + rush * 30);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399963 + 0.4;
    const phase = (clock * (1.6 + (i % 5) * 0.35) + i * 0.137) % 1;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    // Streaks live in the outer band of the screen, so the road ahead and the cars stay clean.
    const toEdge = Math.min(Math.abs(dx) > 0.01 ? (dx > 0 ? width - cx : cx) / Math.abs(dx) : Infinity, Math.abs(dy) > 0.01 ? (dy > 0 ? height - cy : cy) / Math.abs(dy) : Infinity);
    const from = toEdge * (0.58 + phase * 0.3);
    const length = toEdge * (0.14 + rush * 0.3) * (0.5 + phase);
    const x1 = cx + dx * from;
    const y1 = cy + dy * from;
    const x2 = cx + dx * (from + length);
    const y2 = cy + dy * (from + length);
    const streak = ctx.createLinearGradient(x1, y1, x2, y2);
    const tint = boosting ? '255,214,90' : '255,255,255';
    streak.addColorStop(0, `rgba(${tint},0)`);
    streak.addColorStop(1, `rgba(${tint},${0.3 + 0.5 * rush})`);
    ctx.strokeStyle = streak;
    ctx.lineWidth = 2 + rush * 4 * phase;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  const edge = ctx.createRadialGradient(width / 2, height / 2, height * 0.45, width / 2, height / 2, height * 0.95);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, `rgba(0,0,10,${0.25 + rush * 0.3})`);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);
}
