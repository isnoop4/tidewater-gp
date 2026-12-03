// Everything that stands up beside the road: barrier walls, the start gantry and its five lights,
// grandstands, brake-distance boards, advertising banners, and the trees, cranes, boats and lighthouse
// of each coast. plantScenery places it once; collectScenery hands the visible pieces to the painter.

import { projectPoint, sightOf, fillWorldPolygon } from './camera.js';
import { sampleAt } from '../track/buildTrack.js';

const WALL_HEIGHT = 0.95;
const BANNERS = ['TIDEWATER GP', 'GULL TYRES', 'KELP COLA', 'BRINE OIL', 'NORTH PIER', 'SALT + SPARK'];

function wallPanels(track) {
  const colors = track.circuit.colors;
  const panels = [];
  for (let i = 0; i < track.count; i += 2) {
    const a = sampleAt(track, i);
    const b = sampleAt(track, i + 2);
    const color = (i >> 1) % 2 ? colors.wallA : colors.wallB;
    for (const side of [-1, 1]) {
      const reachA = side < 0 ? -a.wallLeft : a.wallRight;
      const reachB = side < 0 ? -b.wallLeft : b.wallRight;
      panels.push({
        type: 'panel', color, low: 0, high: WALL_HEIGHT,
        x1: a.x + a.nx * reachA, z1: a.z + a.nz * reachA, x2: b.x + b.nx * reachB, z2: b.z + b.nz * reachB,
      });
    }
  }
  return panels;
}

function panelAcross(sample, along, from, to, low, high, color, extra = {}) {
  const px = sample.x + sample.tx * along;
  const pz = sample.z + sample.tz * along;
  return {
    type: 'panel', color, low, high,
    x1: px + sample.nx * from, z1: pz + sample.nz * from, x2: px + sample.nx * to, z2: pz + sample.nz * to, ...extra,
  };
}

function panelAlong(track, index, lengthInSamples, offset, low, high, color, extra = {}) {
  const a = sampleAt(track, index);
  const b = sampleAt(track, index + lengthInSamples);
  const panel = {
    type: 'panel', color, low, high,
    x1: a.x + a.nx * offset, z1: a.z + a.nz * offset, x2: b.x + b.nx * offset, z2: b.z + b.nz * offset, ...extra,
  };
  if (offset > 0) [panel.x1, panel.z1, panel.x2, panel.z2] = [panel.x2, panel.z2, panel.x1, panel.z1]; // keep lettering readable from the road
  return panel;
}

function startGantry(track) {
  const s = track.samples[0];
  const reach = track.halfWidth + 3.2;
  const along = 15;
  return [
    panelAcross(s, along, -reach - 0.5, -reach + 0.5, 0, 7.2, '#2a2d36'),
    panelAcross(s, along, reach - 0.5, reach + 0.5, 0, 7.2, '#2a2d36'),
    panelAcross(s, along, -reach, reach, 5.5, 7.2, '#15171d', { label: 'TIDEWATER GP', labelColor: '#ffffff', chequer: true }),
    { type: 'lights', x: s.x + s.tx * (along - 0.1), z: s.z + s.tz * (along - 0.1), nx: s.nx, nz: s.nz, height: 4.8 },
  ];
}

function grandstands(track) {
  const pieces = [];
  const tiers = ['#c9ced8', '#b3b9c6', '#9da4b3'];
  for (const [first, side] of [[-34, -1], [-34, 1], [8, -1]]) {
    for (let bay = 0; bay < 5; bay++) {
      const index = first + bay * 3;
      const wall = side < 0 ? sampleAt(track, index).wallLeft : sampleAt(track, index).wallRight;
      tiers.forEach((color, tier) => {
        const offset = side * (wall + 2.5 + tier * 2.2);
        pieces.push(panelAlong(track, index, 3, offset, tier * 1.9, tier * 1.9 + 2.1, color, { crowd: true, seed: bay * 7 + tier * 3 + (side > 0 ? 40 : 0) }));
      });
      pieces.push(panelAlong(track, index, 3, side * (wall + 9.2), 5.7, 8.6, bay % 2 ? '#e23b2e' : '#f4f4f4'));
    }
  }
  return pieces;
}

function brakeBoards(track, brakingPoints) {
  const boards = [];
  for (const point of brakingPoints) {
    if (point.brakingMetres < 24) continue;
    [150, 100, 50].forEach((metres) => {
      const index = point.brakeIndex - Math.round((metres - 50) / track.spacing);
      const s = sampleAt(track, index);
      const outside = point.corner.turnsLeft ? 1 : -1; // boards stand on the outside of the corner to come
      const wall = outside > 0 ? s.wallRight : s.wallLeft;
      const from = outside * (wall - 0.3) - 1.1;
      boards.push(panelAcross(s, 0, from, from + 2.2, 0.9, 2.5, '#f6f6f6', { label: String(metres), labelColor: '#15151a', frame: '#e23b2e' }));
      boards.push(panelAcross(s, 0, from + 1.0, from + 1.2, 0, 0.9, '#2a2d36'));
    });
    const arrow = sampleAt(track, point.corner.start - 2);
    const outside = point.corner.turnsLeft ? 1 : -1;
    const wall = outside > 0 ? arrow.wallRight : arrow.wallLeft;
    const from = outside * (wall - 0.3) - 2.2;
    boards.push(panelAcross(arrow, 0, from, from + 4.4, 1.0, 2.6, '#ffcf1a', { label: point.corner.turnsLeft ? '<<<' : '>>>', labelColor: '#15151a' }));
  }
  return boards;
}

function advertising(track, random) {
  const banners = [];
  for (let i = 12; i < track.count - 10; i += 11) {
    const s = sampleAt(track, i);
    // On a straight a banner goes on either wall; through a bend it goes on the outside wall, facing the cars.
    const bend = Math.abs(s.wideCurvature) > 0.0045;
    const side = bend ? (s.wideCurvature > 0 ? 1 : -1) : random.side();
    const wall = side < 0 ? s.wallLeft : s.wallRight;
    const palette = random.pick([['#15171d', '#ffffff'], ['#ffffff', '#e23b2e'], ['#ffcf1a', '#15151a'], ['#1f6fd0', '#ffffff']]);
    banners.push(panelAlong(track, i, bend ? 3 : 4, side * (wall + 0.25), WALL_HEIGHT, WALL_HEIGHT + 1.5, palette[0], { label: random.pick(BANNERS), labelColor: palette[1] }));
  }
  return banners;
}

function inWater(track, x, z) {
  if (!track.water.length) return false;
  const xs = track.water.map((p) => p[0]);
  const zs = track.water.map((p) => p[1]);
  return x > Math.min(...xs) && x < Math.max(...xs) && z > Math.min(...zs) && z < Math.max(...zs);
}

function clearOfRoad(track, x, z, margin) {
  for (let i = 0; i < track.count; i += 3) {
    const s = track.samples[i];
    if (Math.hypot(s.x - x, s.z - z) < margin) return false;
  }
  return true;
}

function trackside(track, random) {
  const sprites = [];
  const kind = track.circuit.treeKind;
  for (let i = 0; i < track.count; i += 2) {
    for (const side of [-1, 1]) {
      if (!random.chance(0.62)) continue;
      const s = track.samples[i];
      const wall = side < 0 ? s.wallLeft : s.wallRight;
      const out = wall + random.range(3, 46);
      const x = s.x + s.nx * side * out;
      const z = s.z + s.nz * side * out;
      if (!clearOfRoad(track, x, z, track.halfWidth + 9)) continue;
      if (inWater(track, x, z)) {
        if (out > wall + 14 && random.chance(0.3)) sprites.push({ type: 'sprite', kind: 'boat', x, z, size: random.range(5, 9), tint: random.pick(['#ffffff', '#ffcf1a', '#e23b2e']) });
        continue;
      }
      const roll = random.next();
      if (roll < 0.035 && out > wall + 10) sprites.push({ type: 'sprite', kind: kind === 'crane' ? 'crane' : kind === 'pine' ? 'lighthouse' : 'tower', x, z, size: random.range(24, 34) });
      else if (roll < 0.3) sprites.push({ type: 'sprite', kind: 'bush', x, z, size: random.range(1.4, 2.6) });
      else if (kind === 'crane' && roll < 0.6) sprites.push({ type: 'sprite', kind: 'stack', x, z, size: random.range(3.2, 5.4), tint: random.pick(['#e23b2e', '#1f6fd0', '#ffb020', '#2bb673']) });
      else sprites.push({ type: 'sprite', kind: kind === 'crane' ? 'leafy' : kind, x, z, size: random.range(6, 11) });
    }
  }
  return sprites;
}

/** Places all the scenery for one track. brakingPoints come from the player's car, so the boards are honest for it. */
export function plantScenery(track, random, brakingPoints) {
  return [
    ...wallPanels(track), ...startGantry(track), ...grandstands(track), ...brakeBoards(track, brakingPoints),
    ...advertising(track, random), ...trackside(track, random),
  ];
}

const SPRITE_PAINTERS = {
  bush(ctx, u, item, colors) {
    ctx.fillStyle = colors.hill;
    ctx.beginPath();
    ctx.ellipse(0, -0.45 * u, 0.9 * u, 0.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  leafy(ctx, u) {
    ctx.fillStyle = '#5b4030';
    ctx.fillRect(-0.035 * u, -0.45 * u, 0.07 * u, 0.45 * u);
    ctx.fillStyle = '#2f7d3c';
    ctx.beginPath();
    ctx.arc(0, -0.62 * u, 0.36 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a4c';
    ctx.beginPath();
    ctx.arc(-0.1 * u, -0.7 * u, 0.22 * u, 0, Math.PI * 2);
    ctx.fill();
  },
  palm(ctx, u) {
    ctx.strokeStyle = '#7a5a3a';
    ctx.lineWidth = Math.max(1, 0.05 * u);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(0.1 * u, -0.5 * u, 0.04 * u, -0.86 * u);
    ctx.stroke();
    ctx.strokeStyle = '#2f8a4a';
    ctx.lineWidth = Math.max(1.5, 0.07 * u);
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[-0.42, 0.06], [-0.3, -0.2], [0, -0.3], [0.32, -0.18], [0.44, 0.08]]) {
      ctx.beginPath();
      ctx.moveTo(0.04 * u, -0.86 * u);
      ctx.quadraticCurveTo((0.04 + dx * 0.5) * u, (-0.98 + dy * 0.3) * u, (0.04 + dx) * u, (-0.82 + dy) * u);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  },
  pine(ctx, u) {
    ctx.fillStyle = '#4a3528';
    ctx.fillRect(-0.03 * u, -0.2 * u, 0.06 * u, 0.2 * u);
    ctx.fillStyle = '#1f5a48';
    for (let tier = 0; tier < 3; tier++) {
      const base = -0.14 * u - tier * 0.25 * u;
      const half = (0.3 - tier * 0.07) * u;
      ctx.beginPath();
      ctx.moveTo(-half, base);
      ctx.lineTo(half, base);
      ctx.lineTo(0, base - 0.4 * u);
      ctx.closePath();
      ctx.fill();
    }
  },
  stack(ctx, u, item) {
    // Shipping containers on the quay.
    const colours = [item.tint, '#c9ced8', '#2a6f97'];
    for (let level = 0; level < 3; level++) {
      ctx.fillStyle = colours[level];
      ctx.fillRect(-0.55 * u + level * 0.05 * u, -(level + 1) * 0.3 * u, 1.1 * u, 0.28 * u);
    }
  },
  crane(ctx, u) {
    ctx.strokeStyle = '#d2452f';
    ctx.lineWidth = Math.max(1.5, 0.035 * u);
    ctx.beginPath();
    ctx.moveTo(-0.16 * u, 0);
    ctx.lineTo(-0.06 * u, -0.8 * u);
    ctx.lineTo(0.06 * u, -0.8 * u);
    ctx.lineTo(0.16 * u, 0);
    ctx.moveTo(-0.45 * u, -0.8 * u);
    ctx.lineTo(0.7 * u, -0.8 * u);
    ctx.moveTo(0, -0.8 * u);
    ctx.lineTo(0, -1.0 * u);
    ctx.lineTo(0.7 * u, -0.8 * u);
    ctx.moveTo(0, -1.0 * u);
    ctx.lineTo(-0.45 * u, -0.8 * u);
    ctx.moveTo(-0.11 * u, -0.4 * u);
    ctx.lineTo(0.11 * u, -0.4 * u);
    ctx.stroke();
    ctx.fillStyle = '#2a2d36';
    ctx.fillRect(0.5 * u, -0.8 * u, 0.02 * u, 0.3 * u);
  },
  lighthouse(ctx, u) {
    for (let band = 0; band < 5; band++) {
      const low = band * 0.16;
      const wide = 0.1 - band * 0.012;
      ctx.fillStyle = band % 2 ? '#e23b2e' : '#f6f6f6';
      ctx.beginPath();
      ctx.moveTo(-wide * u, -low * u);
      ctx.lineTo(wide * u, -low * u);
      ctx.lineTo((wide - 0.012) * u, -(low + 0.16) * u);
      ctx.lineTo(-(wide - 0.012) * u, -(low + 0.16) * u);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9a0';
    ctx.fillRect(-0.05 * u, -0.9 * u, 0.1 * u, 0.1 * u);
    ctx.fillStyle = '#2a2d36';
    ctx.beginPath();
    ctx.moveTo(-0.07 * u, -0.9 * u);
    ctx.lineTo(0.07 * u, -0.9 * u);
    ctx.lineTo(0, -1.0 * u);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,160,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, -0.85 * u);
    ctx.lineTo(0.9 * u, -1.0 * u);
    ctx.lineTo(0.9 * u, -0.74 * u);
    ctx.closePath();
    ctx.fill();
  },
  tower(ctx, u) {
    // A dune-side wind pump.
    ctx.strokeStyle = '#6b4a3a';
    ctx.lineWidth = Math.max(1.5, 0.03 * u);
    ctx.beginPath();
    ctx.moveTo(-0.12 * u, 0);
    ctx.lineTo(0, -0.8 * u);
    ctx.lineTo(0.12 * u, 0);
    ctx.moveTo(-0.07 * u, -0.35 * u);
    ctx.lineTo(0.07 * u, -0.35 * u);
    ctx.stroke();
    ctx.fillStyle = '#fbf3df';
    for (let blade = 0; blade < 6; blade++) {
      const angle = (blade * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, -0.8 * u);
      ctx.lineTo(Math.cos(angle - 0.2) * 0.2 * u, -0.8 * u + Math.sin(angle - 0.2) * 0.2 * u);
      ctx.lineTo(Math.cos(angle + 0.2) * 0.2 * u, -0.8 * u + Math.sin(angle + 0.2) * 0.2 * u);
      ctx.closePath();
      ctx.fill();
    }
  },
  boat(ctx, u, item) {
    ctx.fillStyle = '#2a2d36';
    ctx.beginPath();
    ctx.moveTo(-0.5 * u, -0.1 * u);
    ctx.lineTo(0.5 * u, -0.1 * u);
    ctx.lineTo(0.36 * u, 0);
    ctx.lineTo(-0.4 * u, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = item.tint;
    ctx.beginPath();
    ctx.moveTo(0.02 * u, -0.14 * u);
    ctx.lineTo(0.02 * u, -1.0 * u);
    ctx.lineTo(0.42 * u, -0.14 * u);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-0.03 * u, -0.14 * u);
    ctx.lineTo(-0.03 * u, -0.8 * u);
    ctx.lineTo(-0.34 * u, -0.14 * u);
    ctx.closePath();
    ctx.fill();
  },
};

function paintSprite(ctx, camera, item, colors) {
  const base = projectPoint(camera, item.x, 0, item.z);
  if (!base) return;
  const u = item.size * base.scale;
  if (base.x < -u || base.x > camera.width + u || u < 1.5) return;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, Math.min(u * 0.3, 60), Math.min(u * 0.05, 9), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(base.x, base.y);
  SPRITE_PAINTERS[item.kind](ctx, u, item, colors);
  ctx.restore();
}

function paintOnPanel(ctx, camera, panel, painter) {
  const topLeft = projectPoint(camera, panel.x1, panel.high, panel.z1);
  const topRight = projectPoint(camera, panel.x2, panel.high, panel.z2);
  const lowLeft = projectPoint(camera, panel.x1, panel.low, panel.z1);
  if (!topLeft || !topRight || !lowLeft) return;
  const wide = Math.hypot(panel.x2 - panel.x1, panel.z2 - panel.z1) * 40;
  const tall = (panel.high - panel.low) * 40;
  if (Math.abs(topRight.x - topLeft.x) < 6) return;
  ctx.save();
  ctx.setTransform((topRight.x - topLeft.x) / wide, (topRight.y - topLeft.y) / wide, (lowLeft.x - topLeft.x) / tall, (lowLeft.y - topLeft.y) / tall, topLeft.x, topLeft.y);
  painter(wide, tall);
  ctx.restore();
}

function paintPanel(ctx, camera, panel) {
  fillWorldPolygon(ctx, camera, [panel.x1, panel.low, panel.z1, panel.x2, panel.low, panel.z2, panel.x2, panel.high, panel.z2, panel.x1, panel.high, panel.z1], panel.color);
  if (panel.crowd) {
    paintOnPanel(ctx, camera, panel, (wide, tall) => {
      const shirts = ['#e23b2e', '#ffcf1a', '#1f6fd0', '#ffffff', '#2bb673', '#f26a1b', '#2a2d36'];
      for (let row = 0; row < 3; row++) {
        for (let seat = 0; seat < 22; seat++) {
          const pick = (seat * 7 + row * 13 + panel.seed * 5) % 11;
          if (pick > 6) continue;
          ctx.fillStyle = shirts[pick];
          ctx.fillRect(6 + seat * (wide - 12) / 22, 8 + row * (tall - 14) / 3, (wide - 12) / 30, (tall - 14) / 4.4);
        }
      }
    });
  }
  if (panel.chequer) {
    paintOnPanel(ctx, camera, panel, (wide, tall) => {
      const cell = tall / 5;
      for (let column = 0; column * cell < wide; column++) {
        ctx.fillStyle = column % 2 ? '#ffffff' : '#15171d';
        ctx.fillRect(column * cell, tall - cell, cell + 0.5, cell);
        ctx.fillStyle = column % 2 ? '#15171d' : '#ffffff';
        ctx.fillRect(column * cell, 0, cell + 0.5, cell * 0.6);
      }
    });
  }
  if (panel.label) {
    paintOnPanel(ctx, camera, panel, (wide, tall) => {
      if (panel.frame) {
        ctx.strokeStyle = panel.frame;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, wide - 6, tall - 6);
      }
      ctx.fillStyle = panel.labelColor;
      ctx.font = `bold ${Math.round(tall * (panel.chequer ? 0.5 : 0.62))}px "Liberation Sans", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(panel.label, wide / 2, tall * 0.52, wide * 0.9);
    });
  }
}

function paintStartLights(ctx, camera, item, lit) {
  for (let lamp = 0; lamp < 5; lamp++) {
    const across = (lamp - 2) * 1.5;
    const p = projectPoint(camera, item.x + item.nx * across, item.height, item.z + item.nz * across);
    if (!p) continue;
    const radius = Math.max(1.5, 0.48 * p.scale);
    ctx.fillStyle = '#0c0d11';
    ctx.fillRect(p.x - radius * 1.35, p.y - radius * 1.35, radius * 2.7, radius * 2.7);
    const on = lamp < lit;
    if (on) {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 3);
      glow.addColorStop(0, 'rgba(255,60,40,0.75)');
      glow.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - radius * 3, p.y - radius * 3, radius * 6, radius * 6);
    }
    ctx.fillStyle = on ? '#ff3a24' : '#3a1513';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Adds every visible piece of scenery to the painter's list as { depth, item }; paintScenery draws one of them. */
export function collectScenery(camera, scenery, list) {
  for (const item of scenery) {
    let depth;
    if (item.type === 'panel') depth = sightOf(camera, (item.x1 + item.x2) / 2, (item.z1 + item.z2) / 2, 14, 460);
    else if (item.type === 'sprite') depth = sightOf(camera, item.x, item.z, item.size, 600);
    else depth = sightOf(camera, item.x, item.z, 12, 400) - 0.2;
    if (depth > 0) list.push({ depth, item });
  }
}

export function paintScenery(ctx, camera, item, track, lightsLit) {
  if (item.type === 'panel') paintPanel(ctx, camera, item);
  else if (item.type === 'sprite') paintSprite(ctx, camera, item, track.circuit.colors);
  else paintStartLights(ctx, camera, item, lightsLit);
}
